import { useMemo, useState } from 'react';
import { flexRender, getCoreRowModel, getSortedRowModel, useReactTable, type SortingState } from '@tanstack/react-table';
import { useVacantesDisponibles } from '../../store/selectors';
import { useVacantesStore } from '../../store/useVacantesStore';
import { buildColumns } from './columns';
import { VacantesTableFilters, type FilterValues } from './VacantesTableFilters';
import { normalizeText } from '../../lib/normalizeText';
import styles from './VacantesTable.module.css';

const EMPTY_FILTERS: FilterValues = { provincia: '', especialidad: '', jornada: '', causa: '', search: '' };

export function VacantesTable() {
  const vacantes = useVacantesDisponibles();
  const selectVacante = useVacantesStore((s) => s.selectVacante);
  const profesorLocation = useVacantesStore((s) => s.profesorLocation);

  const [filters, setFilters] = useState<FilterValues>(EMPTY_FILTERS);
  const [sorting, setSorting] = useState<SortingState>([{ id: 'distanciaKm', desc: false }]);

  const provincias = useMemo(() => [...new Set(vacantes.map((v) => v.provincia))].sort(), [vacantes]);
  const especialidades = useMemo(
    () => [...new Set(vacantes.map((v) => `${v.especialidadCodigo} - ${v.especialidadNombre}`))].sort(),
    [vacantes],
  );
  const jornadas = useMemo(() => [...new Set(vacantes.map((v) => v.jornada))].sort(), [vacantes]);
  const causas = useMemo(() => [...new Set(vacantes.map((v) => v.causa))].sort(), [vacantes]);

  const filtered = useMemo(() => {
    const search = normalizeText(filters.search);
    return vacantes.filter((v) => {
      if (filters.provincia && v.provincia !== filters.provincia) return false;
      if (filters.especialidad && `${v.especialidadCodigo} - ${v.especialidadNombre}` !== filters.especialidad) return false;
      if (filters.jornada && v.jornada !== filters.jornada) return false;
      if (filters.causa && v.causa !== filters.causa) return false;
      if (search) {
        const haystack = normalizeText(`${v.nombreCentro} ${v.municipio}`);
        if (!haystack.includes(search)) return false;
      }
      return true;
    });
  }, [vacantes, filters]);

  const columns = useMemo(
    () => buildColumns((id) => selectVacante(id), profesorLocation),
    [selectVacante, profesorLocation],
  );

  const table = useReactTable({
    data: filtered,
    columns,
    state: { sorting },
    onSortingChange: setSorting,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
  });

  return (
    <div>
      <VacantesTableFilters
        values={filters}
        onChange={setFilters}
        provincias={provincias}
        especialidades={especialidades}
        jornadas={jornadas}
        causas={causas}
      />
      <div className={styles.wrapper}>
        <table className={styles.table}>
          <thead>
            {table.getHeaderGroups().map((headerGroup) => (
              <tr key={headerGroup.id}>
                {headerGroup.headers.map((header) => (
                  <th
                    key={header.id}
                    onClick={header.column.getToggleSortingHandler()}
                    className={header.column.id === 'accion' ? styles.sticky : undefined}
                    style={{ cursor: header.column.getCanSort() ? 'pointer' : undefined }}
                  >
                    {flexRender(header.column.columnDef.header, header.getContext())}
                    {{ asc: ' ▲', desc: ' ▼' }[header.column.getIsSorted() as string] ?? ''}
                  </th>
                ))}
              </tr>
            ))}
          </thead>
          <tbody>
            {table.getRowModel().rows.map((row) => (
              <tr key={row.id}>
                {row.getVisibleCells().map((cell) => (
                  <td key={cell.id} className={cell.column.id === 'accion' ? styles.sticky : undefined}>
                    {flexRender(cell.column.columnDef.cell, cell.getContext())}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
        {filtered.length === 0 && <p className={styles.empty}>No quedan vacantes que coincidan con los filtros.</p>}
      </div>
    </div>
  );
}
