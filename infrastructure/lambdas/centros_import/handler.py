"""Trigger S3 (subida manual de centros.csv) → geocodifica lo que haga falta →
DynamoDB → snapshot centros.json en el bucket del sitio + invalidación CloudFront.

Cobertura esperada (validada contra el CSV real de Aragón): ~95% de las filas
traen coordenadas directas en la columna `emaps`, ~5% son enlaces cortos que se
resuelven por redirección HTTP (gratis), y solo un puñado de filas necesita una
llamada real a Geocoding API."""
import csv
import io
import json
import logging
import os
import uuid
from decimal import Decimal
from urllib.parse import unquote_plus

import boto3

from centros_import.coords import extract_coords
from common import google_client, usage_limiter

log = logging.getLogger()
log.setLevel(logging.INFO)

s3 = boto3.client("s3")
cloudfront = boto3.client("cloudfront")
table = boto3.resource("dynamodb").Table(os.environ["TABLE_NAME"])

REQUIRED_COLUMNS = ["codcentro", "nombre", "municipio", "provincia"]


def lambda_handler(event, context):
    api_key = google_client.get_api_key()

    for record in event.get("Records", []):
        bucket = record["s3"]["bucket"]["name"]
        key = unquote_plus(record["s3"]["object"]["key"])
        try:
            _process_file(bucket, key, api_key)
        except Exception:
            log.exception("Fallo procesando %s/%s — se continúa con el resto de records", bucket, key)
            continue

    _publish_snapshot()


def _process_file(bucket: str, key: str, api_key: str) -> None:
    body = s3.get_object(Bucket=bucket, Key=key)["Body"].read().decode("utf-8-sig")
    reader = csv.DictReader(io.StringIO(body), delimiter=";")

    missing = [c for c in REQUIRED_COLUMNS if c not in (reader.fieldnames or [])]
    if missing:
        raise ValueError(f"Faltan columnas obligatorias en {key}: {missing}")

    stats = {"emaps": 0, "geocoding_api": 0, "fallidos": 0}

    for row_index, row in enumerate(reader, start=2):
        codigo_centro = (row.get("codcentro") or "").strip()
        if not codigo_centro:
            continue
        try:
            _upsert_centro(row, codigo_centro, api_key, stats)
        except Exception:
            log.exception("Fila %s de %s (centro %s): error, se continúa", row_index, key, codigo_centro)
            stats["fallidos"] += 1
            continue

    log.info("Importación de %s completada: %s", key, stats)


def _upsert_centro(row: dict, codigo_centro: str, api_key: str, stats: dict) -> None:
    nombre_centro = (row.get("nombre") or "").strip()
    municipio = (row.get("municipio") or "").strip()
    provincia = (row.get("provincia") or "").strip()
    direccion = (row.get("direccion") or "").strip()
    cod_postal = (row.get("cod_postal") or "").strip()
    emaps = (row.get("emaps") or "").strip()

    coords = extract_coords(emaps)
    approximate = False

    if coords:
        stats["emaps"] += 1
        lat, lng = coords
    else:
        if not usage_limiter.try_consume("geocode-import", 1):
            log.warning("Tope diario de geocoding alcanzado, se omite %s por hoy", codigo_centro)
            stats["fallidos"] += 1
            return
        direccion_completa = f"{direccion}, {cod_postal} {municipio}, {provincia}, España"
        geo = google_client.geocode_address(direccion_completa, api_key)
        stats["geocoding_api"] += 1
        if not geo:
            stats["fallidos"] += 1
            return
        lat, lng, approximate = geo["lat"], geo["lng"], True

    table.put_item(Item={
        "pk": f"CENTRO#{codigo_centro}",
        "codigoCentro": codigo_centro,
        "nombreCentro": nombre_centro,
        "municipio": municipio,
        "provincia": provincia,
        "direccion": direccion,
        "lat": _to_decimal(lat),
        "lng": _to_decimal(lng),
        "approximate": approximate,
    })


def _to_decimal(value: float) -> Decimal:
    # DynamoDB no admite float nativo — boto3 lo exige como Decimal.
    return Decimal(str(value))


def _publish_snapshot() -> None:
    centros: dict[str, dict] = {}
    scan_kwargs: dict = {}
    while True:
        response = table.scan(**scan_kwargs)
        for item in response.get("Items", []):
            pk = item.get("pk", "")
            if not pk.startswith("CENTRO#"):
                continue
            centros[item["codigoCentro"]] = {
                "nombreCentro": item.get("nombreCentro"),
                "lat": float(item["lat"]),
                "lng": float(item["lng"]),
                "approximate": bool(item.get("approximate", False)),
            }
        if "LastEvaluatedKey" not in response:
            break
        scan_kwargs["ExclusiveStartKey"] = response["LastEvaluatedKey"]

    body = json.dumps(centros, ensure_ascii=False).encode("utf-8")
    s3.put_object(
        Bucket=os.environ["SITE_BUCKET_NAME"],
        Key="data/centros.json",
        Body=body,
        ContentType="application/json",
        CacheControl="public, max-age=3600",
    )
    log.info("Snapshot centros.json publicado con %d centros", len(centros))

    distribution_id = os.environ.get("SITE_CDN_DISTRIBUTION_ID")
    if distribution_id:
        cloudfront.create_invalidation(
            DistributionId=distribution_id,
            InvalidationBatch={
                "CallerReference": str(uuid.uuid4()),
                "Paths": {"Quantity": 1, "Items": ["/data/centros.json"]},
            },
        )
