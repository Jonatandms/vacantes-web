import { useMemo } from 'react';
import { useVacantesStore } from '../store/useVacantesStore';
import type { VacanteConDistancia } from '../types/vacante';

export interface VerificationResult {
  completo: boolean;
  faltantes: VacanteConDistancia[];
  total: number;
  seleccionadas: number;
}

export function useVerification(): VerificationResult {
  const vacantes = useVacantesStore((s) => s.vacantes);
  const selectedOrder = useVacantesStore((s) => s.selectedOrder);

  return useMemo(() => {
    const seleccionadasSet = new Set(selectedOrder);
    const faltantes = vacantes.filter((v) => !seleccionadasSet.has(v.id));
    return {
      completo: faltantes.length === 0 && vacantes.length > 0,
      faltantes,
      total: vacantes.length,
      seleccionadas: selectedOrder.length,
    };
  }, [vacantes, selectedOrder]);
}
