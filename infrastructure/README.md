# Infraestructura de `vacantes-web` (AWS CDK, Python)

Dos stacks:

- **`VacantesWebCertsStack`** (`us-east-1`) — certificado ACM para `vacantes.jdmdeveloper.dev`
  (CloudFront exige que el certificado viva en `us-east-1`, sea cual sea la región del
  resto de recursos).
- **`VacantesWebStack`** (`eu-west-1`) — todo lo demás: sitio estático (S3+CloudFront),
  pipeline de importación de centros (S3 → Lambda → DynamoDB → snapshot), el proxy
  server-side de Google Maps (Lambda + API Gateway, detrás de `/api/*` en la misma
  distribución CloudFront), y un User Pool de Cognito (auto-registro, Hosted UI) que
  protege `/api/geocode` y `/api/distance` con un Authorizer — sin sesión válida, API
  Gateway rechaza la petición antes de llegar al Lambda.

## Requisitos

- Python 3.12, `pip install -r requirements.txt` (crea antes un venv).
- AWS CDK CLI (`npm install -g aws-cdk`).
- Credenciales AWS con permisos suficientes en la cuenta `880562125139` (compartida con
  `jdmdeveloper-portfolio`), región `eu-west-1` (+ `us-east-1` para el certificado).

## Primer despliegue (orden)

1. **Certificado**: `cdk deploy VacantesWebCertsStack`. Al terminar (o durante, se queda
   esperando), coge el registro CNAME de validación con:
   ```bash
   aws acm describe-certificate --region us-east-1 --certificate-arn <ARN-del-output> \
     --query "Certificate.DomainValidationOptions[0].ResourceRecord"
   ```
   y añádelo en IONOS, en la zona `jdmdeveloper.dev`. Cuando ACM lo valide (automático,
   sondea la zona cada pocos minutos), el `cdk deploy` termina solo.
2. Pega el ARN del output `SiteCertificateArn` como `SITE_CERTIFICATE_ARN` en
   `vacantes_web_stack/vacantes_web_stack.py` (ya está hecho tras el primer deploy real
   de este proyecto — no hace falta repetirlo salvo que se recree el certificado desde cero).
3. **Parámetro SSM con la API key de Google** (Geocoding API habilitada, sin restricción
   de referrer — se llama server-to-server desde los 3 Lambdas):
   ```bash
   aws ssm put-parameter --name /vacantes-web/google-maps-api-key \
     --type SecureString --value 'tu-api-key' --region eu-west-1
   ```
4. `cdk deploy VacantesWebStack` (o `cdk deploy --all` para desplegar ambas stacks de
   una vez si el certificado ya está listo).
5. Añade el CNAME final en IONOS: `vacantes` → el dominio del output `SiteCDNDomain`
   (algo como `dXXXXXXXXXXXXX.cloudfront.net`).
6. Copia los outputs `CognitoUserPoolClientId`/`CognitoHostedUiDomain` a los GitHub
   Secrets `COGNITO_CLIENT_ID`/`COGNITO_HOSTED_UI_DOMAIN` del repo (el workflow los
   exporta como `VITE_COGNITO_*` en el build del frontend — ver `.env.example`).
7. Sube el build del frontend (o deja que lo haga el pipeline de GitHub Actions,
   `.github/workflows/deploy.yml`, en cada push a `main`).

## Invitar a un usuario nuevo

El User Pool tiene `self_sign_up_enabled=False`: nadie puede crearse una cuenta
por su cuenta, así que dar acceso a alguien es una acción manual:

```bash
aws cognito-idp admin-create-user \
  --user-pool-id <CognitoUserPoolId> \
  --username persona@ejemplo.com \
  --user-attributes Name=email,Value=persona@ejemplo.com Name=email_verified,Value=true \
  --desired-delivery-mediums EMAIL
```

Cognito le manda un email con una contraseña temporal; al entrar por primera vez
en el Hosted UI, se le obliga a cambiarla por la suya (flujo `NEW_PASSWORD_REQUIRED`,
ya gestionado automáticamente por la Hosted UI, sin nada que tocar en el frontend).
`CognitoUserPoolId` es un output de `cdk deploy` (o `aws cognito-idp list-user-pools
--max-results 20`).

Para quitarle el acceso a alguien más adelante:

```bash
aws cognito-idp admin-disable-user --user-pool-id <CognitoUserPoolId> --username persona@ejemplo.com
```

## Cargar / actualizar el directorio de centros

El CSV oficial (`centrosdocentes.catedu.es`, exportado por provincia) se sube a mano:

```bash
aws s3 cp centros.csv \
  s3://vacantes-web-centros-import-880562125139/uploads/centros.csv
```

Eso dispara `CentrosImportFunction` automáticamente: geocodifica lo que haga falta,
actualiza `vacantes-web-centros` en DynamoDB, y regenera `data/centros.json` en el
bucket del sitio (con invalidación de CloudFront solo para esa ruta). Revisa
CloudWatch Logs del Lambda (`/aws/lambda/vacantes-web-centros-import`) para ver cuántas
filas se resolvieron directamente del CSV frente a las que necesitaron geocoding real.

## Comandos útiles

```bash
cdk diff VacantesWebStack        # ver qué cambiaría antes de desplegar
cdk deploy --all                 # desplegar ambas stacks
cdk destroy VacantesWebStack      # DynamoDB y el bucket de importación tienen RemovalPolicy.RETAIN
```
