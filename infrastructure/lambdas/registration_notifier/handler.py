"""Trigger de Cognito "Post confirmation" — se dispara justo cuando un usuario
nuevo confirma su email (el momento en que la cuenta queda usable). Manda un
aviso por SES. Nunca debe lanzar: Cognito trata cualquier excepción de este
trigger como un fallo de la propia confirmación del usuario, así que un fallo
al mandar el email no puede bloquear el registro real."""
import logging
import os

import boto3

log = logging.getLogger()
log.setLevel(logging.INFO)

ses = boto3.client("ses")
FROM_EMAIL = os.environ["FROM_EMAIL"]
NOTIFY_EMAIL = os.environ["NOTIFY_EMAIL"]


def lambda_handler(event, context):
    try:
        user_email = event.get("request", {}).get("userAttributes", {}).get("email", "(sin email)")
        username = event.get("userName", "(desconocido)")
        ses.send_email(
            Source=FROM_EMAIL,
            Destination={"ToAddresses": [NOTIFY_EMAIL]},
            Message={
                "Subject": {"Data": "Nuevo registro en vacantes-web"},
                "Body": {"Text": {"Data": f"Se acaba de registrar y verificar un nuevo usuario:\n\nEmail: {user_email}\nUsername: {username}"}},
            },
        )
    except Exception:
        log.exception("No se ha podido enviar el email de aviso de registro (no bloquea al usuario)")

    # Cognito exige devolver el event (con la misma forma) desde un trigger Post Confirmation.
    return event
