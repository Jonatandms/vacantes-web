import type { ColumnDef } from '@tanstack/react-table';
import type { GeoPoint, VacanteConDistancia } from '../../types/vacante';
import { buildGoogleMapsDirectionsUrl } from '../../lib/googleMapsDirectionsUrl';
import styles from './VacantesTable.module.css';

export function buildColumns(
  onElegir: (id: string) => void,
  profesorLocation: GeoPoint | null,
): ColumnDef<VacanteConDistancia>[] {
  return [
    {
      id: 'distanciaKm',
      header: 'Km',
      accessorFn: (v) => v.distancia?.distanciaKm ?? null,
      cell: ({ getValue }) => {
        const km = getValue<number | null>();
        return km === null ? '—' : `${km.toFixed(1)} km`;
      },
      sortUndefined: 'last',
    },
    { id: 'codigoVacante', header: 'Vacante', accessorKey: 'codigoVacante' },
    { id: 'nombreCentro', header: 'Centro', accessorKey: 'nombreCentro' },
    { id: 'municipio', header: 'Municipio', accessorKey: 'municipio' },
    { id: 'provincia', header: 'Provincia', accessorKey: 'provincia' },
    {
      id: 'especialidad',
      header: 'Especialidad',
      accessorFn: (v) => `${v.especialidadCodigo} - ${v.especialidadNombre}`,
      cell: ({ getValue }) => {
        const text = getValue<string>();
        return (
          <span className={styles.truncate} title={text}>
            {text}
          </span>
        );
      },
    },
    { id: 'jornada', header: 'Jornada', accessorKey: 'jornada' },
    { id: 'duracion', header: 'Duración', accessorKey: 'duracion' },
    { id: 'causa', header: 'Causa', accessorKey: 'causa' },
    {
      id: 'perfilada',
      header: 'Perfilada',
      accessorKey: 'perfilada',
      cell: ({ getValue }) => (getValue<boolean>() ? <span className={styles.badge}>Perfilada</span> : ''),
    },
    {
      id: 'informacionAdicional',
      header: 'Información adicional',
      accessorKey: 'informacionAdicional',
      cell: ({ getValue }) => {
        const text = getValue<string | undefined>();
        if (!text) return '';
        return <span title={text}>{text.length > 40 ? `${text.slice(0, 40)}…` : text}</span>;
      },
    },
    {
      id: 'ruta',
      header: '',
      cell: ({ row }) => {
        const { centroPoint } = row.original;
        if (!profesorLocation || !centroPoint) return '';
        return (
          <a
            href={buildGoogleMapsDirectionsUrl(profesorLocation, centroPoint)}
            target="_blank"
            rel="noopener noreferrer"
            className={styles.routeLink}
            onClick={(e) => e.stopPropagation()}
          >
            Ver ruta ↗
          </a>
        );
      },
      enableSorting: false,
    },
    {
      id: 'accion',
      header: '',
      cell: ({ row }) => (
        <button type="button" className={styles.pickButton} onClick={() => onElegir(row.original.id)}>
          Elegir
        </button>
      ),
      enableSorting: false,
    },
  ];
}
