import type { GeoPoint } from '../../types/vacante';
import { apiFetch } from '../apiFetch';

export interface ProfesorGeocodeResult {
  location: GeoPoint;
  formattedAddress: string;
}

interface GeocodeApiResponse {
  lat: number;
  lng: number;
  formattedAddress: string;
}

/** Geocodifica vía nuestro propio backend (/api/geocode) — la key de Google nunca llega al navegador. */
export async function geocodeProfesor(address: string): Promise<ProfesorGeocodeResult> {
  const res = await apiFetch('/api/geocode', {
    method: 'POST',
    body: JSON.stringify({ address }),
  });

  if (!res.ok) {
    const body = (await res.json().catch(() => null)) as { error?: string } | null;
    throw new Error(body?.error ?? 'No se ha podido encontrar esa dirección. Prueba a ser más específico.');
  }

  const data = (await res.json()) as GeocodeApiResponse;
  return { location: { lat: data.lat, lng: data.lng }, formattedAddress: data.formattedAddress };
}
