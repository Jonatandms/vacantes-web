import { GlobalWorkerOptions, getDocument } from 'pdfjs-dist';
// eslint-disable-next-line import/no-unresolved
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

/**
 * Líneas de cabecera/pie repetidas en cada página del documento
 * "Relación de vacantes singulares" del Gobierno de Aragón.
 *
 * No se filtra por un patrón genérico de fecha (`\d{2}\/\d{2}\/\d{4}`) porque ese mismo
 * formato lo usan valores legítimos dentro de un bloque (Fecha Final Estimada). El badge de
 * fecha de cabecera (junto a "SEC - ...") solo se filtra cuando aparece justo después de la
 * línea "SEC - AAAA - N".
 */
// "SEC - AAAA - N" para Secundaria, "PRI - AAAA - N" para Primaria/Maestros —
// el prefijo identifica el cuerpo del documento, no siempre es "SEC".
const SEC_LINE = /^[A-Z]{2,4} - \d{4} - \d+$/;
const STATIC_NOISE_LINES = [
  // "Relación de vacantes singulares" (acto de elección semanal)
  /^RELACIÓN DE VACANTES SINGULARES OFERTADAS A/,
  /^INTERINOS PARA EL ACTO DE ELECCIÓN SEMANAL DE$/,
  // "Relación de vacantes ofertadas a funcionarios..." (oferta general/ordinaria, Secundaria)
  /^RELACIÓN DE VACANTES OFERTADAS A FUNCIONARIOS$/,
  /^DE CARRERA Y EN PRACTICAS DE ENSEÑANZA$/,
  /^SECUNDARIA, PROFESORES ESPECIALISTAS EN$/,
  /^SECTORES SINGULARES DE FORMACIÓN PROFESIONAL$/,
  /^Y REGIMEN ESPECIAL PARA EL ACTO DE ELECCIÓN DE$/,
  /^FUNCIONARIOS DE FECHA: \d{2}\/\d{2}\/\d{4}$/,
  // "Relación de vacantes ordinarias..." (acto de elección inicio de curso)
  /^RELACIÓN DE VACANTES ORDINARIAS OFERTADAS A$/,
  /^INTERINOS PARA EL ACTO DE ELECCIÓN INICIO DE$/,
  /^CURSO DE FECHA: \d{2}\/\d{2}\/\d{4}$/,
  // "Relación de vacantes ofertadas a funcionarios del cuerpo de Maestros" (Primaria)
  /^DE CARRERA DEL CUERPO DE MAESTROS PARA EL$/,
  /^ACTO DE ELECCIÓN DE FECHA: \d{2}\/\d{2}\/\d{4}$/,
  // Comunes a todos los formatos
  /^FECHA: \d{2}\/\d{2}\/\d{4}$/,
  /^\d{2}\/\d{2}\/\d{4} \d{2}:\d{2}:\d{2}$/,
  /^Página \d+ de \d+$/,
];

function isNoiseLine(line: string, prevLine: string | undefined): boolean {
  if (SEC_LINE.test(line)) return true;
  if (STATIC_NOISE_LINES.some((re) => re.test(line))) return true;
  // Badge de fecha de cabecera: línea "DD/MM/AAAA" aislada justo tras la línea "SEC/PRI - AAAA - N".
  if (prevLine !== undefined && SEC_LINE.test(prevLine) && /^\d{2}\/\d{2}\/\d{4}$/.test(line)) return true;
  return false;
}

/**
 * Extrae las líneas de texto de un PDF de vacantes en su orden natural de extracción
 * (el orden que da `page.getTextContent()`), que NO es el orden visual de lectura pero sí
 * es el orden lógico correcto para este documento (verificado contra el PDF real: el valor
 * de "Causa" y de "Información Adicional" aparece antes que su propia etiqueta).
 */
export async function extractPdfLines(file: File | ArrayBuffer): Promise<string[]> {
  const data = file instanceof File ? await file.arrayBuffer() : file;
  const doc = await getDocument({ data: new Uint8Array(data) }).promise;

  const allLines: string[] = [];
  for (let pageNum = 1; pageNum <= doc.numPages; pageNum++) {
    const page = await doc.getPage(pageNum);
    const content = await page.getTextContent();
    const pageLines = content.items
      .map((item) => ('str' in item ? item.str.trim() : ''))
      .filter((str) => str.length > 0);

    for (let i = 0; i < pageLines.length; i++) {
      const line = pageLines[i];
      const prevLine = i > 0 ? pageLines[i - 1] : undefined;
      if (!isNoiseLine(line, prevLine)) allLines.push(line);
    }
  }
  return allLines;
}
