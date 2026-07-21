"""Llamadas a las REST API de Google (Geocoding, Distance Matrix) usando solo
`urllib.request` de la librería estándar — sin dependencias externas, para no
necesitar bundling con Docker."""
import json
import os
import time
import urllib.error
import urllib.parse
import urllib.request

import boto3

GEOCODE_URL = "https://maps.googleapis.com/maps/api/geocode/json"
DISTANCE_MATRIX_URL = "https://maps.googleapis.com/maps/api/distancematrix/json"

_ssm = boto3.client("ssm")
_api_key_cache: str | None = None


def get_api_key() -> str:
    global _api_key_cache
    if _api_key_cache is None:
        name = os.environ["GOOGLE_MAPS_API_KEY_PARAM_NAME"]
        _api_key_cache = _ssm.get_parameter(Name=name, WithDecryption=True)["Parameter"]["Value"]
    return _api_key_cache


def _get_json(url: str, params: dict) -> dict | None:
    full_url = f"{url}?{urllib.parse.urlencode(params)}"
    try:
        with urllib.request.urlopen(full_url, timeout=10) as resp:
            return json.loads(resp.read().decode("utf-8"))
    except (urllib.error.URLError, TimeoutError):
        return None


def geocode_address(address: str, api_key: str, retry: bool = True) -> dict | None:
    """Devuelve {lat, lng, formattedAddress} o None si no se ha podido resolver."""
    data = _get_json(GEOCODE_URL, {"address": address, "key": api_key, "region": "es"})
    if data is None:
        return None

    status = data.get("status")
    if status == "OVER_QUERY_LIMIT" and retry:
        time.sleep(1)
        return geocode_address(address, api_key, retry=False)
    if status != "OK" or not data.get("results"):
        return None

    result = data["results"][0]
    location = result["geometry"]["location"]
    return {"lat": location["lat"], "lng": location["lng"], "formattedAddress": result["formatted_address"]}


def distance_matrix(origin: dict, destinations: list[dict], api_key: str) -> list[dict | None]:
    """origin: {lat,lng}. destinations: [{lat,lng}, ...] (máx. 25, ya troceado por el llamador).
    Devuelve una lista alineada con `destinations`: {distanciaKm, duracionMin} o None por elemento."""
    params = {
        "origins": f"{origin['lat']},{origin['lng']}",
        "destinations": "|".join(f"{d['lat']},{d['lng']}" for d in destinations),
        "mode": "driving",
        "units": "metric",
        "key": api_key,
    }
    data = _get_json(DISTANCE_MATRIX_URL, params)
    if data is None or data.get("status") != "OK":
        return [None] * len(destinations)

    elements = data.get("rows", [{}])[0].get("elements", [])
    results: list[dict | None] = []
    for el in elements:
        if el.get("status") == "OK":
            results.append({
                "distanciaKm": el["distance"]["value"] / 1000,
                "duracionMin": el["duration"]["value"] / 60,
            })
        else:
            results.append(None)
    return results
