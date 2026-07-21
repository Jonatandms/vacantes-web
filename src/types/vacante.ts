export type Jornada = 'Completa' | 'Parcial' | string;

export interface Vacante {
  id: string;
  codigoVacante: string;
  codigoCentro: string;
  nombreCentro: string;
  municipio: string;
  provincia: string;
  cuerpoCodigo: string;
  cuerpoNombre: string;
  especialidadCodigo: string;
  especialidadNombre: string;
  causa: string;
  jornada: Jornada;
  duracion: string;
  /** "Obligatoria" o "Voluntaria". Solo presente en la oferta general/ordinaria, no en el documento "singular". */
  obligacion?: string;
  /** Implica desplazarse entre varios centros. Solo presente en la oferta de Primaria/Maestros. */
  itinerante?: boolean;
  horasLectivas?: string;
  fechaFinalEstimada?: string;
  perfilada: boolean;
  perfilesTexto?: string;
  informacionAdicional?: string;
}

export interface GeoPoint {
  lat: number;
  lng: number;
}

export interface DistanceInfo {
  distanciaKm: number;
  duracionMin: number;
  approximate?: boolean;
}

export interface VacanteConDistancia extends Vacante {
  distancia: DistanceInfo | null;
  /** Coordenadas del centro resueltas por geocoding, para poder abrir la ruta en Google Maps. */
  centroPoint: GeoPoint | null;
}
