import { type CentroGeocodeResult, getCentroCacheKey, getCentroFromCache, setCentroInCache } from './geocodeCache';
import { getCentroFromDataset } from './centrosDataset';

export interface GeocodeCentroInput {
  codigoCentro: string;
  nombreCentro: string;
  municipio: string;
  provincia: string;
}

interface GeocodeApiResponse {
  lat: number;
  lng: number;
  formattedAddress?: string;
}

async function geocodeViaApi(query: string): Promise<GeocodeApiResponse | null> {
  try {
    const res = await fetch('/api/geocode', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ address: query }),
    });
    if (!res.ok) return null;
    return (await res.json()) as GeocodeApiResponse;
  } catch {
    return null;
  }
}

/**
 * Resuelve un centro educativo a coordenadas: caché local → data/centros.json
 * (dataset compartido, precomputado a partir del directorio oficial — cubre
 * ~98% de los centros) → nuestro propio backend de geocoding como último
 * recurso (marcado como aproximado) → null.
 */
export async function geocodeCentro(input: GeocodeCentroInput): Promise<CentroGeocodeResult | null> {
  const cached = getCentroFromCache(input.nombreCentro, input.municipio, input.provincia);
  if (cached) return cached;

  const fromDataset = await getCentroFromDataset(input.codigoCentro);
  if (fromDataset) {
    const result: CentroGeocodeResult = {
      lat: fromDataset.lat,
      lng: fromDataset.lng,
      approximate: fromDataset.approximate,
      timestamp: Date.now(),
    };
    setCentroInCache(input.nombreCentro, input.municipio, input.provincia, result);
    return result;
  }

  const geo = await geocodeViaApi(`${input.nombreCentro} ${input.municipio} ${input.provincia}`);
  if (!geo) return null;

  const result: CentroGeocodeResult = {
    lat: geo.lat,
    lng: geo.lng,
    formattedAddress: geo.formattedAddress,
    approximate: true,
    timestamp: Date.now(),
  };
  setCentroInCache(input.nombreCentro, input.municipio, input.provincia, result);
  return result;
}

export { getCentroCacheKey };
