"""Tope duro de gasto: un contador diario por tipo de llamada (geocode/distance),
guardado como item USAGE#<kind>#<YYYY-MM-DD> en la misma tabla de centros.
Si el contador ya alcanzó el límite, no se llama a Google.

También lleva el registro de uso POR USUARIO (item USER#<sub>#<kind>, sin TTL —
a diferencia del contador global, es un acumulado histórico) para poder ver
más adelante quién ha usado cuánto. Es informativo, no protege nada por sí
mismo (para eso está try_consume) — un fallo al registrarlo no debe romper la
respuesta al usuario."""
import logging
import os
from datetime import datetime, timezone

import boto3
from boto3.dynamodb.conditions import Attr

TABLE_NAME = os.environ["TABLE_NAME"]
DAILY_LIMIT = int(os.environ.get("DAILY_LIMIT", "500"))
TTL_DAYS = 3

log = logging.getLogger()
_table = boto3.resource("dynamodb").Table(TABLE_NAME)


def try_consume(kind: str, amount: int = 1) -> bool:
    """Incrementa el contador de hoy para `kind` ('geocode' o 'distance') si no
    supera DAILY_LIMIT. Devuelve True si se ha podido consumir (llamar a Google),
    False si se ha alcanzado el tope diario."""
    today = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    pk = f"USAGE#{kind}#{today}"
    ttl = int(datetime.now(timezone.utc).timestamp()) + TTL_DAYS * 86400

    # La condición se evalúa sobre el valor ANTES de sumar `amount`, así que se
    # compara contra (límite - amount) para que el resultado tras sumar nunca
    # supere el límite diario.
    max_before = DAILY_LIMIT - amount
    try:
        _table.update_item(
            Key={"pk": pk},
            UpdateExpression="SET #c = if_not_exists(#c, :zero) + :amount, #ttl = if_not_exists(#ttl, :ttl)",
            ConditionExpression=Attr("count").not_exists() | Attr("count").lte(max_before),
            ExpressionAttributeNames={"#c": "count", "#ttl": "ttl"},
            ExpressionAttributeValues={":amount": amount, ":zero": 0, ":ttl": ttl},
        )
        return True
    except _table.meta.client.exceptions.ConditionalCheckFailedException:
        return False


def get_user_claims(event: dict) -> tuple[str | None, str | None]:
    """Extrae (sub, email) del token validado por el Cognito Authorizer de API
    Gateway. Devuelve (None, None) si faltan — no debería pasar con el
    authorizer aplicado, pero evita un KeyError si algún día se invoca sin él
    (pruebas locales, invocación directa)."""
    claims = event.get("requestContext", {}).get("authorizer", {}).get("claims", {}) or {}
    return claims.get("sub"), claims.get("email")


def record_user_usage(kind: str, amount: int, sub: str | None, email: str | None) -> None:
    """Incrementa el contador acumulado del usuario para `kind`. Best-effort:
    nunca lanza — un fallo aquí no debe tumbar la respuesta al usuario, que ya
    ha consumido su cupo en try_consume."""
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
