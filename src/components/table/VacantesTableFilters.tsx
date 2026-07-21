import styles from './VacantesTableFilters.module.css';

export interface FilterValues {
  provincia: string;
  especialidad: string;
  jornada: string;
  causa: string;
  obligacion: string;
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
}

export function VacantesTableFilters({ values, onChange, provincias, especialidades, jornadas, causas, obligaciones }: Props) {
  const set = <K extends keyof FilterValues>(key: K, value: FilterValues[K]) => onChange({ ...values, [key]: value });

  return (
    <div className={styles.filters}>
      <input
        type="search"
        placeholder="Buscar por centro o municipio…"
        value={values.search}
        onChange={(e) => set('search', e.target.value)}
      />
      <select value={values.provincia} onChange={(e) => set('provincia', e.target.value)}>
        <option value="">Todas las provincias</option>
        {provincias.map((p) => (
          <option key={p} value={p}>
            {p}
          </option>
        ))}
      </select>
      <select value={values.especialidad} onChange={(e) => set('especialidad', e.target.value)}>
        <option value="">Todas las especialidades</option>
        {especialidades.map((e) => (
          <option key={e} value={e}>
            {e}
          </option>
        ))}
      </select>
      <select value={values.jornada} onChange={(e) => set('jornada', e.target.value)}>
        <option value="">Toda jornada</option>
        {jornadas.map((j) => (
          <option key={j} value={j}>
            {j}
          </option>
        ))}
      </select>
      <select value={values.causa} onChange={(e) => set('causa', e.target.value)}>
        <option value="">Toda causa</option>
        {causas.map((c) => (
          <option key={c} value={c}>
            {c}
          </option>
        ))}
      </select>
      {obligaciones.length > 0 && (
        <select value={values.obligacion} onChange={(e) => set('obligacion', e.target.value)}>
          <option value="">Obligatoria y voluntaria</option>
          {obligaciones.map((o) => (
            <option key={o} value={o}>
              {o}
            </option>
          ))}
        </select>
      )}
    </div>
  );
}
