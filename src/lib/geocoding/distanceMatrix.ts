import type { DistanceInfo, GeoPoint } from '../../types/vacante';
import { getDistanceFromCache, setDistanceInCache } from './geocodeCache';

export interface DistanceTarget {
  centroCacheKey: string;
  point: GeoPoint;
}

interface DistanceApiResponseEntry {
  distanciaKm: number;
  duracionMin: number;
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

  try {
    const res = await fetch('/api/distance', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        origin,
        destinations: pending.map((t) => ({ id: t.centroCacheKey, lat: t.point.lat, lng: t.point.lng })),
      }),
    });

    if (res.ok) {
      const data = (await res.json()) as Record<string, DistanceApiResponseEntry | null>;
      for (const target of pending) {
        const info = data[target.centroCacheKey] ?? null;
        result.set(target.centroCacheKey, info);
        setDistanceInCache(origin, target.centroCacheKey, info);
      }
      return result;
    }
  } catch {
    // sin conexión / backend caído — se trata igual que "sin resultado" abajo
  }

  for (const target of pending) result.set(target.centroCacheKey, null);
  return result;
}
