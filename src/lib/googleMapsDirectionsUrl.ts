import type { GeoPoint } from '../types/vacante';

/**
 * Enlace normal a Google Maps (no usa la API de pago, es la misma URL que compartirías a mano)
 * para que el usuario vea la ruta real, tráfico y alternativas (autovía vs carretera) antes de decidir.
 */
export function buildGoogleMapsDirectionsUrl(origin: GeoPoint, destination: GeoPoint): string {
  const originParam = `${origin.lat},${origin.lng}`;
  const destinationParam = `${destination.lat},${destination.lng}`;
  return `https://www.google.com/maps/dir/?api=1&origin=${originParam}&destination=${destinationParam}&travelmode=driving`;
}
