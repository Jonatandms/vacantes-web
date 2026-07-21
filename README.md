# Vacantes web

Aplicación web para ordenar preferencias en el acto de elección semanal de vacantes
docentes: sube el PDF o Excel de vacantes, indica tu ubicación, filtra y ordena por
distancia, y ve clasificando vacantes en una lista de preferencias reordenable
(arrastrando o escribiendo el número de posición). Al terminar, comprueba que no te
has dejado ninguna sin clasificar.

En producción: [vacantes.jdmdeveloper.dev](https://vacantes.jdmdeveloper.dev).

El frontend es una SPA (Vite + React + TypeScript) servida como sitio estático desde
S3+CloudFront. Los datos de tu sesión (fichero cargado, selección, orden) se guardan
solo en el `localStorage` de tu navegador — si lo borras o cambias de equipo, se
pierden. Las llamadas a Google Maps están centralizadas en un backend propio (AWS
Lambda): la API key de Google **nunca llega al navegador**, ver "Arquitectura" más
abajo.

Requiere iniciar sesión para poder usar la app — el acceso es solo por invitación
(no hay auto-registro), ver "Autenticación" más abajo. La lista final de
preferencias se puede exportar a PDF con el botón correspondiente.

## Puesta en marcha (frontend)

```bash
npm install
cp .env.example .env          # o pega VITE_COGNITO_CLIENT_ID / VITE_COGNITO_DOMAIN a mano
npm run dev                   # http://localhost:5173 — /api y /data se proxean al despliegue real (ver vite.config.ts)
npm run build                 # build de producción en dist/
npm run test                  # tests (vitest)
```

Las dos variables de entorno (`VITE_COGNITO_CLIENT_ID`, `VITE_COGNITO_DOMAIN`) son
las del User Pool Client de Cognito ya desplegado — no son secretas (un client ID de
OAuth público no lo es), solo identifican a qué Cognito hablar. Sácalas de los
outputs de `cdk deploy` (`CognitoUserPoolClientId`, `CognitoHostedUiDomain`).

## Autenticación

Amazon Cognito con acceso solo por invitación (sin auto-registro, sin federación
con Google), vía Hosted UI. Para dar acceso a alguien nuevo hay que crearle la
cuenta a mano — ver "Invitar a un usuario nuevo" en
[`infrastructure/README.md`](infrastructure/README.md). El flujo de login
(Authorization Code + PKCE, refresco de sesión) corre en el navegador — ver
`src/lib/auth/`. La protección real no es la pantalla de login: `/api/geocode` y
`/api/distance` llevan un Cognito Authorizer en API Gateway que rechaza cualquier
petición sin un `id_token` válido, así que aunque alguien se salte la UI, la API
sigue cerrada. Cada llamada autenticada también incrementa un contador por usuario
en DynamoDB (`vacantes-web-centros`, items `USER#<sub>#<kind>`) para poder ver
cuánto usa la herramienta cada persona.

## Arquitectura

```text
navegador → CloudFront (vacantes.jdmdeveloper.dev)
              ├─ / (default)  → S3 (SPA + data/centros.json)
              └─ /api/*       → API Gateway → Lambda (geocode / distance)
                                                  ↓
                                          Google Maps REST API
                                     (key en SSM, solo la lee el Lambda)
```

- **`GET /data/centros.json`**: snapshot estático con las coordenadas de ~1.064
  centros educativos de Aragón, generado por `CentrosImportFunction` a partir del CSV
  oficial. Es la primera fuente que consulta el frontend (`src/lib/geocoding/centrosDataset.ts`)
  — cubre la inmensa mayoría de los centros sin llamar a ninguna API.
- **`POST /api/geocode`** / **`POST /api/distance`**: proxy hacia Geocoding API /
  Distance Matrix API. Se usan solo para geocodificar tu propia dirección y calcular
  distancia en coche, y como último recurso si un centro no está en `centros.json`.
- **`CentrosImportFunction`**: Lambda disparada al subir un CSV a
  `s3://vacantes-web-centros-import-<account>/uploads/`. La mayoría de filas del CSV
  oficial ya traen coordenadas en la columna `emaps` (extraíbles sin llamar a Google);
  solo geocodifica de verdad las que no las traen.
- Un contador diario en DynamoDB (`vacantes-web-centros`, items `USAGE#...`) pone un
  tope duro a las llamadas a Google — no solo alertas de presupuesto.

Infraestructura como código en `infrastructure/` (AWS CDK, Python) — ver
[`infrastructure/README.md`](infrastructure/README.md) para desplegarla.

## Formatos de fichero de vacantes admitidos

- **PDF**: el formato "Relación de vacantes singulares" del Gobierno de Aragón (ver
  `Vacantes oferta singular 08-06-2026.pdf` en la raíz del proyecto como ejemplo). El
  parser (`src/lib/parsing/pdf/`) está verificado contra las 16 vacantes reales de ese
  documento, incluyendo los casos límite (especialidad envuelta en dos líneas, vacantes
  perfiladas, distintos cuerpos, bloques sin campos opcionales...).
- **Excel (.xlsx)**: se esperan columnas equivalentes a los campos del PDF. Ver
  [`docs/excel-column-mapping.md`](docs/excel-column-mapping.md) para el mapeo exacto de
  cabeceras reconocidas y cómo ajustarlo si un fichero real usa cabeceras distintas.

## Estructura del proyecto

```text
src/
  lib/parsing/pdf/      parser del PDF (extractPdfLines + parseVacantesFromLines)
  lib/parsing/excel/    parser del Excel de vacantes
  lib/geocoding/        cliente del proxy de Maps (geocodeProfesor/geocodeCentro/distanceMatrix) y dataset de centros
  lib/moveItem.ts       utilidad de reordenación (compartida por drag&drop y edición manual)
  store/                estado global (Zustand, persistido en localStorage)
  components/           UI (subida de fichero, ubicación, tabla, lista seleccionada, modal)
infrastructure/
  vacantes_web_stack/   stacks CDK (certificado ACM + sitio/datos/proxy)
  lambdas/               centros_import, geocode, distance (Python, sin dependencias externas)
```
