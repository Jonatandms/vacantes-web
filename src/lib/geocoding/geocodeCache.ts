import type { DistanceInfo, GeoPoint } from '../../types/vacante';
import { normalizeText } from '../normalizeText';

const CENTRO_NS = 'vacantes-web:geocode-cache:v1:centro:';
const DISTANCE_NS = 'vacantes-web:geocode-cache:v1:distance:';

export interface CentroGeocodeResult {
  lat: number;
  lng: number;
  formattedAddress?: string;
  approximate: boolean;
  timestamp: number;
}

export function getCentroCacheKey(nombreCentro: string, municipio: string, provincia: string): string {
  return `${normalizeText(nombreCentro)}|${normalizeText(municipio)}|${normalizeText(provincia)}`;
}

function readJson<T>(key: string): T | null {
  const raw = localStorage.getItem(key);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export function getCentroFromCache(nombreCentro: string, municipio: string, provincia: string): CentroGeocodeResult | null {
  return readJson<CentroGeocodeResult>(CENTRO_NS + getCentroCacheKey(nombreCentro, municipio, provincia));
}

export function setCentroInCache(
  nombreCentro: string,
  municipio: string,
  provincia: string,
  result: CentroGeocodeResult,
): void {
  localStorage.setItem(CENTRO_NS + getCentroCacheKey(nombreCentro, municipio, provincia), JSON.stringify(result));
}

function distanceCacheKey(origin: GeoPoint, centroCacheKey: string): string {
  return `${origin.lat.toFixed(4)},${origin.lng.toFixed(4)}|${centroCacheKey}`;
}

export function getDistanceFromCache(origin: GeoPoint, centroCacheKey: string): DistanceInfo | null {
  return readJson<DistanceInfo>(DISTANCE_NS + distanceCacheKey(origin, centroCacheKey));
}

/** No se cachean los fallos (info === null), para poder reintentarlos sin esperar a que expiren. */
export function setDistanceInCache(origin: GeoPoint, centroCacheKey: string, info: DistanceInfo | null): void {
  if (info === null) return;
  localStorage.setItem(DISTANCE_NS + distanceCacheKey(origin, centroCacheKey), JSON.stringify(info));
}
