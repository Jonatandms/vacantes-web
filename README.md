# Vacantes web

Aplicación web personal para ordenar preferencias en el acto de elección semanal de
vacantes docentes: sube el PDF o Excel de vacantes, indica tu ubicación, filtra y
ordena por distancia, y ve clasificando vacantes en una lista de preferencias
reordenable (arrastrando o escribiendo el número de posición). Al terminar, comprueba
que no te has dejado ninguna sin clasificar.

Es una SPA estática (Vite + React + TypeScript): todo corre en tu navegador, sin
backend ni base de datos. Los datos (fichero cargado, selección, orden) se guardan en
el `localStorage` de tu navegador — si lo borras o cambias de equipo, se pierden.

## Puesta en marcha

```bash
npm install
cp .env.example .env.local   # ver "Configurar Google Maps" más abajo
npm run dev                  # http://localhost:5173
npm run build                # build de producción en dist/
npm run test                 # tests (vitest)
```

## Configurar Google Maps

El cálculo de distancias usa la Google Maps JavaScript API directamente desde el
navegador (no hay backend que pueda ocultar la clave), así que necesitas tu propia
API key:

1. Crea o reutiliza un proyecto en [Google Cloud Console](https://console.cloud.google.com/).
2. Habilita estas 3 APIs (menú "APIs y servicios" → "Biblioteca"):
   - **Maps JavaScript API**
   - **Places API**
   - **Distance Matrix API** (se usa a través de la librería "routes" de la Maps JS API)
3. Asocia una cuenta de facturación al proyecto. Google exige tarjeta aunque haya cuota
   gratuita mensual; para el uso de una sola persona en actos de elección semanales, el
   consumo real está muy por debajo de esa cuota.
4. Crea una API key ("Credenciales" → "Crear credenciales" → "Clave de API").
5. **Restringe la key por HTTP referrer** ("Restricciones de aplicación" → "Sitios web"):
   añade `localhost:5173/*` para desarrollo y el dominio real donde despliegues la app
   en producción. Esto es importante: al ser una SPA estática, la key queda visible en
   el código que se sirve al navegador; restringirla por referrer evita que otros la
   usen desde un dominio distinto.
6. Copia la key a `.env.local`:

   ```sh
   VITE_GOOGLE_MAPS_API_KEY=tu-api-key
   ```

Sin esta variable configurada, la app sigue funcionando para subir el fichero, ver la
tabla y clasificar vacantes, pero avisa de que no puede calcular distancias.

## Formatos de fichero admitidos

- **PDF**: el formato "Relación de vacantes singulares" del Gobierno de Aragón (ver
  `Vacantes oferta singular 08-06-2026.pdf` en la raíz del proyecto como ejemplo). El
  parser (`src/lib/parsing/pdf/`) está verificado contra las 16 vacantes reales de ese
  documento, incluyendo los casos límite (especialidad envuelta en dos líneas, vacantes
  perfiladas, distintos cuerpos, bloques sin campos opcionales...).
- **Excel (.xlsx)**: se esperan columnas equivalentes a los campos del PDF. Ver
  [`docs/excel-column-mapping.md`](docs/excel-column-mapping.md) para el mapeo exacto de
  cabeceras reconocidas y cómo ajustarlo si un fichero real usa cabeceras distintas.

## Cómo funciona el cálculo de distancia

Por cada centro educativo único (nombre + municipio + provincia, que es lo único que
trae el PDF) se intenta resolver su ubicación con Google Places (más preciso que
geocodificar solo la dirección); si no lo encuentra, se usa el municipio como
aproximación. Después se calcula la distancia en coche desde tu ubicación con
Distance Matrix. Los resultados se cachean en `localStorage` (por centro y por combinación
origen+centro), así que cargar el mismo PDF otra semana, con muchos centros repetidos,
no vuelve a gastar cuota de la API para los que ya se resolvieron antes.

## Estructura del proyecto

```text
src/
  lib/parsing/pdf/      parser del PDF (extractPdfLines + parseVacantesFromLines)
  lib/parsing/excel/    parser del Excel
  lib/geocoding/        Google Maps: geocoding de centros/profesor y distancias
  lib/moveItem.ts       utilidad de reordenación (compartida por drag&drop y edición manual)
  store/                estado global (Zustand, persistido en localStorage)
  components/           UI (subida de fichero, ubicación, tabla, lista seleccionada, modal)
```
