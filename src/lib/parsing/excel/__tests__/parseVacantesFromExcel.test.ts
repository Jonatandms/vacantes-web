import { describe, expect, it } from 'vitest';
import { utils, write } from 'xlsx';
import { parseVacantesFromExcel } from '../parseVacantesFromExcel';

const HEADERS = [
  'Código Vacante',
  'Código Centro',
  'Centro',
  'Municipio',
  'Provincia',
  'Cód. Cuerpo',
  'Cuerpo',
  'Cód. Especialidad',
  'Especialidad',
  'Causa',
  'Jornada',
  'Duración',
  'Horas Lectivas',
  'Fecha Final Estimada',
  'Perfilada',
  'Perfiles / Requisitos',
  'Información Adicional',
];

function buildWorkbookBuffer(rows: unknown[][]): ArrayBuffer {
  const sheet = utils.aoa_to_sheet([HEADERS, ...rows]);
  const workbook = utils.book_new();
  utils.book_append_sheet(workbook, sheet, 'Vacantes');
  return write(workbook, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer;
}

describe('parseVacantesFromExcel', () => {
  it('parsea filas válidas con todas las columnas equivalentes al PDF', () => {
    const buffer = buildWorkbookBuffer([
      [
        '13617', '50008514', 'EARTE DE ZARAGOZA', 'ZARAGOZA', 'ZARAGOZA',
        '0590', 'PROFESORES DE ENSEÑANZA SECUNDARIA', '004', 'LENGUA CASTELLANA Y LITERATURA',
        'Enfermedad', 'Parcial', 'Sustitución', '10:00 horas (55.56%)', '', '', '', 'HORARIO DIURNO',
      ],
      [
        '13619', '50018416', 'IES CLARA CAMPOAMOR RODRÍGUEZ', 'ZARAGOZA', 'ZARAGOZA',
        '0590', 'PROFESORES DE ENSEÑANZA SECUNDARIA', '008', 'BIOLOGIA Y GEOLOGIA',
        'Enfermedad', 'Completa', 'Sustitución', '', '', 'Si', 'REQUISITO: C1 INGLES', 'IMPARTE GRUPOS BRITISH COUNCIL',
      ],
    ]);

    const { vacantes, errors } = parseVacantesFromExcel(buffer);

    expect(errors).toEqual([]);
    expect(vacantes).toHaveLength(2);
    expect(vacantes[0]).toMatchObject({
      codigoVacante: '13617',
      nombreCentro: 'EARTE DE ZARAGOZA',
      municipio: 'ZARAGOZA',
      provincia: 'ZARAGOZA',
      causa: 'Enfermedad',
      jornada: 'Parcial',
      perfilada: false,
      informacionAdicional: 'HORARIO DIURNO',
    });
    expect(vacantes[1].perfilada).toBe(true);
    expect(vacantes[1].perfilesTexto).toBe('REQUISITO: C1 INGLES');
  });

  it('ignora filas en blanco', () => {
    const buffer = buildWorkbookBuffer([
      ['13617', '50008514', 'EARTE DE ZARAGOZA', 'ZARAGOZA', 'ZARAGOZA', '0590', 'PROFESORES...', '004', 'LENGUA...', 'Enfermedad', 'Parcial', 'Sustitución', '', '', '', '', ''],
      ['', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', ''],
    ]);
    const { vacantes, errors } = parseVacantesFromExcel(buffer);
    expect(vacantes).toHaveLength(1);
    expect(errors).toEqual([]);
  });

  it('reporta error de fila cuando falta un campo obligatorio', () => {
    const buffer = buildWorkbookBuffer([
      ['13617', '', 'EARTE DE ZARAGOZA', 'ZARAGOZA', 'ZARAGOZA', '0590', 'PROFESORES...', '004', 'LENGUA...', 'Enfermedad', 'Parcial', 'Sustitución', '', '', '', '', ''],
    ]);
    const { vacantes, errors } = parseVacantesFromExcel(buffer);
    expect(vacantes).toEqual([]);
    expect(errors).toHaveLength(1);
  });

  it('reporta error de fichero cuando faltan columnas obligatorias', () => {
    const sheet = utils.aoa_to_sheet([['Centro', 'Municipio'], ['IES X', 'ZARAGOZA']]);
    const workbook = utils.book_new();
    utils.book_append_sheet(workbook, sheet, 'Vacantes');
    const buffer = write(workbook, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer;

    const { vacantes, errors } = parseVacantesFromExcel(buffer);
    expect(vacantes).toEqual([]);
    expect(errors).toHaveLength(1);
    expect(errors[0].message).toContain('columnas obligatorias');
  });
});
