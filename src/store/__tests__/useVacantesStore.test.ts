import { beforeEach, describe, expect, it } from 'vitest';
import { useVacantesStore } from '../useVacantesStore';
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

describe('useVacantesStore — carga y selección', () => {
  it('loadVacantes reinicia la selección y añade distancia null', () => {
    const vacantes = [makeVacante('1'), makeVacante('2')];
    useVacantesStore.getState().loadVacantes(vacantes, 'test.pdf');

    const state = useVacantesStore.getState();
    expect(state.vacantes).toHaveLength(2);
    expect(state.vacantes.every((v) => v.distancia === null)).toBe(true);
    expect(state.selectedOrder).toEqual([]);
    expect(state.sourceFileName).toBe('test.pdf');
  });

  it('selectVacante añade al final sin duplicar; deselectVacante la quita', () => {
    useVacantesStore.getState().loadVacantes([makeVacante('1'), makeVacante('2')], 'x.pdf');
    const { selectVacante, deselectVacante } = useVacantesStore.getState();

    selectVacante('1');
    selectVacante('2');
    selectVacante('1'); // no debe duplicar
    expect(useVacantesStore.getState().selectedOrder).toEqual(['1', '2']);

    deselectVacante('1');
    expect(useVacantesStore.getState().selectedOrder).toEqual(['2']);
  });
});

describe('useVacantesStore — reordenación', () => {
  function loadFortyVacantes() {
    const vacantes = Array.from({ length: 40 }, (_, i) => makeVacante(String(i + 1)));
    useVacantesStore.getState().loadVacantes(vacantes, 'x.pdf');
    vacantes.forEach((v) => useVacantesStore.getState().selectVacante(v.id));
  }

  it('reorderByManualPosition mueve la vacante en la posición 40 a la posición 38, desplazando (no intercambiando) el resto', () => {
    loadFortyVacantes();
    // La vacante '40' está en la posición 40 (índice 39).
    useVacantesStore.getState().reorderByManualPosition('40', 38);

    const order = useVacantesStore.getState().selectedOrder;
    expect(order.indexOf('40')).toBe(37); // posición 38 (1-based) -> índice 37
    // Las que antes ocupaban las posiciones 38 y 39 (índices 37 y 38: '38' y '39') se desplazan una posición hacia abajo.
    expect(order[37]).toBe('40');
    expect(order[38]).toBe('38');
    expect(order[39]).toBe('39');
    expect(order).toHaveLength(40);
  });

  it('reorderSelected (drag&drop) mueve por índice de forma consistente con moveItem', () => {
    loadFortyVacantes();
    useVacantesStore.getState().reorderSelected(2, 0); // mueve la 3ª vacante (id '3') al principio
    const order = useVacantesStore.getState().selectedOrder;
    expect(order[0]).toBe('3');
    expect(order[1]).toBe('1');
    expect(order[2]).toBe('2');
  });
});
