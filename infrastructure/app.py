#!/usr/bin/env python3
import os
import aws_cdk as cdk
from vacantes_web_stack.certs_stack import VacantesWebCertsStack
from vacantes_web_stack.vacantes_web_stack import VacantesWebStack

app = cdk.App()

account = os.environ.get("CDK_DEFAULT_ACCOUNT")

# Solo el certificado ACM de CloudFront — tiene que vivir en us-east-1
# (restricción de la API de CloudFront, no de CDK). El resto de la
# infraestructura vive en eu-west-1, ver VacantesWebStack más abajo.
certs_stack = VacantesWebCertsStack(app, "VacantesWebCertsStack",
    env=cdk.Environment(account=account, region="us-east-1"),
    description="Certificado ACM para CloudFront (vacantes.jdmdeveloper.dev) — debe estar en us-east-1",
)

stack = VacantesWebStack(app, "VacantesWebStack",
    env=cdk.Environment(account=account, region="eu-west-1"),
    description="vacantes-web — SPA estática + pipeline de importación de centros + proxy de Google Maps",
)

# Tags en todos los recursos del stack — necesario para poder filtrar el coste
# de este proyecto en Cost Explorer dentro de una cuenta compartida con otros
# proyectos. Tras el primer deploy, activa "Project" como cost allocation tag
# en Billing → Cost allocation tags (tarda ~24h en aparecer en los reportes).
for s in (certs_stack, stack):
    cdk.Tags.of(s).add("Project", "vacantes-web")
    cdk.Tags.of(s).add("Environment", "production")

app.synth()
