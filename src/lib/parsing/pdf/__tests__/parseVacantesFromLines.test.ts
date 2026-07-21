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

describe('parseVacantesFromLines — casos reales del documento de oferta general (no singular)', () => {
  it('municipio con artículo entre paréntesis: la provincia es el ÚLTIMO paréntesis, no el primero', () => {
    const lines = [
      '3111',
      '(50010533) IES CABAÑAS',
      'ALMUNIA DE DOÑA GODINA (LA) (ZARAGOZA)',
      '0590 - PROFESORES DE ENSEÑANZA SECUNDARIA',
      '001 - FILOSOFIA',
      '- Vacante -',
      '- Centro -',
      '- Cuerpo/Especialidad -',
      'De Cupo Sin titular',
      '- Jornada -',
      'Completa',
      '- Duración -',
      'Curso Completo',
      '- Causa -',
    ];
    const { vacantes, errors } = parseVacantesFromLines(lines);
    expect(errors).toEqual([]);
    expect(vacantes[0].municipio).toBe('ALMUNIA DE DOÑA GODINA (LA)');
    expect(vacantes[0].provincia).toBe('ZARAGOZA');
  });

  it('nombre de centro partido en dos líneas (nombre largo antes de la línea de municipio)', () => {
    const lines = [
      '6374',
      '(22011273) SEC-IES SECCIÓN DE INSTITUTO DE EDUCACIÓN',
      'SECUNDARIA DE BENASQUE',
      'BENASQUE (HUESCA)',
      '0590 - PROFESORES DE ENSEÑANZA SECUNDARIA',
      '004 - LENGUA CASTELLANA Y LITERATURA',
      '- Vacante -',
      '- Centro -',
      '- Cuerpo/Especialidad -',
      'De Cupo Sin titular',
      '- Jornada -',
      'Completa',
      '- Duración -',
      'Curso Completo',
      '- Causa -',
    ];
    const { vacantes, errors } = parseVacantesFromLines(lines);
    expect(errors).toEqual([]);
    expect(vacantes[0].nombreCentro).toBe('SEC-IES SECCIÓN DE INSTITUTO DE EDUCACIÓN SECUNDARIA DE BENASQUE');
    expect(vacantes[0].municipio).toBe('BENASQUE');
    expect(vacantes[0].provincia).toBe('HUESCA');
  });

  it('nombre de cuerpo partido en dos líneas (0598 - Profesores Especialistas en Sectores Singulares de FP)', () => {
    const lines = [
      '4760',
      '(50000874) IES JUAN DE LANUZA',
      'BORJA (ZARAGOZA)',
      '0598 - PROFESORES ESPECIALISTAS EN SECTORES',
      'SINGULARES DE FP',
      '001 - COCINA Y PASTELERÍA',
      '- Vacante -',
      '- Centro -',
      '- Cuerpo/Especialidad -',
      'De Plantilla Definitiva Sin Titular',
      '- Jornada -',
      'Completa',
      '- Duración -',
      'Curso Completo',
      '- Causa -',
    ];
    const { vacantes, errors } = parseVacantesFromLines(lines);
    expect(errors).toEqual([]);
    expect(vacantes[0].cuerpoCodigo).toBe('0598');
    expect(vacantes[0].cuerpoNombre).toBe('PROFESORES ESPECIALISTAS EN SECTORES SINGULARES DE FP');
    expect(vacantes[0].especialidadCodigo).toBe('001');
    expect(vacantes[0].especialidadNombre).toBe('COCINA Y PASTELERÍA');
  });
});

describe('parseVacantesFromLines — casos reales del documento de oferta general/ordinaria ("vacantes grande.pdf")', () => {
  it('código de vacante corto (1-3 dígitos): antes se perdía y contaminaba la Causa de la vacante anterior', () => {
    const lines = [
      '17',
      '(44004653) IES PABLO SERRANO',
      'ANDORRA (TERUEL)',
      '0590 - PROFESORES DE ENSEÑANZA SECUNDARIA',
      '001 - FILOSOFIA',
      '- Vacante -',
      '- Centro -',
      '- Cuerpo/Especialidad -',
      'De Plantilla Definitiva Sin Titular',
      '- Jornada -',
      'Completa',
      '- Duración -',
      'Curso Completo',
      '- Obligación -',
      'Obligatoria',
      '- Causa -',
    ];
    const { vacantes, errors } = parseVacantesFromLines(lines);
    expect(errors).toEqual([]);
    expect(vacantes).toHaveLength(1);
    expect(vacantes[0].codigoVacante).toBe('17');
    expect(vacantes[0].obligacion).toBe('Obligatoria');
  });

  it('campo Obligación (Obligatoria/Voluntaria), ausente en el documento "singular"', () => {
    const lines = [
      '6629',
      '(50020401) CDM ESCUELA DE TÉCNICAS DE SEGURIDAD,',
      'DEFENSA Y APOYO (ETESDA)',
      'ZARAGOZA (ZARAGOZA)',
      '0590 - PROFESORES DE ENSEÑANZA SECUNDARIA',
      '105 - FORMACION Y ORIENTACION LABORAL',
      '- Vacante -',
      '- Centro -',
      '- Cuerpo/Especialidad -',
      'De Cupo Sin titular',
      '- Jornada -',
      'Completa',
      '- Duración -',
      'Curso Completo',
      '- Obligación -',
      'Voluntaria',
    ];
    const { vacantes, errors } = parseVacantesFromLines(lines);
    expect(errors).toEqual([]);
    expect(vacantes[0].obligacion).toBe('Voluntaria');
    // El nombre del centro termina en un paréntesis que NO es una provincia
    // ("ETESDA"): no debe confundirse con el límite del nombre de centro.
    expect(vacantes[0].nombreCentro).toBe('CDM ESCUELA DE TÉCNICAS DE SEGURIDAD, DEFENSA Y APOYO (ETESDA)');
    expect(vacantes[0].municipio).toBe('ZARAGOZA');
    expect(vacantes[0].provincia).toBe('ZARAGOZA');
  });

  it('vacante sin campo Obligación (documento "singular"): queda undefined, no vacío', () => {
    const { vacantes } = parseVacantesFromLines(documentoCompletoLines);
    expect(byId(vacantes, '13617').obligacion).toBeUndefined();
  });
});

describe('parseVacantesFromLines — casos reales de la oferta a Maestros de Primaria ("VACANTES-OFERTADAS PRIMARIA.pdf")', () => {
  it('código de especialidad alfabético (AL, EF1, PRI…), no numérico como en Secundaria', () => {
    const lines = [
      '481',
      '(22000071) CEIP ASUNCIÓN PAÑART MONTANER',
      'AINSA (HUESCA)',
      '0597 - MAESTROS',
      'AL - AUDICIÓN Y LENGUAJE',
      '- Vacante -',
      '- Centro -',
      '- Cuerpo/Especialidad -',
      'Comisión Servicio docente (reserva titular)',
      '- Jornada -',
      'Completa',
      '- Duración -',
      'Curso Completo',
      '- Causa -',
      'Si',
      '- Itinerante -',
    ];
    const { vacantes, errors } = parseVacantesFromLines(lines);
    expect(errors).toEqual([]);
    expect(vacantes[0].especialidadCodigo).toBe('AL');
    expect(vacantes[0].especialidadNombre).toBe('AUDICIÓN Y LENGUAJE');
    expect(vacantes[0].causa).toBe('Comisión Servicio docente (reserva titular)');
  });

  it('especialidad con letras y un dígito (EF1 - Educacion Fisica: Bilingüe Francés)', () => {
    const lines = [
      '5094',
      '(50006074) CEIP MARCOS FRECHÍN',
      'ZARAGOZA (ZARAGOZA)',
      '0597 - MAESTROS',
      'EF1 - EDUCACION FISICA: BILINGÜE FRANCÉS',
      '- Vacante -',
      '- Centro -',
      '- Cuerpo/Especialidad -',
      'De Cupo Sin titular',
      '- Jornada -',
      'Completa',
      '- Duración -',
      'Curso Completo',
      '- Causa -',
      '- Perfilada -',
      'Si',
    ];
    const { vacantes, errors } = parseVacantesFromLines(lines);
    expect(errors).toEqual([]);
    expect(vacantes[0].especialidadCodigo).toBe('EF1');
    expect(vacantes[0].especialidadNombre).toBe('EDUCACION FISICA: BILINGÜE FRANCÉS');
  });

  it('campo Itinerante ("Si" cuando el puesto implica desplazarse entre centros)', () => {
    const lines = [
      '481',
      '(22000071) CEIP ASUNCIÓN PAÑART MONTANER',
      'AINSA (HUESCA)',
      '0597 - MAESTROS',
      'AL - AUDICIÓN Y LENGUAJE',
      '- Vacante -',
      '- Centro -',
      '- Cuerpo/Especialidad -',
      'Comisión Servicio docente (reserva titular)',
      '- Jornada -',
      'Completa',
      '- Duración -',
      'Curso Completo',
      '- Causa -',
      'Si',
      '- Itinerante -',
    ];
    const { vacantes } = parseVacantesFromLines(lines);
    expect(vacantes[0].itinerante).toBe(true);
  });

  it('sin campo Itinerante: queda undefined, no false — no confundir "no itinerante" con "no consta"', () => {
    const { vacantes } = parseVacantesFromLines(documentoCompletoLines);
    expect(byId(vacantes, '13617').itinerante).toBeUndefined();
  });

  it('Perfiles es el nombre del perfil y va justo DESPUÉS de su etiqueta (forward, no backward): antes se perdía entero cuando no había un "Requisitos Vacante Perfilada" propio', () => {
    const lines = [
      '1127',
      '(44010100) CEIP JUAN SOBRARIAS',
      'ALCAÑIZ (TERUEL)',
      '0597 - MAESTROS',
      'AL - AUDICIÓN Y LENGUAJE',
      '- Vacante -',
      '- Centro -',
      '- Cuerpo/Especialidad -',
      'Comisión Servicio docente (reserva titular)',
      '- Jornada -',
      'Completa',
      '- Duración -',
      'Curso Completo',
      '- Causa -',
      '- Perfilada -',
      'Si',
      '- Perfiles -',
      'Audición y lenguaje en aula TEA',
    ];
    const { vacantes, errors } = parseVacantesFromLines(lines);
    expect(errors).toEqual([]);
    expect(vacantes[0].perfilada).toBe(true);
    expect(vacantes[0].perfilesTexto).toBe('Audición y lenguaje en aula TEA');
  });

  it('Perfiles + Requisitos Vacante Perfilada propios, ambos presentes', () => {
    const lines = [
      '677',
      '(22005731) CRA ALTO GÁLLEGO',
      'BIESCAS (HUESCA)',
      '0597 - MAESTROS',
      'AL - AUDICIÓN Y LENGUAJE',
      '- Vacante -',
      '- Centro -',
      '- Cuerpo/Especialidad -',
      'Comisión Servicio docente (reserva titular)',
      '- Jornada -',
      'Completa',
      '- Duración -',
      'Curso Completo',
      '- Causa -',
      'Si',
      '- Itinerante -',
      '- Perfilada -',
      'Si',
      '- Perfiles -',
      'Pedagogía terapeútica',
      'Se requiere habilitación o titulación habilitante en Pedagogía Terapeútica.',
      '- Requisitos Vacante Perfilada -',
    ];
    const { vacantes, errors } = parseVacantesFromLines(lines);
    expect(errors).toEqual([]);
    expect(vacantes[0].itinerante).toBe(true);
    expect(vacantes[0].perfilesTexto).toBe(
      'Pedagogía terapeútica\nSe requiere habilitación o titulación habilitante en Pedagogía Terapeútica.',
    );
  });
});
