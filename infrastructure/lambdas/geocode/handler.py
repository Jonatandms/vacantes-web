"""API Gateway (Lambda proxy) — POST /api/geocode {address} → {lat,lng,formattedAddress}.
Nunca expone la key de Google al cliente: se lee de SSM en cada invocación y
solo se usa aquí, server-side."""
import json
import logging

from common import google_client, usage_limiter

log = logging.getLogger()
log.setLevel(logging.INFO)

_HEADERS = {"Content-Type": "application/json"}


def _response(status: int, body: dict):
    return {"statusCode": status, "headers": _HEADERS, "body": json.dumps(body, ensure_ascii=False)}


def lambda_handler(event, context):
    try:
        payload = json.loads(event.get("body") or "{}")
    except json.JSONDecodeError:
        return _response(400, {"error": "JSON inválido."})

    address = (payload.get("address") or "").strip()
    if not address:
        return _response(400, {"error": "Falta 'address'."})

    sub, email = usage_limiter.get_user_claims(event)
    if not usage_limiter.try_consume("geocode", 1, sub):
        return _response(429, {"error": "Límite diario de geocodificación alcanzado. Inténtalo más tarde."})

    usage_limiter.record_user_usage("geocode", 1, sub, email)

    api_key = google_client.get_api_key()
    result = google_client.geocode_address(f"{address}, España", api_key)
    if not result:
        return _response(404, {"error": "No se ha podido encontrar esa dirección."})

    return _response(200, result)
