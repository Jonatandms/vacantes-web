import type { DistanceInfo, GeoPoint } from '../../types/vacante';
import { loadCoreLibrary, loadRoutesLibrary } from './googleMapsLoader';
import { getDistanceFromCache, setDistanceInCache } from './geocodeCache';

const BATCH_SIZE = 25; // límite de destinos por llamada de DistanceMatrixService

export interface DistanceTarget {
  centroCacheKey: string;
  point: GeoPoint;
}

function chunk<T>(arr: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < arr.length; i += size) out.push(arr.slice(i, i + size));
  return out;
}

export async function computeDistances(origin: GeoPoint, targets: DistanceTarget[]): Promise<Map<string, DistanceInfo | null>> {
  const result = new Map<string, DistanceInfo | null>();
  const pending: DistanceTarget[] = [];

  for (const target of targets) {
    const cached = getDistanceFromCache(origin, target.centroCacheKey);
    if (cached) {
      result.set(target.centroCacheKey, cached);
    } else {
      pending.push(target);
    }
  }
  if (pending.length === 0) return result;

  const [{ DistanceMatrixService, TravelMode }, { UnitSystem }] = await Promise.all([loadRoutesLibrary(), loadCoreLibrary()]);
  const service = new DistanceMatrixService();

  for (const batch of chunk(pending, BATCH_SIZE)) {
    const request = {
      origins: [origin],
      destinations: batch.map((t) => t.point),
      travelMode: TravelMode.DRIVING,
      unitSystem: UnitSystem.METRIC,
    };

    // Un único reintento con backoff: un lote fallido (cuota/red) no debe bloquear el resto.
    let elements: google.maps.DistanceMatrixResponseElement[] = [];
    try {
      const response = await service.getDistanceMatrix(request);
      elements = response.rows[0]?.elements ?? [];
    } catch {
      await new Promise((resolve) => setTimeout(resolve, 1500));
      try {
        const response = await service.getDistanceMatrix(request);
        elements = response.rows[0]?.elements ?? [];
      } catch {
        elements = [];
      }
    }

    batch.forEach((target, i) => {
      const el = elements[i];
      const info: DistanceInfo | null =
        el && el.status === 'OK' ? { distanciaKm: el.distance.value / 1000, duracionMin: el.duration.value / 60 } : null;
      result.set(target.centroCacheKey, info);
      setDistanceInCache(origin, target.centroCacheKey, info);
    });
  }

  return result;
}
