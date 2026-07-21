import aws_cdk as cdk
from aws_cdk import (
    aws_s3 as s3,
    aws_cloudfront as cloudfront,
    aws_cloudfront_origins as origins,
    aws_iam as iam,
    aws_certificatemanager as acm,
)
from constructs import Construct

DOMAIN = "vacantes.jdmdeveloper.dev"

# Certificado ACM — viene de VacantesWebCertsStack (us-east-1, obligatorio para
# CloudFront). Se pega aquí una sola vez tras el primer `cdk deploy
# VacantesWebCertsStack` (output SiteCertificateArn) — no cambia después (ACM
# renueva el mismo ARN).
SITE_CERTIFICATE_ARN = "arn:aws:acm:us-east-1:880562125139:certificate/PENDIENTE"


class VacantesWebStack(cdk.Stack):
    def __init__(self, scope: Construct, construct_id: str, **kwargs) -> None:
        super().__init__(scope, construct_id, **kwargs)

        # ── S3 — sitio estático (build de Vite) + data/centros.json ──────────────
        site_bucket = s3.Bucket(self, "SiteBucket",
            removal_policy=cdk.RemovalPolicy.DESTROY,
            auto_delete_objects=True,
            block_public_access=s3.BlockPublicAccess.BLOCK_ALL,
        )

        # ── ACM — certificado importado de VacantesWebCertsStack (us-east-1) ─────
        site_cert = acm.Certificate.from_certificate_arn(self, "SiteCertificate", SITE_CERTIFICATE_ARN)

        # ── CloudFront OAC — sitio estático ───────────────────────────────────────
        site_oac = cloudfront.S3OriginAccessControl(self, "SiteOAC",
            description="OAC for vacantes-web static site",
        )

        site_bucket.add_to_resource_policy(iam.PolicyStatement(
            actions=["s3:GetObject"],
            resources=[site_bucket.arn_for_objects("*")],
            principals=[iam.ServicePrincipal("cloudfront.amazonaws.com")],
            conditions={"StringEquals": {
                "AWS:SourceArn": f"arn:aws:cloudfront::{self.account}:distribution/*",
            }},
        ))

        # ── CloudFront — sitio principal ──────────────────────────────────────────
        site_cdn = cloudfront.Distribution(self, "SiteCDN",
            default_behavior=cloudfront.BehaviorOptions(
                origin=origins.S3BucketOrigin.with_origin_access_control(
                    site_bucket,
                    origin_access_control=site_oac,
                ),
                viewer_protocol_policy=cloudfront.ViewerProtocolPolicy.REDIRECT_TO_HTTPS,
                cache_policy=cloudfront.CachePolicy.CACHING_OPTIMIZED,
            ),
            default_root_object="index.html",
            domain_names=[DOMAIN],
            certificate=site_cert,
        )

        # ── IAM — GitHub Actions deploy role ──────────────────────────────────────
        # El Role y el proveedor OIDC ("jdm-github-actions-oidc") viven en otra
        # stack ("platform-oidc-github", compartida con jdmdeveloper-portfolio) —
        # aquí solo se importa por ARN y se le adjuntan los permisos que necesita
        # sobre los recursos de ESTE stack.
        github_actions_role = iam.Role.from_role_arn(
            self, "GithubActionsDeployRole",
            f"arn:aws:iam::{self.account}:role/jdm-github-actions-oidc",
        )

        github_actions_role.add_to_principal_policy(iam.PolicyStatement(
            actions=["s3:PutObject", "s3:DeleteObject", "s3:ListBucket"],
            resources=[site_bucket.bucket_arn, site_bucket.arn_for_objects("*")],
        ))
        github_actions_role.add_to_principal_policy(iam.PolicyStatement(
            actions=["cloudfront:CreateInvalidation"],
            resources=[f"arn:aws:cloudfront::{self.account}:distribution/{site_cdn.distribution_id}"],
        ))
        # Permite "cdk deploy" desde GitHub Actions: el CLI de CDK no usa estas
        # credenciales directamente para crear recursos, solo para asumir los
        # roles que el bootstrap de CDK ya creó (deploy-role hace las llamadas a
        # CloudFormation, cfn-exec-role es quien de verdad tiene permiso para
        # crear/modificar recursos). Así este Role no necesita permisos amplios
        # de IAM/CloudFormation directamente.
        github_actions_role.add_to_principal_policy(iam.PolicyStatement(
            actions=["sts:AssumeRole"],
            resources=[
                f"arn:aws:iam::{self.account}:role/cdk-hnb659fds-*-role-{self.account}-eu-west-1",
                f"arn:aws:iam::{self.account}:role/cdk-hnb659fds-*-role-{self.account}-us-east-1",
            ],
        ))
        github_actions_role.add_to_principal_policy(iam.PolicyStatement(
            actions=["ssm:GetParameter"],
            resources=[
                f"arn:aws:ssm:eu-west-1:{self.account}:parameter/cdk-bootstrap/hnb659fds/version",
                f"arn:aws:ssm:us-east-1:{self.account}:parameter/cdk-bootstrap/hnb659fds/version",
            ],
        ))

        # ── Outputs ────────────────────────────────────────────────────────────
        cdk.CfnOutput(self, "SiteUrl", value=f"https://{DOMAIN}")
        cdk.CfnOutput(self, "SiteCDNDomain",
            value=site_cdn.distribution_domain_name,
            description="CloudFront domain → IONOS: CNAME vacantes → este valor",
        )
        cdk.CfnOutput(self, "SiteCDNDistributionId", value=site_cdn.distribution_id)
        cdk.CfnOutput(self, "SiteBucketName", value=site_bucket.bucket_name)
        cdk.CfnOutput(self, "GithubActionsRoleArn",
            value=github_actions_role.role_arn,
            description="GitHub secret: AWS_DEPLOY_ROLE_ARN",
        )
