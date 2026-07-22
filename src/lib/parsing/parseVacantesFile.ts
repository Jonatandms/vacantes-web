import type { Vacante } from '../../types/vacante';

export interface ParseFileResult {
  vacantes: Vacante[];
  errors: string[];
}

/**
 * Carga el parser de PDF de forma diferida (import dinámico): pdfjs-dist es una
 * librería pesada que solo hace falta una vez el usuario sube un fichero, no en
 * el bundle inicial.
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

  return { vacantes: [], errors: ['Formato de fichero no soportado. Sube el PDF de vacantes.'] };
}
