import type { GeoPoint } from '../../types/vacante';
import { loadGeocodingLibrary, loadPlacesLibrary } from './googleMapsLoader';
import { type CentroGeocodeResult, getCentroCacheKey, getCentroFromCache, setCentroInCache } from './geocodeCache';

export interface GeocodeCentroInput {
  nombreCentro: string;
  municipio: string;
  provincia: string;
}

interface ResolvedPoint {
  location: GeoPoint;
  formattedAddress?: string;
}

let placesServicePromise: Promise<google.maps.places.PlacesService> | null = null;
let geocoderPromise: Promise<google.maps.Geocoder> | null = null;

function getPlacesService(): Promise<google.maps.places.PlacesService> {
  placesServicePromise ??= loadPlacesLibrary().then(
    ({ PlacesService }) => new PlacesService(document.createElement('div')),
  );
  return placesServicePromise;
}

function getGeocoder(): Promise<google.maps.Geocoder> {
  geocoderPromise ??= loadGeocodingLibrary().then(({ Geocoder }) => new Geocoder());
  return geocoderPromise;
}

async function findPlace(query: string): Promise<ResolvedPoint | null> {
  const service = await getPlacesService();
  return new Promise((resolve) => {
    service.findPlaceFromQuery({ query, fields: ['geometry', 'formatted_address'] }, (results, status) => {
      const place = results?.[0];
      if (status === google.maps.places.PlacesServiceStatus.OK && place?.geometry?.location) {
        resolve({
          location: { lat: place.geometry.location.lat(), lng: place.geometry.location.lng() },
          formattedAddress: place.formatted_address,
        });
      } else {
        resolve(null);
      }
    });
  });
}

async function geocodeMunicipio(municipio: string, provincia: string): Promise<ResolvedPoint | null> {
  try {
    const geocoder = await getGeocoder();
    const { results } = await geocoder.geocode({ address: `${municipio}, ${provincia}, España` });
    const first = results[0];
    if (!first) return null;
    return {
      location: { lat: first.geometry.location.lat(), lng: first.geometry.location.lng() },
      formattedAddress: first.formatted_address,
    };
  } catch {
    return null;
  }
}

/**
 * Resuelve un centro educativo a coordenadas: caché → Places (nombre+municipio+provincia,
 * más preciso) → Geocoder a nivel de municipio (fallback, marcado como aproximado) → null.
 */
export async function geocodeCentro(input: GeocodeCentroInput): Promise<CentroGeocodeResult | null> {
  const cached = getCentroFromCache(input.nombreCentro, input.municipio, input.provincia);
  if (cached) return cached;

  const place = await findPlace(`${input.nombreCentro} ${input.municipio} ${input.provincia} España`);
  const resolved = place ?? (await geocodeMunicipio(input.municipio, input.provincia));
  if (!resolved) return null;

  const result: CentroGeocodeResult = {
    lat: resolved.location.lat,
    lng: resolved.location.lng,
    formattedAddress: resolved.formattedAddress,
    approximate: place === null,
    timestamp: Date.now(),
  };
  setCentroInCache(input.nombreCentro, input.municipio, input.provincia, result);
  return result;
}

export { getCentroCacheKey };
