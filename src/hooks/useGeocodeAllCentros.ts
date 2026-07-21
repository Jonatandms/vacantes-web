import { useCallback } from 'react';
import { useVacantesStore, type DistanceMergeEntry } from '../store/useVacantesStore';
import { geocodeCentro, getCentroCacheKey } from '../lib/geocoding/geocodeCentro';
import { computeDistances } from '../lib/geocoding/distanceMatrix';
import type { GeoPoint, VacanteConDistancia } from '../types/vacante';

const CONCURRENCY = 5;

async function mapWithConcurrency<T, R>(items: T[], limit: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let index = 0;
  async function worker() {
    while (index < items.length) {
      const current = index++;
      results[current] = await fn(items[current]);
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return results;
}

export function useGeocodeAllCentros() {
  const vacantes = useVacantesStore((s) => s.vacantes);
  const mergeDistances = useVacantesStore((s) => s.mergeDistances);
  const setGeocodingStatus = useVacantesStore((s) => s.setGeocodingStatus);
  const setGeocodingProgress = useVacantesStore((s) => s.setGeocodingProgress);

  const run = useCallback(
    async (origin: GeoPoint, onlyMissing = false) => {
      const targets: VacanteConDistancia[] = onlyMissing ? vacantes.filter((v) => v.distancia === null) : vacantes;
      if (targets.length === 0) return;

      setGeocodingStatus('geocoding');
      setGeocodingProgress({ done: 0, total: targets.length });

      try {
        const uniqueCentros = new Map<string, VacanteConDistancia>();
        for (const v of targets) {
          const key = getCentroCacheKey(v.nombreCentro, v.municipio, v.provincia);
          if (!uniqueCentros.has(key)) uniqueCentros.set(key, v);
        }

        let done = 0;
        const centroPoints = new Map<string, GeoPoint>();
        await mapWithConcurrency(Array.from(uniqueCentros.entries()), CONCURRENCY, async ([key, centro]) => {
          const geo = await geocodeCentro(centro);
          if (geo) centroPoints.set(key, { lat: geo.lat, lng: geo.lng });
          done++;
          setGeocodingProgress({ done, total: uniqueCentros.size });
        });

        const distanceTargets = Array.from(centroPoints.entries()).map(([centroCacheKey, point]) => ({ centroCacheKey, point }));
        const distancesByCentro = await computeDistances(origin, distanceTargets);

        const byId: Record<string, DistanceMergeEntry> = {};
        for (const v of targets) {
          const key = getCentroCacheKey(v.nombreCentro, v.municipio, v.provincia);
          byId[v.id] = {
            distancia: distancesByCentro.get(key) ?? null,
            centroPoint: centroPoints.get(key) ?? null,
          };
        }
        mergeDistances(byId);
        setGeocodingStatus('done');
      } catch {
        setGeocodingStatus('error');
      }
    },
    [vacantes, mergeDistances, setGeocodingStatus, setGeocodingProgress],
  );

  return { run };
}
