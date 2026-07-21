import { beforeEach, describe, expect, it } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { AppLayout } from '../AppLayout';
import { useVacantesStore } from '../../../store/useVacantesStore';
import type { Vacante } from '../../../types/vacante';

function makeVacante(id: string, nombreCentro: string): Vacante {
  return {
    id,
    codigoVacante: id,
    codigoCentro: `c-${id}`,
    nombreCentro,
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
  // El modal de bienvenida no es lo que prueba este archivo — se marca como ya
  // visto para que no interfiera (p.ej. duplicando role="dialog") con el resto.
  localStorage.setItem('vacantes-web:onboarding-dismissed', 'true');
  useVacantesStore.getState().reset();
});

describe('AppLayout — flujo completo tabla ↔ selección ↔ verificación', () => {
  it('al elegir una vacante desaparece de la tabla y aparece en la lista ordenada; la verificación detecta lo que falta', () => {
    useVacantesStore
      .getState()
      .loadVacantes(
        [makeVacante('101', 'IES Uno'), makeVacante('102', 'IES Dos'), makeVacante('103', 'IES Tres')],
        'test.pdf',
      );

    render(<AppLayout />);

    // Las 3 vacantes están en la tabla, ninguna elegida todavía.
    expect(screen.getAllByRole('button', { name: 'Elegir' })).toHaveLength(3);
    expect(screen.getByText(/Todavía no has elegido ninguna vacante/)).toBeInTheDocument();

    // Elegir la vacante 101.
    const row101 = screen.getByText('101').closest('tr')!;
    fireEvent.click(within(row101).getByRole('button', { name: 'Elegir' }));

    // Desaparece de la tabla...
    expect(screen.queryByText('IES Uno')).not.toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: 'Elegir' })).toHaveLength(2);
    // ...y aparece en la lista de preferencias.
    const sidebar = screen.getByText('Tus preferencias').closest('aside')!;
    expect(within(sidebar).getByText(/IES Uno/)).toBeInTheDocument();
    expect(within(sidebar).getByText('1 / 3')).toBeInTheDocument();

    // Verificación con selección incompleta: debe listar las 2 que faltan.
    fireEvent.click(screen.getByRole('button', { name: 'Finalizar selección' }));
    expect(screen.getByText(/Todavía te quedan 2 de 3 vacantes/)).toBeInTheDocument();
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByText(/IES Dos/)).toBeInTheDocument();
    expect(within(dialog).getByText(/IES Tres/)).toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Volver a la tabla' }));

    // Elegir las dos restantes y volver a verificar: debe confirmar que está completo.
    fireEvent.click(within(screen.getByText('102').closest('tr')!).getByRole('button', { name: 'Elegir' }));
    fireEvent.click(within(screen.getByText('103').closest('tr')!).getByRole('button', { name: 'Elegir' }));

    fireEvent.click(screen.getByRole('button', { name: 'Finalizar selección' }));
    expect(screen.getByText(/Has clasificado las 3 vacantes/)).toBeInTheDocument();
  });

  it('deseleccionar una vacante desde "Quitar" la devuelve a la tabla', () => {
    useVacantesStore.getState().loadVacantes([makeVacante('201', 'IES Cuatro')], 'test.pdf');
    useVacantesStore.getState().selectVacante('201');

    render(<AppLayout />);

    expect(screen.queryByRole('button', { name: 'Elegir' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Quitar' }));

    expect(screen.getByRole('button', { name: 'Elegir' })).toBeInTheDocument();
    expect(screen.getByText(/Todavía no has elegido ninguna vacante/)).toBeInTheDocument();
  });
});
