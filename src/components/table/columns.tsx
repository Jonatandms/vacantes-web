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
      size: 70,
      minSize: 60,
    },
    { id: 'codigoVacante', header: 'Vacante', accessorKey: 'codigoVacante', size: 90, minSize: 70 },
    { id: 'nombreCentro', header: 'Centro', accessorKey: 'nombreCentro', size: 220, minSize: 100 },
    { id: 'municipio', header: 'Municipio', accessorKey: 'municipio', size: 150, minSize: 90 },
    { id: 'provincia', header: 'Provincia', accessorKey: 'provincia', size: 110, minSize: 80 },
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
      size: 260,
      minSize: 100,
    },
    { id: 'jornada', header: 'Jornada', accessorKey: 'jornada', size: 100, minSize: 80 },
    {
      id: 'horasLectivas',
      header: 'Horas Lectivas',
      // El detalle de una jornada "Parcial" (p. ej. "12:00 horas (66.67%)") se
      // parseaba correctamente pero no se mostraba en ningún sitio — solo se veía
      // "Parcial" sin saber cuántas horas ni qué porcentaje de la jornada completa.
      accessorFn: (v) => v.horasLectivas ?? '',
      cell: ({ getValue }) => getValue<string>() || '—',
      size: 140,
      minSize: 90,
    },
    { id: 'duracion', header: 'Duración', accessorKey: 'duracion', size: 130, minSize: 80 },
    {
      id: 'fechaFinalEstimada',
      header: 'Fecha Final Estimada',
      // Relevante sobre todo cuando Duración = "Sustitución": hasta cuándo se
      // estima que dure. Igual que Horas Lectivas, se guardaba pero no se veía.
      accessorFn: (v) => v.fechaFinalEstimada ?? '',
      cell: ({ getValue }) => getValue<string>() || '—',
      size: 130,
      minSize: 90,
    },
    {
      id: 'obligacion',
      header: 'Obligación',
      // Ausente en el documento "singular" (acto de elección semanal); solo viene
      // en la oferta general/ordinaria (acto de elección inicio de curso).
      accessorFn: (v) => v.obligacion ?? '',
      cell: ({ getValue }) => {
        const text = getValue<string>();
        if (!text) return '—';
        if (text.toLowerCase() === 'obligatoria') return <span className={styles.badge}>Obligatoria</span>;
        return text;
      },
      size: 110,
      minSize: 80,
    },
    {
      id: 'itinerante',
      header: 'Itinerante',
      // Solo presente en la oferta a Maestros de Primaria: implica desplazarse
      // entre varios centros. Ausente (no "No") en el resto de documentos.
      accessorFn: (v) => (v.itinerante ? 'Si' : ''),
      cell: ({ getValue }) => (getValue<string>() ? <span className={styles.badge}>Itinerante</span> : '—'),
      size: 100,
      minSize: 80,
    },
    {
      id: 'causa',
      header: 'Causa',
      accessorKey: 'causa',
      cell: ({ getValue }) => (
        <span className={styles.truncate} title={getValue<string>()}>
          {getValue<string>()}
        </span>
      ),
      size: 220,
      minSize: 100,
    },
    {
      id: 'perfilada',
      header: 'Perfilada',
      accessorKey: 'perfilada',
      cell: ({ getValue }) => (getValue<boolean>() ? <span className={styles.badge}>Perfilada</span> : ''),
      size: 100,
      minSize: 80,
    },
    {
      id: 'perfilesTexto',
      header: 'Perfil / Requisitos',
      // El nombre del perfil (p. ej. "Pedagogía terapeútica") y sus requisitos
      // ("Se requiere habilitación...") — antes solo se sabía SI una vacante
      // estaba perfilada (columna "Perfilada"), no en QUÉ ni con qué requisito.
      accessorFn: (v) => v.perfilesTexto ?? '',
      cell: ({ getValue }) => {
        const text = getValue<string>();
        if (!text) return '';
        return (
          <span className={styles.truncate} title={text}>
            {text.replace(/\n/g, ' — ')}
          </span>
        );
      },
      size: 220,
      minSize: 100,
    },
    {
      id: 'informacionAdicional',
      header: 'Información adicional',
      accessorKey: 'informacionAdicional',
      cell: ({ getValue }) => {
        const text = getValue<string | undefined>();
        if (!text) return '';
        return (
          <span className={styles.truncate} title={text}>
            {text}
          </span>
        );
      },
      size: 220,
      minSize: 100,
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
      enableResizing: false,
      size: 90,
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
      enableResizing: false,
      size: 90,
    },
  ];
}
