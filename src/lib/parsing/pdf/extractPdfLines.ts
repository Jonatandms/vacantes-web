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
const SEC_LINE = /^SEC - \d{4} - \d+$/;
const STATIC_NOISE_LINES = [
  /^RELACIÓN DE VACANTES SINGULARES OFERTADAS A/,
  /^INTERINOS PARA EL ACTO DE ELECCIÓN SEMANAL DE$/,
  /^FECHA: \d{2}\/\d{2}\/\d{4}$/,
  /^\d{2}\/\d{2}\/\d{4} \d{2}:\d{2}:\d{2}$/,
  /^Página \d+ de \d+$/,
];

function isNoiseLine(line: string, prevLine: string | undefined): boolean {
  if (SEC_LINE.test(line)) return true;
  if (STATIC_NOISE_LINES.some((re) => re.test(line))) return true;
  // Badge de fecha de cabecera: línea "DD/MM/AAAA" aislada justo tras la línea "SEC - ...".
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
