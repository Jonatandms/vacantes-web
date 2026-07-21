import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { readFile, writeFile } from 'node:fs/promises';

const SEC_LINE = /^SEC - \d{4} - \d+$/;
const STATIC_NOISE_LINES = [
  /^RELACIÓN DE VACANTES SINGULARES OFERTADAS A/,
  /^INTERINOS PARA EL ACTO DE ELECCIÓN SEMANAL DE$/,
  /^FECHA: \d{2}\/\d{2}\/\d{4}$/,
  /^\d{2}\/\d{2}\/\d{4} \d{2}:\d{2}:\d{2}$/,
  /^Página \d+ de \d+$/,
];

function isNoiseLine(line, prevLine) {
  if (SEC_LINE.test(line)) return true;
  if (STATIC_NOISE_LINES.some((re) => re.test(line))) return true;
  if (prevLine !== undefined && SEC_LINE.test(prevLine) && /^\d{2}\/\d{2}\/\d{4}$/.test(line)) return true;
  return false;
}

const path = process.argv[2];
const outPath = process.argv[3];
const data = new Uint8Array(await readFile(path));
const doc = await getDocument({ data, useSystemFonts: true }).promise;

const allLines = [];
for (let pageNum = 1; pageNum <= doc.numPages; pageNum++) {
  const page = await doc.getPage(pageNum);
  const content = await page.getTextContent();
  const pageLines = content.items.map((item) => ('str' in item ? item.str.trim() : '')).filter((s) => s.length > 0);
  for (let i = 0; i < pageLines.length; i++) {
    const line = pageLines[i];
    const prevLine = i > 0 ? pageLines[i - 1] : undefined;
    if (!isNoiseLine(line, prevLine)) allLines.push(line);
  }
}

const tsContent = `// Fixture generado automáticamente desde el PDF real de muestra
// ("Vacantes oferta singular 08-06-2026.pdf") aplicando la misma limpieza de ruido
// que extractPdfLines.ts. Ver scripts/generate-fixture.mjs.
export const documentoCompletoLines: string[] = ${JSON.stringify(allLines, null, 2)};
`;
await writeFile(outPath, tsContent, 'utf-8');
console.log(`Escritas ${allLines.length} líneas en ${outPath}`);
