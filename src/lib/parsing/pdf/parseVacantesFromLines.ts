import type { Vacante } from '../../../types/vacante';
import { BACKWARD_LABELS, isBlockHeaderLabel, matchZoneLabel, type ZoneLabel } from './labels';

export interface ParseError {
  blockIndex: number;
  codigoVacante?: string;
  message: string;
}

export interface ParsePdfResult {
  vacantes: Vacante[];
  errors: ParseError[];
}

// Aunque el documento "singular" de muestra solo trae códigos de 5 dígitos, los
// documentos de oferta general/ordinaria incluyen códigos de 1 a 3 dígitos:
// exigir un mínimo de 4 hacía que esas vacantes no se reconocieran como inicio
// de bloque, y su contenido entero acababa "colgado" como texto huérfano dentro
// de la Causa de la vacante anterior (perdiéndose la vacante corta por completo).
const CODIGO_VACANTE_RE = /^\d{1,6}$/;
const CENTRO_LINE_RE = /^\((\d{7,8})\)\s+(.+)$/;
// Grupo del municipio "greedy": algunos municipios llevan su propio paréntesis
// (p. ej. "ALMUNIA DE DOÑA GODINA (LA) (ZARAGOZA)"), así que la provincia es
// siempre el ÚLTIMO paréntesis de la línea, no el primero.
const MUNICIPIO_LINE_RE = /^(.+)\s*\((.+?)\)\s*$/;
const CUERPO_LINE_RE = /^(\d{3,4})\s*-\s*(.+)$/;
// En Secundaria el código de especialidad es numérico (p. ej. "001 - FILOSOFIA"),
// pero en Primaria/Maestros es alfabético, de 2-3 letras + un dígito opcional
// (p. ej. "AL - AUDICIÓN Y LENGUAJE", "EF1 - EDUCACION FISICA: BILINGÜE FRANCÉS",
// "PRI - EDUCACIÓN PRIMARIA"). Sin esto, el documento de Primaria fallaba al
// 100% ("No se ha podido leer la especialidad del bloque" en todas las vacantes).
const ESPECIALIDAD_LINE_RE = /^(\d{3}|[A-Z]{2,3}\d?)\s*-\s*(.+)$/;
const PERCENT_ONLY_RE = /^\(\d+(?:[.,]\d+)?%\)$/;
// Las 3 únicas provincias de Aragón: usadas para distinguir la línea real de
// "Municipio (Provincia)" de un nombre de centro que también termina en un
// paréntesis (p. ej. "CDM ESCUELA... DEFENSA Y APOYO (ETESDA)"), que si no se
// confundiría con el límite del nombre del centro.
const PROVINCIAS_ARAGON = ['ZARAGOZA', 'HUESCA', 'TERUEL'];

function isMunicipioLine(line: string): boolean {
  const match = MUNICIPIO_LINE_RE.exec(line);
  return match !== null && PROVINCIAS_ARAGON.includes(match[2].trim().toUpperCase());
}

function findBlockStarts(lines: string[]): number[] {
  const starts: number[] = [];
  for (let i = 0; i < lines.length - 1; i++) {
    if (CODIGO_VACANTE_RE.test(lines[i]) && CENTRO_LINE_RE.test(lines[i + 1])) {
      starts.push(i);
    }
  }
  return starts;
}

/**
 * Parsea la "zona de campos" de un bloque (todo tras las 3 etiquetas de cabecera).
 * Ver labels.ts para la explicación del orden forward/backward de las etiquetas.
 */
function parseCampoZona(lines: string[]): Partial<Record<ZoneLabel, string>> {
  const result: Partial<Record<ZoneLabel, string>> = {};
  let orphanBuffer: string[] = [];
  let i = 0;

  while (i < lines.length) {
    const label = matchZoneLabel(lines[i]);
    if (label === null) {
      orphanBuffer.push(lines[i]);
      i++;
      continue;
    }

    if (BACKWARD_LABELS.includes(label)) {
      result[label] = orphanBuffer.join('\n');
      orphanBuffer = [];
      i++;
      continue;
    }

    // Etiqueta "forward": el valor va justo después, con consumo acotado por campo.
    i++;
    const consumed: string[] = [];
    if (i < lines.length && matchZoneLabel(lines[i]) === null) {
      consumed.push(lines[i]);
      i++;
    }
    if (label === 'Horas Lectivas' && i < lines.length && matchZoneLabel(lines[i]) === null && PERCENT_ONLY_RE.test(lines[i])) {
      consumed.push(lines[i]);
      i++;
    }
    result[label] = consumed.join(' ').trim();
  }

  return result;
}

function parseBlock(lines: string[], blockIndex: number): { vacante: Vacante | null; error: ParseError | null } {
  const codigoVacante = lines[0];
  const centroMatch = CENTRO_LINE_RE.exec(lines[1] ?? '');
  if (!centroMatch) {
    return { vacante: null, error: { blockIndex, codigoVacante, message: 'No se ha podido leer el centro del bloque.' } };
  }

  // El nombre del centro puede venir partido en varias líneas (nombres largos,
  // p. ej. "SEC-IES SECCIÓN DE INSTITUTO DE EDUCACIÓN" + "SECUNDARIA DE BENASQUE"):
  // se consume todo hasta encontrar la línea "Municipio (Provincia)".
  let idx = 2;
  const nombreCentroLines = [centroMatch[2].trim()];
  while (idx < lines.length && !isMunicipioLine(lines[idx])) {
    nombreCentroLines.push(lines[idx]);
    idx++;
  }
  const municipioMatch = MUNICIPIO_LINE_RE.exec(lines[idx] ?? '');
  if (!municipioMatch) {
    return { vacante: null, error: { blockIndex, codigoVacante, message: 'No se ha podido leer el municipio del bloque.' } };
  }
  idx++;

  const cuerpoMatch = CUERPO_LINE_RE.exec(lines[idx] ?? '');
  if (!cuerpoMatch) {
    return { vacante: null, error: { blockIndex, codigoVacante, message: 'No se ha podido leer el cuerpo del bloque.' } };
  }
  idx++;

  // El nombre del cuerpo también puede venir partido en dos líneas (p. ej.
  // "PROFESORES ESPECIALISTAS EN SECTORES" + "SINGULARES DE FP"): se consume
  // hasta la línea de especialidad ("### - Nombre") o la cabecera de bloque.
  const cuerpoNombreLines = [cuerpoMatch[2].trim()];
  while (idx < lines.length && !ESPECIALIDAD_LINE_RE.test(lines[idx]) && !isBlockHeaderLabel(lines[idx])) {
    cuerpoNombreLines.push(lines[idx]);
    idx++;
  }

  const especialidadLines: string[] = [];
  while (idx < lines.length && !isBlockHeaderLabel(lines[idx])) {
    especialidadLines.push(lines[idx]);
    idx++;
  }
  const especialidadMatch = ESPECIALIDAD_LINE_RE.exec(especialidadLines[0] ?? '');
  if (!especialidadMatch) {
    return {
      vacante: null,
      error: { blockIndex, codigoVacante, message: 'No se ha podido leer la especialidad del bloque.' },
    };
  }
  const especialidadNombre = [especialidadMatch[2], ...especialidadLines.slice(1)].join(' ').trim();

  while (idx < lines.length && isBlockHeaderLabel(lines[idx])) idx++;

  const zona = parseCampoZona(lines.slice(idx));

  const perfilesTexto = [zona.Perfiles, zona['Requisitos Vacante Perfilada']]
    .filter((s): s is string => Boolean(s && s.trim().length > 0))
    .join('\n');

  const vacante: Vacante = {
    id: codigoVacante,
    codigoVacante,
    codigoCentro: centroMatch[1],
    nombreCentro: nombreCentroLines.join(' ').trim(),
    municipio: municipioMatch[1].trim(),
    provincia: municipioMatch[2].trim(),
    cuerpoCodigo: cuerpoMatch[1],
    cuerpoNombre: cuerpoNombreLines.join(' ').trim(),
    especialidadCodigo: especialidadMatch[1],
    especialidadNombre,
    causa: zona.Causa ?? '',
    jornada: zona.Jornada ?? '',
    duracion: zona['Duración'] ?? '',
    obligacion: zona['Obligación'] || undefined,
    itinerante: zona.Itinerante ? zona.Itinerante.trim().toLowerCase() === 'si' : undefined,
    horasLectivas: zona['Horas Lectivas'] || undefined,
    fechaFinalEstimada: zona['Fecha Final Estimada'] || undefined,
    perfilada: (zona.Perfilada ?? '').trim().toLowerCase() === 'si',
    perfilesTexto: perfilesTexto || undefined,
    informacionAdicional: zona['Información Adicional'] || undefined,
  };

  return { vacante, error: null };
}

export function parseVacantesFromLines(lines: string[]): ParsePdfResult {
  const starts = findBlockStarts(lines);
  const vacantes: Vacante[] = [];
  const errors: ParseError[] = [];

  starts.forEach((start, i) => {
    const end = i + 1 < starts.length ? starts[i + 1] : lines.length;
    const { vacante, error } = parseBlock(lines.slice(start, end), i);
    if (vacante) vacantes.push(vacante);
    if (error) errors.push(error);
  });

  if (starts.length === 0) {
    errors.push({ blockIndex: -1, message: 'No se ha reconocido ninguna vacante en el documento.' });
  }

  return { vacantes, errors };
}
