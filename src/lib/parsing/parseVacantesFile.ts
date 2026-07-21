import type { Vacante } from '../../types/vacante';

export interface ParseFileResult {
  vacantes: Vacante[];
  errors: string[];
}

/**
 * Carga los parsers de PDF/Excel de forma diferida (import dinámico): son librerías
 * pesadas (pdfjs-dist, xlsx) que solo hacen falta una vez el usuario sube un fichero,
 * no en el bundle inicial.
 */
export async function parseVacantesFile(file: File): Promise<ParseFileResult> {
  const name = file.name.toLowerCase();

  if (name.endsWith('.pdf')) {
    const [{ extractPdfLines }, { parseVacantesFromLines }] = await Promise.all([
      import('./pdf/extractPdfLines'),
      import('./pdf/parseVacantesFromLines'),
    ]);
    const lines = await extractPdfLines(file);
    const { vacantes, errors } = parseVacantesFromLines(lines);
    return { vacantes, errors: errors.map((e) => e.message) };
  }

  if (name.endsWith('.xlsx') || name.endsWith('.xls')) {
    const { parseVacantesFromExcel } = await import('./excel/parseVacantesFromExcel');
    const buffer = await file.arrayBuffer();
    const { vacantes, errors } = parseVacantesFromExcel(buffer);
    return { vacantes, errors: errors.map((e) => e.message) };
  }

  return { vacantes: [], errors: ['Formato de fichero no soportado. Sube un PDF o un Excel (.xlsx).'] };
}
