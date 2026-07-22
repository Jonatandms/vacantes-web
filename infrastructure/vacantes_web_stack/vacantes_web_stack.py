import os
import aws_cdk as cdk
from aws_cdk import (
    aws_s3 as s3,
    aws_s3_notifications as s3n,
    aws_cloudfront as cloudfront,
    aws_cloudfront_origins as origins,
    aws_dynamodb as dynamodb,
    aws_lambda as lambda_,
    aws_apigateway as apigateway,
    aws_cognito as cognito,
    aws_iam as iam,
    aws_logs as logs,
    aws_certificatemanager as acm,
)
from constructs import Construct

DOMAIN = "vacantes.jdmdeveloper.dev"

# Dirección ya verificada en SES en esta cuenta (la usa jdmdeveloper-portfolio
# para su notificador de comentarios) — se reutiliza tal cual como remitente y
# destinatario del aviso de nuevo registro, sin verificar nada adicional.
NOTIFY_EMAIL = "info@jdmdeveloper.dev"

# Certificado ACM — viene de VacantesWebCertsStack (us-east-1, obligatorio para
# CloudFront). Se pega aquí una sola vez tras el primer `cdk deploy
# VacantesWebCertsStack` (output SiteCertificateArn) — no cambia después (ACM
# renueva el mismo ARN).
SITE_CERTIFICATE_ARN = "arn:aws:acm:us-east-1:880562125139:certificate/9145a66d-701d-4231-bb7a-035e519c6b44"

# Nombre del parámetro SSM SecureString con la API key de Google (Geocoding API
# habilitada, nada de Places ni Maps JavaScript API — ya no se usan en ningún
# sitio). Se crea a mano una vez, fuera de CDK (CloudFormation no puede crear
# parámetros SecureString) — ver README.
GOOGLE_MAPS_API_KEY_PARAM_NAME = "/vacantes-web/google-maps-api-key"

LAMBDAS_DIR = os.path.join(os.path.dirname(__file__), "..", "lambdas")


class VacantesWebStack(cdk.Stack):
    def __init__(self, scope: Construct, construct_id: str, **kwargs) -> None:
        super().__init__(scope, construct_id, **kwargs)

        # ── S3 — sitio estático (build de Vite) + data/centros.json ──────────────
        site_bucket = s3.Bucket(self, "SiteBucket",
            removal_policy=cdk.RemovalPolicy.DESTROY,
            auto_delete_objects=True,
            block_public_access=s3.BlockPublicAccess.BLOCK_ALL,
        )

        # ── S3 — subida manual del CSV de centros ─────────────────────────────────
        centros_import_bucket = s3.Bucket(self, "CentrosImportBucket",
            bucket_name=f"vacantes-web-centros-import-{self.account}",
            block_public_access=s3.BlockPublicAccess.BLOCK_ALL,
            removal_policy=cdk.RemovalPolicy.RETAIN,
        )

        # ── DynamoDB — una sola tabla (centros + contadores de uso diario) ────────
        centros_table = dynamodb.Table(self, "CentrosTable",
            table_name="vacantes-web-centros",
            partition_key=dynamodb.Attribute(name="pk", type=dynamodb.AttributeType.STRING),
            billing_mode=dynamodb.BillingMode.PAY_PER_REQUEST,
            removal_policy=cdk.RemovalPolicy.RETAIN,
            time_to_live_attribute="ttl",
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

        # ── Lambda — importación de centros (trigger: subida a CentrosImportBucket) ──
        centros_import_fn = lambda_.Function(self, "CentrosImportFunction",
            function_name="vacantes-web-centros-import",
            runtime=lambda_.Runtime.PYTHON_3_12,
            handler="centros_import.handler.lambda_handler",
            code=lambda_.Code.from_asset(LAMBDAS_DIR),
            timeout=cdk.Duration.minutes(10),
            memory_size=512,
            log_retention=logs.RetentionDays.ONE_MONTH,
            environment={
                "TABLE_NAME": centros_table.table_name,
                "SITE_BUCKET_NAME": site_bucket.bucket_name,
                "GOOGLE_MAPS_API_KEY_PARAM_NAME": GOOGLE_MAPS_API_KEY_PARAM_NAME,
                "DAILY_LIMIT": "5000",
                "USER_DAILY_LIMIT": "1500",
            },
        )
        centros_table.grant_read_write_data(centros_import_fn)
        centros_import_bucket.grant_read(centros_import_fn)
        site_bucket.grant_put(centros_import_fn, "data/*")
        centros_import_fn.add_to_role_policy(iam.PolicyStatement(
            actions=["ssm:GetParameter"],
            resources=[f"arn:aws:ssm:{self.region}:{self.account}:parameter{GOOGLE_MAPS_API_KEY_PARAM_NAME}"],
        ))
        # grant_read_write_data no incluye TransactWriteItems (usado por usage_limiter
        # para consumir el tope global y el de usuario de forma atómica).
        centros_import_fn.add_to_role_policy(iam.PolicyStatement(
            actions=["dynamodb:TransactWriteItems"],
            resources=[centros_table.table_arn],
        ))

        centros_import_bucket.add_event_notification(
            s3.EventType.OBJECT_CREATED,
            s3n.LambdaDestination(centros_import_fn),
            s3.NotificationKeyFilter(prefix="uploads/", suffix=".csv"),
        )

        # ── Lambda — proxy geocoding (POST /api/geocode) ──────────────────────────
        geocode_fn = lambda_.Function(self, "GeocodeFunction",
            function_name="vacantes-web-geocode",
            runtime=lambda_.Runtime.PYTHON_3_12,
            handler="geocode.handler.lambda_handler",
            code=lambda_.Code.from_asset(LAMBDAS_DIR),
            timeout=cdk.Duration.seconds(15),
            memory_size=256,
            log_retention=logs.RetentionDays.ONE_MONTH,
            environment={
                "TABLE_NAME": centros_table.table_name,
                "GOOGLE_MAPS_API_KEY_PARAM_NAME": GOOGLE_MAPS_API_KEY_PARAM_NAME,
                "DAILY_LIMIT": "5000",
                "USER_DAILY_LIMIT": "1500",
            },
        )
        centros_table.grant_read_write_data(geocode_fn)
        geocode_fn.add_to_role_policy(iam.PolicyStatement(
            actions=["ssm:GetParameter"],
            resources=[f"arn:aws:ssm:{self.region}:{self.account}:parameter{GOOGLE_MAPS_API_KEY_PARAM_NAME}"],
        ))
        geocode_fn.add_to_role_policy(iam.PolicyStatement(
            actions=["dynamodb:TransactWriteItems"],
            resources=[centros_table.table_arn],
        ))

        # ── Lambda — proxy distance matrix (POST /api/distance) ───────────────────
        distance_fn = lambda_.Function(self, "DistanceFunction",
            function_name="vacantes-web-distance",
            runtime=lambda_.Runtime.PYTHON_3_12,
            handler="distance.handler.lambda_handler",
            code=lambda_.Code.from_asset(LAMBDAS_DIR),
            timeout=cdk.Duration.seconds(15),
            memory_size=256,
            log_retention=logs.RetentionDays.ONE_MONTH,
            environment={
                "TABLE_NAME": centros_table.table_name,
                "GOOGLE_MAPS_API_KEY_PARAM_NAME": GOOGLE_MAPS_API_KEY_PARAM_NAME,
                "DAILY_LIMIT": "5000",
                "USER_DAILY_LIMIT": "1500",
            },
        )
        centros_table.grant_read_write_data(distance_fn)
        distance_fn.add_to_role_policy(iam.PolicyStatement(
            actions=["ssm:GetParameter"],
            resources=[f"arn:aws:ssm:{self.region}:{self.account}:parameter{GOOGLE_MAPS_API_KEY_PARAM_NAME}"],
        ))
        distance_fn.add_to_role_policy(iam.PolicyStatement(
            actions=["dynamodb:TransactWriteItems"],
            resources=[centros_table.table_arn],
        ))

        # ── Cognito — acceso solo por invitación, vía Hosted UI ───────────────────
        # self_sign_up_enabled=False: nadie puede crearse una cuenta por su cuenta.
        # Para invitar a alguien: `aws cognito-idp admin-create-user` (ver
        # infrastructure/README.md) — Cognito le manda un email con contraseña
        # temporal y le obliga a cambiarla en el primer login. Los usuarios ya
        # registrados no se ven afectados por este cambio.
        user_pool = cognito.UserPool(self, "VacantesUserPool",
            user_pool_name="vacantes-web-users",
            self_sign_up_enabled=False,
            sign_in_aliases=cognito.SignInAliases(email=True, username=False),
            auto_verify=cognito.AutoVerifiedAttrs(email=True),
            standard_attributes=cognito.StandardAttributes(
                email=cognito.StandardAttribute(required=True, mutable=True),
            ),
            password_policy=cognito.PasswordPolicy(
                min_length=12,
                require_lowercase=True,
                require_uppercase=True,
                require_digits=True,
                require_symbols=True,
            ),
            account_recovery=cognito.AccountRecovery.EMAIL_ONLY,
            removal_policy=cdk.RemovalPolicy.RETAIN,
        )

        # ── Lambda — aviso por email de cada registro nuevo ───────────────────────
        # Trigger "Post confirmation" de Cognito: se dispara justo cuando el email
        # queda verificado. jdmdeveloper.dev ya está verificado en SES en esta
        # cuenta (lo usa el notificador de comentarios del portfolio), así que no
        # hace falta verificar nada nuevo para poder enviar desde/hacia info@.
        registration_notifier_fn = lambda_.Function(self, "RegistrationNotifierFunction",
            function_name="vacantes-web-registration-notifier",
            runtime=lambda_.Runtime.PYTHON_3_12,
            handler="registration_notifier.handler.lambda_handler",
            code=lambda_.Code.from_asset(LAMBDAS_DIR),
            timeout=cdk.Duration.seconds(10),
            memory_size=128,
            log_retention=logs.RetentionDays.ONE_MONTH,
            environment={
                "FROM_EMAIL": NOTIFY_EMAIL,
                "NOTIFY_EMAIL": NOTIFY_EMAIL,
            },
        )
        # Restringido a la identidad verificada concreta (no resources=["*"]):
        # con "*" este Lambda podría enviar en nombre de CUALQUIER identidad SES
        # verificada en la cuenta (incluida jdmdeveloper-portfolio), no solo la suya.
        registration_notifier_fn.add_to_role_policy(iam.PolicyStatement(
            actions=["ses:SendEmail", "ses:SendRawEmail"],
            resources=[f"arn:aws:ses:{self.region}:{self.account}:identity/jdmdeveloper.dev"],
        ))
        user_pool.add_trigger(cognito.UserPoolOperation.POST_CONFIRMATION, registration_notifier_fn)

        # Prefijo único a nivel de región entre TODOS los clientes de AWS, no solo
        # esta cuenta — si "vacantes-web-auth" ya estuviera cogido por otro tenant,
        # el deploy fallaría y habría que cambiarlo (ej. "vacantes-jdmdeveloper-auth").
        user_pool_domain = user_pool.add_domain("VacantesUserPoolDomain",
            cognito_domain=cognito.CognitoDomainOptions(domain_prefix="vacantes-web-auth"),
        )

        user_pool_client = user_pool.add_client("VacantesUserPoolClient",
            generate_secret=False,  # cliente público (SPA sin backend)
            prevent_user_existence_errors=True,
            o_auth=cognito.OAuthSettings(
                flows=cognito.OAuthFlows(authorization_code_grant=True),
                scopes=[cognito.OAuthScope.OPENID, cognito.OAuthScope.EMAIL],
                callback_urls=[f"https://{DOMAIN}", "http://localhost:5173"],
                logout_urls=[f"https://{DOMAIN}", "http://localhost:5173"],
            ),
            supported_identity_providers=[cognito.UserPoolClientIdentityProvider.COGNITO],
        )

        # Autoriza /api/geocode y /api/distance a nivel de API Gateway: una
        # petición sin un id_token de Cognito válido en Authorization se rechaza
        # ANTES de invocar el Lambda — es la protección real de coste, no solo UX.
        api_authorizer = apigateway.CognitoUserPoolsAuthorizer(self, "VacantesApiAuthorizer",
            cognito_user_pools=[user_pool],
        )

        # ── API Gateway — proxy de Google Maps ────────────────────────────────────
        # Recursos definidos como /api/geocode y /api/distance (con el prefijo
        # "api" incluido) a propósito: CloudFront reenvía la ruta completa que
        # matchea el comportamiento "/api/*" sin quitarle el prefijo, así que el
        # árbol de recursos de la API tiene que coincidir con lo que CloudFront
        # manda de verdad (origin_path="/v1" + "/api/geocode" → recurso /api/geocode
        # dentro del stage v1).
        api = apigateway.RestApi(self, "VacantesApi",
            rest_api_name="vacantes-web-api",
            default_cors_preflight_options=apigateway.CorsOptions(
                allow_origins=[f"https://{DOMAIN}", "http://localhost:5173"],
                allow_methods=["POST"],
                allow_headers=["Content-Type", "Authorization"],
            ),
            deploy_options=apigateway.StageOptions(
                stage_name="v1",
                throttling_rate_limit=5,
                throttling_burst_limit=10,
            ),
        )
        api_resource = api.root.add_resource("api")
        api_resource.add_resource("geocode").add_method("POST", apigateway.LambdaIntegration(geocode_fn),
            authorization_type=apigateway.AuthorizationType.COGNITO,
            authorizer=api_authorizer,
        )
        api_resource.add_resource("distance").add_method("POST", apigateway.LambdaIntegration(distance_fn),
            authorization_type=apigateway.AuthorizationType.COGNITO,
            authorizer=api_authorizer,
        )

        # ── CloudFront — cabeceras de seguridad ───────────────────────────────────
        # Los tokens de Cognito viven en localStorage (arquitectura SPA sin backend,
        # ver src/lib/auth/cognitoAuth.ts) — sin backend no hay forma de usar
        # cookies httpOnly, así que la mitigación real de un XSS es que no llegue a
        # ejecutarse ningún script no autorizado en primer lugar. De ahí la CSP con
        # script-src 'self' (sin unsafe-inline/unsafe-eval): verificado que ni el
        # código propio ni las dependencias empaquetadas (xlsx, pdfjs-dist, jspdf,
        # html2canvas) usan eval/new Function en el build de producción.
        # connect-src necesita el dominio de Cognito para el POST a /oauth2/token
        # (intercambio de code por tokens, ver exchangeCodeForTokens en cognitoAuth.ts).
        security_headers_policy = cloudfront.ResponseHeadersPolicy(self, "SecurityHeadersPolicy",
            response_headers_policy_name="vacantes-web-security-headers",
            security_headers_behavior=cloudfront.ResponseSecurityHeadersBehavior(
                content_security_policy=cloudfront.ResponseHeadersContentSecurityPolicy(
                    content_security_policy=(
                        "default-src 'self'; "
                        "script-src 'self'; "
                        "style-src 'self' 'unsafe-inline'; "
                        "img-src 'self' data:; "
                        "font-src 'self' data:; "
                        f"connect-src 'self' {user_pool_domain.base_url()}; "
                        "worker-src 'self' blob:; "
                        "object-src 'none'; "
                        "base-uri 'self'; "
                        "form-action 'self'; "
                        "frame-ancestors 'none'"
                    ),
                    override=True,
                ),
                content_type_options=cloudfront.ResponseHeadersContentTypeOptions(override=True),
                frame_options=cloudfront.ResponseHeadersFrameOptions(
                    frame_option=cloudfront.HeadersFrameOption.DENY, override=True,
                ),
                referrer_policy=cloudfront.ResponseHeadersReferrerPolicy(
                    referrer_policy=cloudfront.HeadersReferrerPolicy.STRICT_ORIGIN_WHEN_CROSS_ORIGIN,
                    override=True,
                ),
                strict_transport_security=cloudfront.ResponseHeadersStrictTransportSecurity(
                    access_control_max_age=cdk.Duration.days(365),
                    include_subdomains=True,
                    preload=True,
                    override=True,
                ),
                xss_protection=cloudfront.ResponseHeadersXSSProtection(
                    protection=True, mode_block=True, override=True,
                ),
            ),
        )

        # ── CloudFront — sitio principal (S3 por defecto, /api/* a API Gateway) ──
        site_cdn = cloudfront.Distribution(self, "SiteCDN",
            default_behavior=cloudfront.BehaviorOptions(
                origin=origins.S3BucketOrigin.with_origin_access_control(
                    site_bucket,
                    origin_access_control=site_oac,
                ),
                viewer_protocol_policy=cloudfront.ViewerProtocolPolicy.REDIRECT_TO_HTTPS,
                cache_policy=cloudfront.CachePolicy.CACHING_OPTIMIZED,
                response_headers_policy=security_headers_policy,
            ),
            additional_behaviors={
                "/api/*": cloudfront.BehaviorOptions(
                    origin=origins.RestApiOrigin(api),
                    viewer_protocol_policy=cloudfront.ViewerProtocolPolicy.REDIRECT_TO_HTTPS,
                    cache_policy=cloudfront.CachePolicy.CACHING_DISABLED,
                    allowed_methods=cloudfront.AllowedMethods.ALLOW_ALL,
                    origin_request_policy=cloudfront.OriginRequestPolicy.ALL_VIEWER_EXCEPT_HOST_HEADER,
                    response_headers_policy=security_headers_policy,
                ),
            },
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

        # Política explícita con nombre propio (en vez de role.add_to_principal_policy
        # repetido, que crea una "default policy" en el rol importado nombrada solo a
        # partir del construct id — con el mismo rol compartido importado también por
        # JdmStack, ambos stacks generaban el mismo nombre de política y CloudFormation
        # rechazaba el segundo deploy con "already managed by another stack").
        github_actions_policy = iam.Policy(self, "GithubActionsDeployPolicy",
            policy_name="vacantes-web-github-actions-deploy",
            statements=[
                iam.PolicyStatement(
                    actions=["s3:PutObject", "s3:DeleteObject", "s3:ListBucket"],
                    resources=[site_bucket.bucket_arn, site_bucket.arn_for_objects("*")],
                ),
                iam.PolicyStatement(
                    actions=["cloudfront:CreateInvalidation"],
                    resources=[f"arn:aws:cloudfront::{self.account}:distribution/{site_cdn.distribution_id}"],
                ),
                # Permite "cdk deploy" desde GitHub Actions: el CLI de CDK no usa
                # estas credenciales directamente para crear recursos, solo para
                # asumir los roles que el bootstrap de CDK ya creó (deploy-role
                # hace las llamadas a CloudFormation, cfn-exec-role es quien de
                # verdad tiene permiso para crear/modificar recursos). Así este
                # Role no necesita permisos amplios de IAM/CloudFormation.
                iam.PolicyStatement(
                    actions=["sts:AssumeRole"],
                    resources=[
                        f"arn:aws:iam::{self.account}:role/cdk-hnb659fds-*-role-{self.account}-eu-west-1",
                        f"arn:aws:iam::{self.account}:role/cdk-hnb659fds-*-role-{self.account}-us-east-1",
                    ],
                ),
                iam.PolicyStatement(
                    actions=["ssm:GetParameter"],
                    resources=[
                        f"arn:aws:ssm:eu-west-1:{self.account}:parameter/cdk-bootstrap/hnb659fds/version",
                        f"arn:aws:ssm:us-east-1:{self.account}:parameter/cdk-bootstrap/hnb659fds/version",
                    ],
                ),
            ],
        )
        github_actions_policy.attach_to_role(github_actions_role)

        # ── Outputs ────────────────────────────────────────────────────────────
        cdk.CfnOutput(self, "SiteUrl", value=f"https://{DOMAIN}")
        cdk.CfnOutput(self, "SiteCDNDomain",
            value=site_cdn.distribution_domain_name,
            description="CloudFront domain → IONOS: CNAME vacantes → este valor",
        )
        cdk.CfnOutput(self, "SiteCDNDistributionId", value=site_cdn.distribution_id)
        cdk.CfnOutput(self, "SiteBucketName", value=site_bucket.bucket_name)
        cdk.CfnOutput(self, "CentrosImportBucketName", value=centros_import_bucket.bucket_name)
        cdk.CfnOutput(self, "CentrosTableName", value=centros_table.table_name)
        cdk.CfnOutput(self, "GithubActionsRoleArn",
            value=github_actions_role.role_arn,
            description="GitHub secret: AWS_DEPLOY_ROLE_ARN",
        )
        cdk.CfnOutput(self, "CognitoUserPoolId", value=user_pool.user_pool_id)
        cdk.CfnOutput(self, "CognitoUserPoolClientId",
            value=user_pool_client.user_pool_client_id,
            description="GitHub secret: COGNITO_CLIENT_ID",
        )
        cdk.CfnOutput(self, "CognitoHostedUiDomain",
            value=user_pool_domain.base_url(),
            description="GitHub secret: COGNITO_HOSTED_UI_DOMAIN",
        )
