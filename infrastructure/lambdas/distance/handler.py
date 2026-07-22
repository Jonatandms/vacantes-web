"""API Gateway (Lambda proxy) — POST /api/distance
body: {origin: {lat,lng}, destinations: [{id, lat, lng}, ...]}
respuesta: {[id]: {distanciaKm, duracionMin} | null}

Las coordenadas de destino ya las tiene el frontend (vienen de data/centros.json),
así que este Lambda es un proxy puro hacia Distance Matrix, sin tocar DynamoDB
salvo el contador de uso."""
import json
import logging

from common import google_client, usage_limiter

log = logging.getLogger()
log.setLevel(logging.INFO)

_HEADERS = {"Content-Type": "application/json"}
BATCH_SIZE = 25


def _response(status: int, body: dict):
    return {"statusCode": status, "headers": _HEADERS, "body": json.dumps(body, ensure_ascii=False)}


def _chunk(items: list, size: int) -> list[list]:
    return [items[i:i + size] for i in range(0, len(items), size)]


def _is_number(value) -> bool:
    return isinstance(value, (int, float)) and not isinstance(value, bool)


def _is_valid_destination(d) -> bool:
    return isinstance(d, dict) and isinstance(d.get("id"), str) and _is_number(d.get("lat")) and _is_number(d.get("lng"))


def lambda_handler(event, context):
    try:
        payload = json.loads(event.get("body") or "{}")
    except json.JSONDecodeError:
        return _response(400, {"error": "JSON inválido."})

    # Sin estos chequeos de tipo, un body con formas inesperadas (origin como
    # string/lista, destinations con elementos sin lat/lng numéricos...) rompía
    # más abajo con una excepción sin capturar → 500 crudo en vez de un 400 limpio.
    if not isinstance(payload, dict):
        return _response(400, {"error": "El body debe ser un objeto JSON."})

    origin = payload.get("origin")
    if not isinstance(origin, dict) or not _is_number(origin.get("lat")) or not _is_number(origin.get("lng")):
        return _response(400, {"error": "Falta 'origin' con lat/lng."})

    destinations = payload.get("destinations")
    if not isinstance(destinations, list) or not destinations:
        return _response(400, {"error": "Falta 'destinations'."})
    if not all(_is_valid_destination(d) for d in destinations):
        return _response(400, {"error": "Cada elemento de 'destinations' debe tener id, lat y lng."})

    sub, email = usage_limiter.get_user_claims(event)
    if not usage_limiter.try_consume("distance", len(destinations), sub):
        return _response(429, {"error": "Límite diario de cálculo de distancias alcanzado. Inténtalo más tarde."})

    usage_limiter.record_user_usage("distance", len(destinations), sub, email)

    api_key = google_client.get_api_key()
    results: dict[str, dict | None] = {}

    for batch in _chunk(destinations, BATCH_SIZE):
        distances = google_client.distance_matrix(origin, batch, api_key)
        for destination, distance in zip(batch, distances):
            results[destination["id"]] = distance

    return _response(200, results)
