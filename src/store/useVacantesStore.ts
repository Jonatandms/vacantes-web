import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { moveItem } from '../lib/moveItem';
import type { DistanceInfo, GeoPoint, Vacante, VacanteConDistancia } from '../types/vacante';

export type GeocodingStatus = 'idle' | 'geocoding' | 'done' | 'error';

export interface DistanceMergeEntry {
  distancia: DistanceInfo | null;
  centroPoint: GeoPoint | null;
}

interface VacanteState {
  vacantes: VacanteConDistancia[];
  selectedOrder: string[];
  profesorLocation: GeoPoint | null;
  profesorAddress: string | null;
  sourceFileName: string | null;
  parsedAt: string | null;
  geocodingStatus: GeocodingStatus;
  geocodingProgress: { done: number; total: number };

  loadVacantes: (vacantes: Vacante[], fileName: string) => void;
  setProfesorLocation: (loc: GeoPoint, address: string) => void;
  mergeDistances: (byId: Record<string, DistanceMergeEntry>) => void;
  setGeocodingStatus: (status: GeocodingStatus) => void;
  setGeocodingProgress: (progress: { done: number; total: number }) => void;
  selectVacante: (id: string) => void;
  deselectVacante: (id: string) => void;
  reorderSelected: (fromIdx: number, toIdx: number) => void;
  reorderByManualPosition: (id: string, newPos1Based: number) => void;
  reset: () => void;
}

const initialTransientState = {
  geocodingStatus: 'idle' as GeocodingStatus,
  geocodingProgress: { done: 0, total: 0 },
};

export const useVacantesStore = create<VacanteState>()(
  persist(
    (set) => ({
      vacantes: [],
      selectedOrder: [],
      profesorLocation: null,
      profesorAddress: null,
      sourceFileName: null,
      parsedAt: null,
      ...initialTransientState,

      loadVacantes: (vacantes, fileName) =>
        set({
          vacantes: vacantes.map((v) => ({ ...v, distancia: null, centroPoint: null })),
          selectedOrder: [],
          sourceFileName: fileName,
          parsedAt: new Date().toISOString(),
          ...initialTransientState,
        }),

      setProfesorLocation: (loc, address) => set({ profesorLocation: loc, profesorAddress: address }),

      mergeDistances: (byId) =>
        set((state) => ({
          vacantes: state.vacantes.map((v) => (v.id in byId ? { ...v, ...byId[v.id] } : v)),
        })),

      setGeocodingStatus: (status) => set({ geocodingStatus: status }),
      setGeocodingProgress: (progress) => set({ geocodingProgress: progress }),

      selectVacante: (id) =>
        set((state) => (state.selectedOrder.includes(id) ? state : { selectedOrder: [...state.selectedOrder, id] })),

      deselectVacante: (id) => set((state) => ({ selectedOrder: state.selectedOrder.filter((x) => x !== id) })),

      reorderSelected: (fromIdx, toIdx) => set((state) => ({ selectedOrder: moveItem(state.selectedOrder, fromIdx, toIdx) })),

      reorderByManualPosition: (id, newPos1Based) =>
        set((state) => {
          const from = state.selectedOrder.indexOf(id);
          if (from === -1) return state;
          const to = Math.max(0, Math.min(newPos1Based, state.selectedOrder.length) - 1);
          return { selectedOrder: moveItem(state.selectedOrder, from, to) };
        }),

      reset: () =>
        set({
          vacantes: [],
          selectedOrder: [],
          profesorLocation: null,
          profesorAddress: null,
          sourceFileName: null,
          parsedAt: null,
          ...initialTransientState,
        }),
    }),
    {
      name: 'vacantes-web:session:v1',
      partialize: (state) => ({
        vacantes: state.vacantes,
        selectedOrder: state.selectedOrder,
        profesorLocation: state.profesorLocation,
        profesorAddress: state.profesorAddress,
        sourceFileName: state.sourceFileName,
        parsedAt: state.parsedAt,
      }),
    },
  ),
);
