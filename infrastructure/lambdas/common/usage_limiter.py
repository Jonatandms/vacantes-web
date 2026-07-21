"""Topes duros de gasto: un contador diario global por tipo de llamada
(geocode/distance), y un contador diario POR USUARIO — ambos guardados en la
misma tabla de centros, con TTL de unos días (son efímeros, solo protegen el
gasto de hoy). Si cualquiera de los dos topes se superaría, no se llama a
Google — se comprueban de forma atómica (una transacción: o se consumen los
dos, o ninguno) para no descontar del tope global una llamada que en realidad
se bloqueó por el tope de usuario.

También lleva el registro ACUMULADO por usuario (item USER#<sub>#<kind>, sin
TTL — a diferencia de los contadores diarios, es histórico) para poder ver
más adelante quién ha usado cuánto en total. Es informativo, no protege nada
por sí mismo (para eso están los topes diarios) — un fallo al registrarlo no
debe romper la respuesta al usuario."""
import logging
import os
from datetime import datetime, timezone

import boto3

TABLE_NAME = os.environ["TABLE_NAME"]
DAILY_LIMIT = int(os.environ.get("DAILY_LIMIT", "5000"))
USER_DAILY_LIMIT = int(os.environ.get("USER_DAILY_LIMIT", "1500"))
TTL_DAYS = 3

log = logging.getLogger()
_table = boto3.resource("dynamodb").Table(TABLE_NAME)
# boto3.resource("dynamodb").meta.client NO sirve aquí: hereda los transformadores
# de serialización del recurso (piensa que cualquier dict en ExpressionAttributeValues
# es un valor "nativo" de Python a convertir), así que un AttributeValue ya tipado a
# mano como {"N": "0"} se reenvuelve mal y DynamoDB responde "operand type: M".
# boto3.client("dynamodb") es el cliente de verdad "plano", sin esa capa.
_client = boto3.client("dynamodb")


def _n(value) -> dict:
    return {"N": str(value)}


def _s(value: str) -> dict:
    return {"S": value}


def _capped_update(pk: str, amount: int, limit: int, ttl: int) -> dict:
    """Construye el `Update` de una transacción: suma `amount` a `count` si el
    valor de antes no supera (limit - amount) — así el resultado tras sumar
    nunca excede `limit`."""
    return {
        "Update": {
            "TableName": TABLE_NAME,
            "Key": {"pk": _s(pk)},
            "UpdateExpression": "SET #c = if_not_exists(#c, :zero) + :amount, #ttl = if_not_exists(#ttl, :ttl)",
            "ConditionExpression": "attribute_not_exists(#c) OR #c <= :max_before",
            "ExpressionAttributeNames": {"#c": "count", "#ttl": "ttl"},
            "ExpressionAttributeValues": {
                ":amount": _n(amount),
                ":zero": _n(0),
                ":ttl": _n(ttl),
                ":max_before": _n(limit - amount),
            },
        }
    }


def try_consume(kind: str, amount: int, sub: str | None = None) -> bool:
    """Intenta consumir `amount` unidades de `kind` para hoy, respetando el tope
    global y (si se conoce el usuario) también el tope diario por-usuario, de
    forma atómica: si cualquiera de los dos se superaría, no se consume ninguno.
    Devuelve True si se ha podido consumir (llamar a Google), False si se ha
    alcanzado algún tope."""
    today = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    ttl = int(datetime.now(timezone.utc).timestamp()) + TTL_DAYS * 86400

    transact_items = [_capped_update(f"USAGE#{kind}#{today}", amount, DAILY_LIMIT, ttl)]
    if sub:
        transact_items.append(_capped_update(f"USER#{sub}#{kind}#{today}", amount, USER_DAILY_LIMIT, ttl))

    try:
        _client.transact_write_items(TransactItems=transact_items)
        return True
    except _client.exceptions.TransactionCanceledException:
        return False


def get_user_claims(event: dict) -> tuple[str | None, str | None]:
    """Extrae (sub, email) del token validado por el Cognito Authorizer de API
    Gateway. Devuelve (None, None) si faltan — no debería pasar con el
    authorizer aplicado, pero evita un KeyError si algún día se invoca sin él
    (pruebas locales, invocación directa)."""
    claims = event.get("requestContext", {}).get("authorizer", {}).get("claims", {}) or {}
    return claims.get("sub"), claims.get("email")


def record_user_usage(kind: str, amount: int, sub: str | None, email: str | None) -> None:
    """Incrementa el contador acumulado (histórico, sin TTL) del usuario para
    `kind`. Best-effort: nunca lanza — un fallo aquí no debe tumbar la
    respuesta al usuario, que ya ha consumido su cupo en try_consume."""
    if not sub:
        return
    pk = f"USER#{sub}#{kind}"
    now = datetime.now(timezone.utc).isoformat()
    try:
        _table.update_item(
            Key={"pk": pk},
            UpdateExpression=(
                "SET #c = if_not_exists(#c, :zero) + :amount, "
                "email = :email, "
                "first_used_at = if_not_exists(first_used_at, :now), "
                "last_used_at = :now"
            ),
            ExpressionAttributeNames={"#c": "count"},
            ExpressionAttributeValues={":amount": amount, ":zero": 0, ":email": email, ":now": now},
        )
    except Exception:
        log.exception("No se ha podido registrar el uso por usuario (sub=%s, kind=%s)", sub, kind)
