import aws_cdk as cdk
from aws_cdk import aws_certificatemanager as acm
from constructs import Construct

DOMAIN = "vacantes.jdmdeveloper.dev"


class VacantesWebCertsStack(cdk.Stack):
    """Certificado ACM para CloudFront — tiene que vivir en us-east-1 sí o sí
    (restricción de la API de CloudFront, no de CDK). El resto de la
    infraestructura vive en eu-west-1 (ver VacantesWebStack)."""

    def __init__(self, scope: Construct, construct_id: str, **kwargs) -> None:
        super().__init__(scope, construct_id, **kwargs)

        self.site_certificate = acm.Certificate(self, "SiteCertificate",
            domain_name=DOMAIN,
            validation=acm.CertificateValidation.from_dns(),
        )

        cdk.CfnOutput(self, "SiteCertificateArn",
            value=self.site_certificate.certificate_arn,
            description="Pegar como SITE_CERTIFICATE_ARN en vacantes_web_stack.py",
        )
