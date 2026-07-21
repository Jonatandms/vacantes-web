import { useMemo } from 'react';
import { useVacantesStore } from './useVacantesStore';
import type { VacanteConDistancia } from '../types/vacante';

/** Vacantes que todavía no se han clasificado (no están en la lista ordenada de preferencias). */
export function useVacantesDisponibles(): VacanteConDistancia[] {
  const vacantes = useVacantesStore((s) => s.vacantes);
  const selectedOrder = useVacantesStore((s) => s.selectedOrder);
  return useMemo(() => {
    const seleccionadas = new Set(selectedOrder);
    return vacantes.filter((v) => !seleccionadas.has(v.id));
  }, [vacantes, selectedOrder]);
}

/** Vacantes seleccionadas, en el orden de preferencia elegido por el usuario. */
export function useVacantesSeleccionadas(): VacanteConDistancia[] {
  const vacantes = useVacantesStore((s) => s.vacantes);
  const selectedOrder = useVacantesStore((s) => s.selectedOrder);
  return useMemo(() => {
    const byId = new Map(vacantes.map((v) => [v.id, v] as const));
    return selectedOrder.map((id) => byId.get(id)).filter((v): v is VacanteConDistancia => v !== undefined);
  }, [vacantes, selectedOrder]);
}
