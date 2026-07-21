// eslint-disable-next-line no-misleading-character-class
const COMBINING_DIACRITICS_RE = new RegExp('[\\u0300-\\u036f]', 'g');

/** Quita acentos, pasa a minúsculas y colapsa espacios, para comparar texto de forma tolerante. */
export function normalizeText(input: string): string {
  return input
    .normalize('NFD')
    .replace(COMBINING_DIACRITICS_RE, '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');
}
