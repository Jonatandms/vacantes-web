import { importLibrary, setOptions } from '@googlemaps/js-api-loader';

const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined;
let configured = false;

export function isGoogleMapsConfigured(): boolean {
  return Boolean(apiKey);
}

function ensureConfigured(): void {
  if (configured) return;
  if (!apiKey) {
    throw new Error('VITE_GOOGLE_MAPS_API_KEY no está configurada. Revisa el README para configurar Google Maps.');
  }
  setOptions({ key: apiKey, v: 'weekly' });
  configured = true;
}

export function loadGeocodingLibrary(): Promise<google.maps.GeocodingLibrary> {
  ensureConfigured();
  return importLibrary('geocoding');
}

export function loadPlacesLibrary(): Promise<google.maps.PlacesLibrary> {
  ensureConfigured();
  return importLibrary('places');
}

export function loadRoutesLibrary(): Promise<google.maps.RoutesLibrary> {
  ensureConfigured();
  return importLibrary('routes');
}

export function loadCoreLibrary(): Promise<google.maps.CoreLibrary> {
  ensureConfigured();
  return importLibrary('core');
}
