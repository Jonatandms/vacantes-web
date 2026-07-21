import { useState } from 'react';
import { useVacantesStore } from '../../store/useVacantesStore';
import { useGeocodeAllCentros } from '../../hooks/useGeocodeAllCentros';
import { geocodeProfesor } from '../../lib/geocoding/geocodeProfesor';
import { isGoogleMapsConfigured } from '../../lib/geocoding/googleMapsLoader';
import styles from './LocationInput.module.css';

export function LocationInput() {
  const profesorLocation = useVacantesStore((s) => s.profesorLocation);
  const profesorAddress = useVacantesStore((s) => s.profesorAddress);
  const setProfesorLocation = useVacantesStore((s) => s.setProfesorLocation);
  const geocodingStatus = useVacantesStore((s) => s.geocodingStatus);
  const geocodingProgress = useVacantesStore((s) => s.geocodingProgress);
  const { run } = useGeocodeAllCentros();

  const [address, setAddress] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState(!profesorLocation);

  const configured = isGoogleMapsConfigured();

  const handleSubmit = async () => {
    if (!address.trim()) return;
    setIsSubmitting(true);
    setError(null);
    try {
      const { location, formattedAddress } = await geocodeProfesor(address);
      setProfesorLocation(location, formattedAddress);
      setEditing(false);
      await run(location);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se ha podido geocodificar la dirección.');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!configured) {
    return (
      <div className={styles.error}>
        Falta configurar <code>VITE_GOOGLE_MAPS_API_KEY</code>. Revisa el README para crear la clave de Google Maps y
        poder calcular distancias.
      </div>
    );
  }

  return (
    <div>
      {!editing && profesorLocation ? (
        <div className={styles.confirmed}>
          <span className={styles.address}>📍 {profesorAddress}</span>
          <button type="button" className={styles.secondaryButton} onClick={() => setEditing(true)}>
            Cambiar ubicación
          </button>
          {geocodingStatus === 'error' && (
            <button
              type="button"
              className={styles.secondaryButton}
              onClick={() => profesorLocation && run(profesorLocation, true)}
            >
              Recalcular distancias
            </button>
          )}
        </div>
      ) : (
        <div className={styles.row}>
          <input
            type="text"
            placeholder="Tu dirección o localidad de referencia (ej. Calle Mayor 1, Zaragoza)"
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && void handleSubmit()}
          />
          <button type="button" onClick={() => void handleSubmit()} disabled={isSubmitting || !address.trim()}>
            {isSubmitting ? 'Buscando…' : 'Confirmar ubicación'}
          </button>
        </div>
      )}

      {geocodingStatus === 'geocoding' && (
        <p className={styles.progress}>
          Calculando distancias… {geocodingProgress.done}/{geocodingProgress.total}
        </p>
      )}
      {error && <div className={styles.error}>{error}</div>}
    </div>
  );
}
