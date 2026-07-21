import { MultiSelectFilter } from './MultiSelectFilter';
import styles from './VacantesTableFilters.module.css';

export interface FilterValues {
  provincia: string[];
  especialidad: string[];
  jornada: string[];
  causa: string[];
  obligacion: string[];
  soloItinerantes: boolean;
  search: string;
}

interface Props {
  values: FilterValues;
  onChange: (values: FilterValues) => void;
  provincias: string[];
  especialidades: string[];
  jornadas: string[];
  causas: string[];
  obligaciones: string[];
  hayItinerantes: boolean;
}

export function VacantesTableFilters({
  values,
  onChange,
  provincias,
  especialidades,
  jornadas,
  causas,
  obligaciones,
  hayItinerantes,
}: Props) {
  const set = <K extends keyof FilterValues>(key: K, value: FilterValues[K]) => onChange({ ...values, [key]: value });

  const activeCount =
    values.provincia.length +
    values.especialidad.length +
    values.jornada.length +
    values.causa.length +
    values.obligacion.length +
    (values.soloItinerantes ? 1 : 0) +
    (values.search.trim() ? 1 : 0);

  const clearAll = () =>
    onChange({
      provincia: [],
      especialidad: [],
      jornada: [],
      causa: [],
      obligacion: [],
      soloItinerantes: false,
      search: '',
    });

  return (
    <div className={styles.filters}>
      <input
        type="search"
        placeholder="Buscar por centro o municipio…"
        value={values.search}
        onChange={(e) => set('search', e.target.value)}
      />
      <MultiSelectFilter
        label="Provincia"
        allLabel="Todas las provincias"
        options={provincias}
        selected={values.provincia}
        onChange={(v) => set('provincia', v)}
      />
      <MultiSelectFilter
        label="Especialidad"
        allLabel="Todas las especialidades"
        options={especialidades}
        selected={values.especialidad}
        onChange={(v) => set('especialidad', v)}
      />
      <MultiSelectFilter
        label="Jornada"
        allLabel="Toda jornada"
        options={jornadas}
        selected={values.jornada}
        onChange={(v) => set('jornada', v)}
      />
      <MultiSelectFilter
        label="Causa"
        allLabel="Toda causa"
        options={causas}
        selected={values.causa}
        onChange={(v) => set('causa', v)}
      />
      {obligaciones.length > 0 && (
        <MultiSelectFilter
          label="Obligación"
          allLabel="Obligatoria y voluntaria"
          options={obligaciones}
          selected={values.obligacion}
          onChange={(v) => set('obligacion', v)}
        />
      )}
      {hayItinerantes && (
        <label className={styles.checkboxFilter}>
          <input
            type="checkbox"
            checked={values.soloItinerantes}
            onChange={(e) => set('soloItinerantes', e.target.checked)}
          />
          Solo itinerantes
        </label>
      )}
      {activeCount > 0 && (
        <button type="button" className={styles.clearAllButton} onClick={clearAll}>
          Quitar filtros{activeCount > 1 ? ` (${activeCount})` : ''}
        </button>
      )}
    </div>
  );
}
