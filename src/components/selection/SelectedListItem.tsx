import { useEffect, useState } from 'react';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import type { VacanteConDistancia } from '../../types/vacante';
import { useVacantesStore } from '../../store/useVacantesStore';
import { buildGoogleMapsDirectionsUrl } from '../../lib/googleMapsDirectionsUrl';
import styles from './SelectedListItem.module.css';

interface Props {
  vacante: VacanteConDistancia;
  position: number;
  total: number;
  onRemove: () => void;
  onSetPosition: (pos: number) => void;
}

export function SelectedListItem({ vacante, position, total, onRemove, onSetPosition }: Props) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: vacante.id });
  const [posInput, setPosInput] = useState(String(position));
  const profesorLocation = useVacantesStore((s) => s.profesorLocation);

  useEffect(() => setPosInput(String(position)), [position]);

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  };

  const commitPosition = () => {
    const n = Number(posInput);
    if (Number.isInteger(n) && n >= 1 && n <= total && n !== position) {
      onSetPosition(n);
    } else {
      setPosInput(String(position));
    }
  };

  return (
    <li ref={setNodeRef} style={style} className={styles.item}>
      <button
        type="button"
        className={styles.dragHandle}
        {...attributes}
        {...listeners}
        aria-label="Arrastrar para reordenar"
      >
        ⠿
      </button>
      <input
        type="number"
        className={styles.positionInput}
        min={1}
        max={total}
        value={posInput}
        onChange={(e) => setPosInput(e.target.value)}
        onBlur={commitPosition}
        onKeyDown={(e) => e.key === 'Enter' && (e.currentTarget as HTMLInputElement).blur()}
        aria-label={`Posición de ${vacante.codigoVacante}`}
      />
      <div className={styles.info}>
        <strong>{vacante.codigoVacante}</strong> — {vacante.nombreCentro} ({vacante.municipio}, {vacante.provincia})
        <div className={styles.meta}>
          {vacante.especialidadCodigo} - {vacante.especialidadNombre} · {vacante.jornada}
          {vacante.distancia && ` · ${vacante.distancia.distanciaKm.toFixed(1)} km`}
          {profesorLocation && vacante.centroPoint && (
            <>
              {' · '}
              <a
                href={buildGoogleMapsDirectionsUrl(profesorLocation, vacante.centroPoint)}
                target="_blank"
                rel="noopener noreferrer"
                className={styles.routeLink}
              >
                Ver ruta ↗
              </a>
            </>
          )}
        </div>
      </div>
      <button type="button" className={styles.removeButton} onClick={onRemove}>
        Quitar
      </button>
    </li>
  );
}
