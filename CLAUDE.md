# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Qué es

SPA (Vite + React + TypeScript) para que un docente ordene sus preferencias en el
acto de elección semanal de vacantes del Gobierno de Aragón: sube el PDF/Excel
oficial de vacantes, indica su ubicación, filtra/ordena por distancia y va
clasificando vacantes en una lista de preferencias reordenable (drag&drop o
escribiendo la posición). Exporta la lista final a PDF. En producción:
[vacantes.jdmdeveloper.dev](https://vacantes.jdmdeveloper.dev).

Todo el estado de sesión (fichero cargado, selección, orden) vive solo en
`localStorage` del navegador (Zustand `persist`, key `vacantes-web:session:v1`)
— no hay backend de datos de usuario, solo el proxy de Maps y el contador de uso.

## Comandos

```bash
npm run dev          # http://localhost:5173 — /api y /data se proxean al despliegue real (vite.config.ts)
npm run build        # tsc -b && vite build
npm run lint         # oxlint
npm run test         # vitest run (una sola pasada)
npm run test:watch   # vitest en watch
npx vitest run src/lib/parsing/pdf/__tests__/parseVacantesFromLines.test.ts   # un único archivo de test
npx vitest run -t "nombre del test"                                          # un test por nombre
```

Frontend sin backend local: no hay `npm run dev` de una API propia. `/api/*` y
`/data/*` se proxean al despliegue real de producción (ver `vite.config.ts`), así
que en local se llama a la infraestructura AWS ya desplegada.

Infraestructura (`infrastructure/`, AWS CDK en Python): comandos y orden de
despliegue en [`infrastructure/README.md`](infrastructure/README.md)
(`cdk diff`, `cdk deploy --all`, etc.). Requiere venv propio con
`pip install -r infrastructure/requirements.txt`.

## Arquitectura

```text
navegador → CloudFront (vacantes.jdmdeveloper.dev)
              ├─ / (default)  → S3 (SPA + data/centros.json)
              └─ /api/*       → API Gateway (Cognito Authorizer) → Lambda (geocode / distance)
                                                                        ↓
                                                                Google Maps REST API
                                                           (key en SSM, solo la lee el Lambda)
```

- La API key de Google **nunca llega al navegador**: `geocode`/`distance` son
  Lambdas Python sin dependencias externas que llaman a la REST API de Google
  directamente (`infrastructure/lambdas/common/google_client.py`), leyendo la key
  desde SSM Parameter Store.
- **`GET /data/centros.json`**: snapshot estático con las coordenadas de ~1.064
  centros educativos de Aragón. Es la primera fuente que consulta el frontend
  (`src/lib/geocoding/centrosDataset.ts`) — cubre la inmensa mayoría de los centros
  sin llamar a ninguna API. Solo se recurre a `POST /api/geocode` / `/api/distance`
  para geocodificar la dirección propia del profesor y como último recurso si un
  centro no está en el snapshot.
- **`CentrosImportFunction`** (`infrastructure/lambdas/centros_import/`): Lambda
  disparada al subir el CSV oficial a
  `s3://vacantes-web-centros-import-<account>/uploads/`. La mayoría de filas ya
  traen coordenadas en la columna `emaps` (extraíbles sin llamar a Google,
  `coords.py`); solo geocodifica de verdad las que no las traen. Actualiza
  DynamoDB (`vacantes-web-centros`) y regenera `data/centros.json` en S3.
- Autenticación: Cognito con acceso solo por invitación (`self_sign_up_enabled=False`
  — nadie puede crearse una cuenta por su cuenta), vía Hosted UI. Invitar a alguien
  es `aws cognito-idp admin-create-user` (ver "Invitar a un usuario nuevo" en
  `infrastructure/README.md`). El flujo de login (Authorization Code + PKCE,
  refresco de sesión) corre entero en el navegador (`src/lib/auth/`); todas las
  llamadas a `/api/*` pasan por `src/lib/apiFetch.ts`, que añade el
  `Authorization: Bearer <id_token>` y limpia la sesión local si la API devuelve
  401/403. La protección real no es la UI de login sino el Cognito Authorizer en
  API Gateway: sin `id_token` válido rechaza la petición antes de llegar al
  Lambda. Cada llamada autenticada incrementa un contador por usuario en DynamoDB
  (items `USER#<sub>#<kind>`), y un contador diario (`USAGE#...`) pone un tope
  duro a las llamadas a Google.
- El trigger "Post confirmation" de Cognito hacia
  `infrastructure/lambdas/registration_notifier/` (aviso por SES) es un resto del
  antiguo modelo de auto-registro: `AdminCreateUser` + el cambio de contraseña
  obligatorio en el primer login (`NEW_PASSWORD_REQUIRED`) NO disparan Post
  Confirmation, así que con el acceso solo por invitación este Lambda ya no se
  ejecuta en la práctica (tiene sentido: ahora el propio admin es quien crea la
  cuenta, no necesita que se lo avisen). Nunca debe lanzar excepción si algún día
  vuelve a dispararse, porque Cognito trataría eso como un fallo de la propia
  confirmación del usuario.
- Infraestructura como código en `infrastructure/` (AWS CDK, Python): dos stacks,
  `VacantesWebCertsStack` (certificado ACM en `us-east-1`, obligatorio para
  CloudFront) y `VacantesWebStack` (`eu-west-1`, todo lo demás — sitio, pipeline de
  centros, proxy de Maps, Cognito). Ver `infrastructure/README.md` para el orden
  de despliegue (el certificado y el parámetro SSM de la API key son pasos
  manuales previos al primer `cdk deploy`).
- CI/CD: `.github/workflows/deploy.yml`, en cada push a `main` — primero
  `cdk deploy --all`, luego build del frontend (con `VITE_COGNITO_*` inyectadas
  desde GitHub Secrets) y `aws s3 sync` a S3 excluyendo `data/*` (ese directorio lo
  mantiene al día `CentrosImportFunction`, no el build del frontend) + invalidación
  de CloudFront.

### Parsing de ficheros de vacantes

`src/lib/parsing/parseVacantesFile.ts` decide por extensión y hace `import()`
dinámico del parser correspondiente (pdfjs-dist y xlsx son pesados, no deben ir en
el bundle inicial):

- **PDF**: el Gobierno de Aragón usa al menos 4 variantes de este documento —
  "vacantes singulares" (acto de elección semanal, Secundaria), "oferta
  general/ordinaria a funcionarios" (Secundaria), "oferta ordinaria a interinos,
  inicio de curso" (Secundaria) y "oferta a funcionarios del cuerpo de Maestros"
  (Primaria) — cada una con su propia cabecera de página (filtrada como ruido en
  `extractPdfLines.ts`, `STATIC_NOISE_LINES`; el prefijo del badge de cabecera
  también cambia, "SEC - AAAA - N" en Secundaria vs "PRI - AAAA - N" en Primaria)
  y algunas con campos que las otras no traen: `obligacion`
  ("Obligatoria"/"Voluntaria") solo en las variantes de oferta general/ordinaria;
  `itinerante` (implica desplazarse entre varios centros) solo en la de Primaria.
  Parseado por `extractPdfLines` y `parseVacantesFromLines` (`src/lib/parsing/pdf/`),
  verificado contra documentos reales de las 4 variantes: casos límite incluyen
  especialidad/nombre de centro/nombre de cuerpo envueltos en varias líneas,
  códigos de vacante de 1 a 6 dígitos (los cortos, de 1-3 dígitos, solo aparecen
  en las variantes de oferta general), códigos de especialidad alfabéticos en
  Primaria (`AL`, `EF1`, `PRI`) frente a numéricos en Secundaria (`001`),
  municipios con artículo entre paréntesis (`ALMUNIA DE DOÑA GODINA (LA)`),
  nombres de centro que también terminan en paréntesis sin ser la provincia
  (`... (ETESDA)` — se distingue comprobando que el paréntesis final sea una de
  las 3 provincias de Aragón, ver `PROVINCIAS_ARAGON` en
  `parseVacantesFromLines.ts`), y el nombre del perfil (etiqueta "Perfiles") que
  va DESPUÉS de su etiqueta, no antes — al revés que Causa/Información
  Adicional/Requisitos Vacante Perfilada — porque si no se pierde entero cuando
  el bloque no tiene un "Requisitos Vacante Perfilada" propio que lo reclame
  (ver el razonamiento forward/backward en `labels.ts`).
- **Excel (.xlsx)**: columnas equivalentes a los campos del PDF —
  [`docs/excel-column-mapping.md`](docs/excel-column-mapping.md) documenta el
  mapeo exacto de cabeceras reconocidas (`excelColumnMap.ts`) y cómo ajustarlo si
  un fichero real trae cabeceras distintas.

### Estado y UI

- `src/store/useVacantesStore.ts` (Zustand + `persist`): única fuente de verdad —
  vacantes parseadas, ubicación del profesor, orden de selección, estado de
  geocodificación. `reorderSelected`/`reorderByManualPosition` comparten
  `src/lib/moveItem.ts` (misma lógica para drag&drop y edición manual de posición).
  El `partialize` solo persiste los campos de datos, no el estado transitorio de
  geocodificación (`geocodingStatus`/`geocodingProgress` se resetean a `idle` en
  cada `loadVacantes`/`reset`).
- `src/components/`: subida de fichero, input de ubicación, tabla de vacantes
  (`@tanstack/react-table`), lista de seleccionadas (dnd-kit), modal de
  verificación (comprueba que no queden vacantes sin clasificar), export a PDF
  (`jspdf`).
