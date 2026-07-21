/**
 * Etiquetas de la "zona de campos" de cada bloque de vacante (todo lo que va
 * después de la línea de cabecera combinada "- Vacante - - Cuerpo/Especialidad - - Centro -").
 *
 * pdfjs-dist no extrae el texto en orden visual: para Jornada, Duración, Horas Lectivas,
 * Fecha Final Estimada y Perfilada, el valor aparece justo DESPUÉS de su etiqueta (forward).
 * Para Causa, Perfiles, Requisitos Vacante Perfilada e Información Adicional, el valor
 * aparece ANTES de su etiqueta, como texto "huérfano" que la etiqueta reclama al llegar
 * (backward) — verificado carácter a carácter contra las 16 vacantes reales del PDF de muestra.
 */
export type ZoneLabel =
  | 'Jornada'
  | 'Duración'
  | 'Obligación'
  | 'Causa'
  | 'Horas Lectivas'
  | 'Fecha Final Estimada'
  | 'Perfilada'
  | 'Perfiles'
  | 'Requisitos Vacante Perfilada'
  | 'Información Adicional';

export const FORWARD_LABELS: readonly ZoneLabel[] = [
  'Jornada',
  'Duración',
  // Solo presente en los documentos de oferta general/ordinaria, no en el
  // "singular": indica si aceptar la vacante es obligatorio o voluntario.
  'Obligación',
  'Horas Lectivas',
  'Fecha Final Estimada',
  'Perfilada',
];

export const BACKWARD_LABELS: readonly ZoneLabel[] = [
  'Causa',
  'Perfiles',
  'Requisitos Vacante Perfilada',
  'Información Adicional',
];

export const ZONE_LABELS: readonly ZoneLabel[] = [...FORWARD_LABELS, ...BACKWARD_LABELS];

/** Las 3 etiquetas que cierran la cabecera de cada bloque (aparecen como líneas independientes, en orden variable). */
export const BLOCK_HEADER_LABELS: readonly string[] = ['- Vacante -', '- Cuerpo/Especialidad -', '- Centro -'];

export function matchZoneLabel(line: string): ZoneLabel | null {
  const trimmed = line.trim();
  for (const label of ZONE_LABELS) {
    if (trimmed === `- ${label} -`) return label;
  }
  return null;
}

export function isBlockHeaderLabel(line: string): boolean {
  return BLOCK_HEADER_LABELS.includes(line.trim());
}
