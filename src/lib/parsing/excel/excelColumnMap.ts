import { normalizeText } from '../../normalizeText';

export type VacanteFieldKey =
  | 'codigoVacante'
  | 'codigoCentro'
  | 'nombreCentro'
  | 'municipio'
  | 'provincia'
  | 'cuerpoCodigo'
  | 'cuerpoNombre'
  | 'especialidadCodigo'
  | 'especialidadNombre'
  | 'causa'
  | 'jornada'
  | 'duracion'
  | 'obligacion'
  | 'itinerante'
  | 'horasLectivas'
  | 'fechaFinalEstimada'
  | 'perfilada'
  | 'perfilesTexto'
  | 'informacionAdicional';

export const REQUIRED_FIELDS: readonly VacanteFieldKey[] = [
  'codigoVacante',
  'codigoCentro',
  'nombreCentro',
  'municipio',
  'provincia',
  'cuerpoCodigo',
  'cuerpoNombre',
  'especialidadCodigo',
  'especialidadNombre',
];

/**
 * Alias de cabecera esperados por campo (comparados vía normalizeText: sin acentos, en
 * minúsculas). Documentado también en docs/excel-column-mapping.md para poder ajustarlo
 * el día que llegue un Excel real con cabeceras distintas.
 */
const COLUMN_ALIASES: Record<VacanteFieldKey, string[]> = {
  codigoVacante: ['codigo vacante', 'cod. vacante', 'cod vacante', 'vacante', 'nº vacante', 'num vacante'],
  codigoCentro: ['codigo centro', 'cod. centro', 'cod centro', 'codigo del centro'],
  nombreCentro: ['centro', 'nombre centro', 'nombre del centro'],
  municipio: ['municipio', 'localidad'],
  provincia: ['provincia'],
  cuerpoCodigo: ['cod. cuerpo', 'codigo cuerpo', 'cod cuerpo'],
  cuerpoNombre: ['cuerpo'],
  especialidadCodigo: ['cod. especialidad', 'codigo especialidad', 'cod especialidad'],
  especialidadNombre: ['especialidad'],
  causa: ['causa'],
  jornada: ['jornada'],
  duracion: ['duracion'],
  obligacion: ['obligacion', 'obligatoriedad'],
  itinerante: ['itinerante'],
  horasLectivas: ['horas lectivas'],
  fechaFinalEstimada: ['fecha final estimada', 'fecha final'],
  perfilada: ['perfilada'],
  perfilesTexto: ['perfiles', 'perfiles / requisitos', 'requisitos vacante perfilada', 'requisitos'],
  informacionAdicional: ['informacion adicional', 'info adicional'],
};

const NORMALIZED_ALIAS_TO_FIELD: Map<string, VacanteFieldKey> = new Map(
  Object.entries(COLUMN_ALIASES).flatMap(([field, aliases]) =>
    aliases.map((alias) => [normalizeText(alias), field as VacanteFieldKey] as const),
  ),
);

/** Resuelve una cabecera de columna del Excel al campo del modelo de datos, o null si no se reconoce. */
export function resolveColumn(header: string): VacanteFieldKey | null {
  return NORMALIZED_ALIAS_TO_FIELD.get(normalizeText(header)) ?? null;
}
