import { renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { useVacantesStore } from '../../store/useVacantesStore';
import { useVerification } from '../useVerification';
import type { Vacante } from '../../types/vacante';

function makeVacante(id: string): Vacante {
  return {
    id,
    codigoVacante: id,
    codigoCentro: `c-${id}`,
    nombreCentro: `Centro ${id}`,
    municipio: 'ZARAGOZA',
    provincia: 'ZARAGOZA',
    cuerpoCodigo: '0590',
    cuerpoNombre: 'PROFESORES DE ENSEÑANZA SECUNDARIA',
    especialidadCodigo: '004',
    especialidadNombre: 'LENGUA CASTELLANA Y LITERATURA',
    causa: 'Enfermedad',
    jornada: 'Completa',
    duracion: 'Sustitución',
    perfilada: false,
  };
}

beforeEach(() => {
  localStorage.clear();
  useVacantesStore.getState().reset();
});

describe('useVerification', () => {
  it('reporta las vacantes que faltan por clasificar', () => {
    useVacantesStore.getState().loadVacantes([makeVacante('1'), makeVacante('2'), makeVacante('3')], 'x.pdf');
    useVacantesStore.getState().selectVacante('1');

    const { result } = renderHook(() => useVerification());

    expect(result.current.completo).toBe(false);
    expect(result.current.faltantes.map((v) => v.id)).toEqual(['2', '3']);
    expect(result.current.total).toBe(3);
    expect(result.current.seleccionadas).toBe(1);
  });

  it('marca como completo cuando todas están clasificadas', () => {
    useVacantesStore.getState().loadVacantes([makeVacante('1'), makeVacante('2')], 'x.pdf');
    useVacantesStore.getState().selectVacante('2');
    useVacantesStore.getState().selectVacante('1');

    const { result } = renderHook(() => useVerification());

    expect(result.current.completo).toBe(true);
    expect(result.current.faltantes).toEqual([]);
  });
});
