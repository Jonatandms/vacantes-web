"""Tope duro de gasto: un contador diario por tipo de llamada (geocode/distance),
guardado como item USAGE#<kind>#<YYYY-MM-DD> en la misma tabla de centros.
Si el contador ya alcanzó el límite, no se llama a Google."""
import os
from datetime import datetime, timezone

import boto3
from boto3.dynamodb.conditions import Attr

TABLE_NAME = os.environ["TABLE_NAME"]
DAILY_LIMIT = int(os.environ.get("DAILY_LIMIT", "500"))
TTL_DAYS = 3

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
