# Mapeo de columnas del Excel de vacantes

`src/lib/parsing/excel/parseVacantesFromExcel.ts` espera un Excel con una fila de
cabecera en la primera fila de la primera hoja, y una vacante por fila. No se ha
podido contrastar contra un fichero Excel real (no se disponía de ejemplo al
construir esta app), así que las columnas asumidas son las equivalentes a los
campos que aparecen en el PDF "Relación de vacantes singulares" del Gobierno de
Aragón.

Las cabeceras se comparan sin distinguir mayúsculas/acentos (ver `normalizeText`),
así que "Código Vacante", "codigo vacante" o "CÓDIGO VACANTE" son equivalentes.

| Campo del modelo | Cabeceras reconocidas |
| --- | --- |
| `codigoVacante` (**obligatorio**) | Código Vacante, Cód. Vacante, Cod Vacante, Vacante, Nº Vacante, Num Vacante |
| `codigoCentro` (**obligatorio**) | Código Centro, Cód. Centro, Cod Centro, Código del Centro |
| `nombreCentro` (**obligatorio**) | Centro, Nombre Centro, Nombre del Centro |
| `municipio` (**obligatorio**) | Municipio, Localidad |
| `provincia` (**obligatorio**) | Provincia |
| `cuerpoCodigo` (**obligatorio**) | Cód. Cuerpo, Código Cuerpo, Cod Cuerpo |
| `cuerpoNombre` (**obligatorio**) | Cuerpo |
| `especialidadCodigo` (**obligatorio**) | Cód. Especialidad, Código Especialidad, Cod Especialidad |
| `especialidadNombre` (**obligatorio**) | Especialidad |
| `causa` | Causa |
| `jornada` | Jornada |
| `duracion` | Duración |
| `obligacion` | Obligación, Obligatoriedad (valores: "Obligatoria" / "Voluntaria") |
| `itinerante` | Itinerante (valores reconocidos como "sí": Si, Sí, True, 1, X) |
| `horasLectivas` | Horas Lectivas |
| `fechaFinalEstimada` | Fecha Final Estimada, Fecha Final |
| `perfilada` | Perfilada (valores reconocidos como "sí": Si, Sí, True, 1, X) |
| `perfilesTexto` | Perfiles, Perfiles / Requisitos, Requisitos Vacante Perfilada, Requisitos |
| `informacionAdicional` | Información Adicional, Info Adicional |

Si llega un Excel real con cabeceras distintas a las de esta tabla, hay dos opciones:

1. Añadir el alias real a `COLUMN_ALIASES` en `excelColumnMap.ts` (recomendado si es
   una variación razonable, ej. "Cod.Vacante" sin espacio).
2. Revisar si el fichero real usa un orden de columnas distinto — no importa, el
   parser resuelve cada columna por su cabecera, no por posición.

Las filas en blanco se ignoran. Si falta alguna columna obligatoria en la cabecera,
se rechaza el fichero entero con un único error. Si a una fila concreta le falta el
valor de un campo obligatorio, se descarta solo esa fila y se reporta como error de
fila (sin bloquear el resto).
