import { beforeEach, describe, expect, it } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { VacantesTable } from '../VacantesTable';
import { useVacantesStore } from '../../../store/useVacantesStore';
import type { Vacante } from '../../../types/vacante';

function makeVacante(n: number): Vacante {
  const id = String(n).padStart(4, '0');
  return {
    id,
    codigoVacante: id,
    codigoCentro: `c-${id}`,
    nombreCentro: `IES Número ${n}`,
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

describe('VacantesTable — paginación con muchas vacantes', () => {
  it('solo muestra una página a la vez y permite navegar entre páginas', () => {
    const vacantes = Array.from({ length: 120 }, (_, i) => makeVacante(i + 1));
    useVacantesStore.getState().loadVacantes(vacantes, 'test.pdf');

    render(<VacantesTable />);

    // Tamaño de página por defecto: 50. Solo esas filas están montadas.
    expect(screen.getAllByRole('button', { name: 'Elegir' })).toHaveLength(50);
    expect(screen.getByText('IES Número 1')).toBeInTheDocument();
    expect(screen.queryByText('IES Número 51')).not.toBeInTheDocument();
    expect(screen.getByText(/120 vacantes — página 1 de 3/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Siguiente ›' }));
    expect(screen.getByText(/página 2 de 3/)).toBeInTheDocument();
    expect(screen.queryByText('IES Número 1')).not.toBeInTheDocument();
    expect(screen.getByText('IES Número 51')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: '»' }));
    expect(screen.getByText(/página 3 de 3/)).toBeInTheDocument();
    expect(screen.getByText('IES Número 101')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Siguiente ›' })).toBeDisabled();
  });

  it('cambiar el tamaño de página vuelve a la primera página con más filas', () => {
    const vacantes = Array.from({ length: 120 }, (_, i) => makeVacante(i + 1));
    useVacantesStore.getState().loadVacantes(vacantes, 'test.pdf');

    render(<VacantesTable />);

    fireEvent.change(screen.getByLabelText('Vacantes por página'), { target: { value: '100' } });
    expect(screen.getAllByRole('button', { name: 'Elegir' })).toHaveLength(100);
    expect(screen.getByText(/página 1 de 2/)).toBeInTheDocument();
  });

  it('filtrar vuelve a la página 1 aunque se estuviera en una página posterior', () => {
    const vacantes = Array.from({ length: 120 }, (_, i) => makeVacante(i + 1));
    useVacantesStore.getState().loadVacantes(vacantes, 'test.pdf');

    render(<VacantesTable />);

    fireEvent.click(screen.getByRole('button', { name: 'Siguiente ›' }));
    expect(screen.getByText(/página 2 de 3/)).toBeInTheDocument();

    fireEvent.change(screen.getByPlaceholderText('Buscar por centro o municipio…'), { target: { value: 'Número 1' } });
    expect(screen.getByText(/página 1 de/)).toBeInTheDocument();
  });
});

describe('VacantesTable — redimensionar columnas', () => {
  it('arrastrar el separador de una columna cambia su ancho', () => {
    useVacantesStore.getState().loadVacantes([makeVacante(1), makeVacante(2)], 'test.pdf');
    render(<VacantesTable />);

    const centroHeader = screen.getByText('Centro').closest('th')!;
    const initialWidth = centroHeader.style.width;
    const resizer = centroHeader.querySelector('[class*="resizer"]') as HTMLElement;
    expect(resizer).toBeTruthy();

    fireEvent.mouseDown(resizer, { clientX: 0 });
    fireEvent.mouseMove(document, { clientX: 120 });
    fireEvent.mouseUp(document, { clientX: 120 });

    expect(centroHeader.style.width).not.toBe(initialWidth);
  });

  it('las columnas de acción ("Ver ruta"/"Elegir") no tienen separador de resize', () => {
    useVacantesStore.getState().loadVacantes([makeVacante(1)], 'test.pdf');
    render(<VacantesTable />);

    const accionHeader = screen.getAllByRole('columnheader').at(-1)!;
    expect(accionHeader.querySelector('[class*="resizer"]')).toBeNull();
  });
});

describe('VacantesTable — filtros de selección múltiple', () => {
  function loadTresProvincias() {
    const zgz = { ...makeVacante(1), provincia: 'ZARAGOZA' };
    const hue = { ...makeVacante(2), provincia: 'HUESCA' };
    const ter = { ...makeVacante(3), provincia: 'TERUEL' };
    useVacantesStore.getState().loadVacantes([zgz, hue, ter], 'test.pdf');
  }

  it('permite marcar varias provincias a la vez (no solo una)', () => {
    loadTresProvincias();
    render(<VacantesTable />);

    fireEvent.click(screen.getByRole('button', { name: 'Todas las provincias' }));
    fireEvent.click(screen.getByRole('checkbox', { name: 'ZARAGOZA' }));
    fireEvent.click(screen.getByRole('checkbox', { name: 'HUESCA' }));

    expect(screen.getByText('IES Número 1')).toBeInTheDocument();
    expect(screen.getByText('IES Número 2')).toBeInTheDocument();
    expect(screen.queryByText('IES Número 3')).not.toBeInTheDocument();
  });

  it('permite dejar el filtro sin ninguna opción marcada (vuelve a mostrar todo)', () => {
    loadTresProvincias();
    render(<VacantesTable />);

    fireEvent.click(screen.getByRole('button', { name: 'Todas las provincias' }));
    fireEvent.click(screen.getByRole('checkbox', { name: 'ZARAGOZA' }));
    expect(screen.queryByText('IES Número 2')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('checkbox', { name: 'ZARAGOZA' }));
    expect(screen.getByText('IES Número 1')).toBeInTheDocument();
    expect(screen.getByText('IES Número 2')).toBeInTheDocument();
    expect(screen.getByText('IES Número 3')).toBeInTheDocument();
  });

  it('la × del propio filtro lo limpia sin afectar a los demás', () => {
    loadTresProvincias();
    render(<VacantesTable />);

    fireEvent.click(screen.getByRole('button', { name: 'Todas las provincias' }));
    fireEvent.click(screen.getByRole('checkbox', { name: 'ZARAGOZA' }));
    fireEvent.change(screen.getByPlaceholderText('Buscar por centro o municipio…'), { target: { value: 'Número' } });

    fireEvent.click(screen.getByRole('button', { name: 'Quitar filtro de provincia' }));

    expect(screen.getByRole('button', { name: 'Todas las provincias' })).toBeInTheDocument();
    expect((screen.getByPlaceholderText('Buscar por centro o municipio…') as HTMLInputElement).value).toBe('Número');
  });

  it('"Quitar filtros" limpia todos los filtros a la vez y solo aparece si hay alguno activo', () => {
    loadTresProvincias();
    render(<VacantesTable />);

    expect(screen.queryByRole('button', { name: /Quitar filtros/ })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Todas las provincias' }));
    fireEvent.click(screen.getByRole('checkbox', { name: 'ZARAGOZA' }));
    fireEvent.change(screen.getByPlaceholderText('Buscar por centro o municipio…'), { target: { value: 'Número 1' } });
    expect(screen.queryByText('IES Número 2')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Quitar filtros/ }));

    expect(screen.getByText('IES Número 1')).toBeInTheDocument();
    expect(screen.getByText('IES Número 2')).toBeInTheDocument();
    expect(screen.getByText('IES Número 3')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Quitar filtros/ })).not.toBeInTheDocument();
  });
});
