import { read, utils } from 'xlsx';
import type { Vacante } from '../../../types/vacante';
import { REQUIRED_FIELDS, resolveColumn, type VacanteFieldKey } from './excelColumnMap';

export interface ExcelParseError {
  rowIndex: number;
  message: string;
}

export interface ParseExcelResult {
  vacantes: Vacante[];
  errors: ExcelParseError[];
}

function cellToString(value: unknown): string {
  if (value === undefined || value === null) return '';
  return String(value).trim();
}

function isAffirmative(value: string): boolean {
  const v = value.trim().toLowerCase();
  return v === 'si' || v === 'sí' || v === 'true' || v === '1' || v === 'x';
}

export function parseVacantesFromExcel(data: ArrayBuffer): ParseExcelResult {
  const workbook = read(data, { type: 'array' });
  const sheet = workbook.Sheets[workbook.SheetNames[0]];
  const rows = utils.sheet_to_json<unknown[]>(sheet, { header: 1, defval: '' });

  const vacantes: Vacante[] = [];
  const errors: ExcelParseError[] = [];

  if (rows.length === 0) {
    errors.push({ rowIndex: -1, message: 'El fichero Excel está vacío.' });
    return { vacantes, errors };
  }

  const headerRow = rows[0].map((h) => cellToString(h));
  const columnFields: (VacanteFieldKey | null)[] = headerRow.map((h) => resolveColumn(h));

  const missingRequired = REQUIRED_FIELDS.filter((f) => !columnFields.includes(f));
  if (missingRequired.length > 0) {
    errors.push({
      rowIndex: -1,
      message: `No se reconocen las columnas obligatorias: ${missingRequired.join(', ')}. Revisa docs/excel-column-mapping.md.`,
    });
    return { vacantes, errors };
  }

  for (let rowIndex = 1; rowIndex < rows.length; rowIndex++) {
    const row = rows[rowIndex];
    if (row.every((cell) => cellToString(cell) === '')) continue; // fila en blanco

    const values: Partial<Record<VacanteFieldKey, string>> = {};
    columnFields.forEach((field, colIndex) => {
      if (field) values[field] = cellToString(row[colIndex]);
    });

    const missingValue = REQUIRED_FIELDS.find((f) => !values[f]);
    if (missingValue) {
      errors.push({ rowIndex, message: `Falta el valor de "${missingValue}" en la fila ${rowIndex + 1}.` });
      continue;
    }

    const vacante: Vacante = {
      id: values.codigoVacante!,
      codigoVacante: values.codigoVacante!,
      codigoCentro: values.codigoCentro!,
      nombreCentro: values.nombreCentro!,
      municipio: values.municipio!,
      provincia: values.provincia!,
      cuerpoCodigo: values.cuerpoCodigo!,
      cuerpoNombre: values.cuerpoNombre!,
      especialidadCodigo: values.especialidadCodigo!,
      especialidadNombre: values.especialidadNombre!,
      causa: values.causa ?? '',
      jornada: values.jornada ?? '',
      duracion: values.duracion ?? '',
      obligacion: values.obligacion || undefined,
      itinerante: values.itinerante ? isAffirmative(values.itinerante) : undefined,
      horasLectivas: values.horasLectivas || undefined,
      fechaFinalEstimada: values.fechaFinalEstimada || undefined,
      perfilada: isAffirmative(values.perfilada ?? ''),
      perfilesTexto: values.perfilesTexto || undefined,
      informacionAdicional: values.informacionAdicional || undefined,
    };
    vacantes.push(vacante);
  }

  return { vacantes, errors };
}
