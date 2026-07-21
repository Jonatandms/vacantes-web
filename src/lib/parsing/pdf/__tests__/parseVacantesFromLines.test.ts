import { describe, expect, it } from 'vitest';
import { parseVacantesFromLines } from '../parseVacantesFromLines';
import { documentoCompletoLines } from './fixtures/documento-completo';
import type { Vacante } from '../../../../types/vacante';

function byId(vacantes: Vacante[], id: string): Vacante {
  const v = vacantes.find((x) => x.codigoVacante === id);
  if (!v) throw new Error(`Vacante ${id} no encontrada`);
  return v;
}

describe('parseVacantesFromLines — documento real (16 vacantes, 4 páginas)', () => {
  const { vacantes, errors } = parseVacantesFromLines(documentoCompletoLines);

  it('no produce errores de parseo', () => {
    expect(errors).toEqual([]);
  });

  it('extrae las 16 vacantes reales', () => {
    expect(vacantes).toHaveLength(16);
    expect(vacantes.map((v) => v.codigoVacante)).toEqual([
      '13617', '13615', '13623', '13626', '13619',
      '13616', '13634', '13638', '13624', '13618', '13614',
      '13458', '13591', '13588', '13573',
      '13566',
    ]);
  });

  it('caso simple con Horas Lectivas partida en dos líneas e Información Adicional (13617)', () => {
    const v = byId(vacantes, '13617');
    expect(v.codigoCentro).toBe('50008514');
    expect(v.nombreCentro).toBe('EARTE DE ZARAGOZA');
    expect(v.municipio).toBe('ZARAGOZA');
    expect(v.provincia).toBe('ZARAGOZA');
    expect(v.cuerpoCodigo).toBe('0590');
    expect(v.cuerpoNombre).toBe('PROFESORES DE ENSEÑANZA SECUNDARIA');
    expect(v.especialidadCodigo).toBe('004');
    expect(v.especialidadNombre).toBe('LENGUA CASTELLANA Y LITERATURA');
    expect(v.causa).toBe('Enfermedad');
    expect(v.jornada).toBe('Parcial');
    expect(v.duracion).toBe('Sustitución');
    expect(v.horasLectivas).toBe('10:00 horas (55.56%)');
    expect(v.fechaFinalEstimada).toBeUndefined();
    expect(v.perfilada).toBe(false);
    expect(v.perfilesTexto).toBeUndefined();
    expect(v.informacionAdicional).toBe('HORARIO DIURNO');
  });

  it('Horas Lectivas en una sola línea, Fecha Final Estimada e Información Adicional multilínea (13615)', () => {
    const v = byId(vacantes, '13615');
    expect(v.causa).toBe('Paternidad');
    expect(v.horasLectivas).toBe('8:00 horas (44.44%)');
    expect(v.fechaFinalEstimada).toBe('30/06/2026');
    expect(v.informacionAdicional).toBe('TUTORIA.\nDIURNO Y NOCTURNO');
  });

  it('bloque sin ningún campo opcional, termina justo tras Causa (13623)', () => {
    const v = byId(vacantes, '13623');
    expect(v.jornada).toBe('Completa');
    expect(v.causa).toBe('Enfermedad');
    expect(v.horasLectivas).toBeUndefined();
    expect(v.fechaFinalEstimada).toBeUndefined();
    expect(v.perfilada).toBe(false);
    expect(v.informacionAdicional).toBeUndefined();
  });

  it('bloque con Horas Lectivas pero sin etiqueta de Información Adicional en absoluto (13626)', () => {
    const v = byId(vacantes, '13626');
    expect(v.horasLectivas).toBe('14:00 horas (77.78%)');
    expect(v.informacionAdicional).toBeUndefined();
  });

  it('vacante perfilada: Perfiles vacío, Requisitos e Información Adicional propios (13619)', () => {
    const v = byId(vacantes, '13619');
    expect(v.perfilada).toBe(true);
    expect(v.perfilesTexto).toBe('REQUISITO: C1 INGLES O TITULACION EQUIVALENTE');
    expect(v.informacionAdicional).toBe('IMPARTE GRUPOS BRITISH COUNCIL');
  });

  it('vacante perfilada con Información Adicional multilínea propia (13638)', () => {
    const v = byId(vacantes, '13638');
    expect(v.perfilada).toBe(true);
    expect(v.perfilesTexto).toBe('REQUISITO: C1 INGLES O TITULACION EQUIVALENTE');
    expect(v.informacionAdicional).toBe('TUTORIA.\n1 HORA ATENCION EDUCATIVA');
  });

  it('especialidad envuelta en dos líneas (13588)', () => {
    const v = byId(vacantes, '13588');
    expect(v.especialidadCodigo).toBe('111');
    expect(v.especialidadNombre).toBe('ORGANIZACION Y PROCESOS DE MANTENIMIENTO DE VEHICULOS');
    expect(v.fechaFinalEstimada).toBe('28/06/2026');
  });

  it('causa con paréntesis y duración "Curso Completo", bloque mínimo (13614)', () => {
    const v = byId(vacantes, '13614');
    expect(v.causa).toBe('Comisión Servicio docente (reserva titular)');
    expect(v.duracion).toBe('Curso Completo');
    expect(v.horasLectivas).toBeUndefined();
    expect(v.informacionAdicional).toBeUndefined();
  });

  it('Información Adicional de dos líneas sin Horas Lectivas partidas (13573)', () => {
    const v = byId(vacantes, '13573');
    expect(v.informacionAdicional).toBe('COFOTAP.\nIMPARTE EXCLUSIVAMENTE CICLO FORMATIVO EN GRADO BASICO');
  });

  it('cuerpo distinto a 0590 y última vacante del documento, sin Información Adicional (13566)', () => {
    const v = byId(vacantes, '13566');
    expect(v.cuerpoCodigo).toBe('0594');
    expect(v.cuerpoNombre).toBe('PROFESORES DE MÚSICA Y ARTES ESCÉNICAS');
    expect(v.especialidadCodigo).toBe('460');
    expect(v.especialidadNombre).toBe('LENGUAJE MUSICAL');
    expect(v.horasLectivas).toBe('10:00 horas (55.56%)');
    expect(v.informacionAdicional).toBeUndefined();
  });
});

describe('parseVacantesFromLines — casos de error', () => {
  it('reporta un error si no se reconoce ninguna vacante', () => {
    const { vacantes, errors } = parseVacantesFromLines(['texto', 'sin', 'formato', 'reconocible']);
    expect(vacantes).toEqual([]);
    expect(errors).toHaveLength(1);
  });
});
