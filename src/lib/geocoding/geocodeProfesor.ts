import type { GeoPoint } from '../../types/vacante';
import { loadGeocodingLibrary } from './googleMapsLoader';

export interface ProfesorGeocodeResult {
  location: GeoPoint;
  formattedAddress: string;
}

export async function geocodeProfesor(address: string): Promise<ProfesorGeocodeResult> {
  const { Geocoder } = await loadGeocodingLibrary();
  const geocoder = new Geocoder();
  const { results } = await geocoder.geocode({ address: `${address}, España` });
  const first = results[0];
  if (!first) throw new Error('No se ha podido encontrar esa dirección. Prueba a ser más específico.');
  return {
    location: { lat: first.geometry.location.lat(), lng: first.geometry.location.lng() },
    formattedAddress: first.formatted_address,
  };
}
