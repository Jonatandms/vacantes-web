import { useEffect, useMemo, useState } from 'react';
import {
  flexRender,
  getCoreRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
  type PaginationState,
  type SortingState,
} from '@tanstack/react-table';
import { useVacantesDisponibles } from '../../store/selectors';
import { useVacantesStore } from '../../store/useVacantesStore';
import { buildColumns } from './columns';
import { VacantesTableFilters, type FilterValues } from './VacantesTableFilters';
import { normalizeText } from '../../lib/normalizeText';
import styles from './VacantesTable.module.css';

const EMPTY_FILTERS: FilterValues = {
  provincia: [],
  especialidad: [],
  jornada: [],
  causa: [],
  obligacion: [],
  soloItinerantes: false,
  search: '',
};
const PAGE_SIZE_OPTIONS = [25, 50, 100, 250];

export function VacantesTable() {
  const vacantes = useVacantesDisponibles();
  const selectVacante = useVacantesStore((s) => s.selectVacante);
  const profesorLocation = useVacantesStore((s) => s.profesorLocation);

  const [filters, setFilters] = useState<FilterValues>(EMPTY_FILTERS);
  const [sorting, setSorting] = useState<SortingState>([{ id: 'distanciaKm', desc: false }]);
  const [pagination, setPagination] = useState<PaginationState>({ pageIndex: 0, pageSize: 50 });

  const provincias = useMemo(() => [...new Set(vacantes.map((v) => v.provincia))].sort(), [vacantes]);
  const especialidades = useMemo(
    () => [...new Set(vacantes.map((v) => `${v.especialidadCodigo} - ${v.especialidadNombre}`))].sort(),
    [vacantes],
  );
  const jornadas = useMemo(() => [...new Set(vacantes.map((v) => v.jornada))].sort(), [vacantes]);
  const causas = useMemo(() => [...new Set(vacantes.map((v) => v.causa))].sort(), [vacantes]);
  const obligaciones = useMemo(
    () => [...new Set(vacantes.map((v) => v.obligacion).filter((o): o is string => Boolean(o)))].sort(),
    [vacantes],
  );
  const hayItinerantes = useMemo(() => vacantes.some((v) => v.itinerante), [vacantes]);

  const filtered = useMemo(() => {
    const search = normalizeText(filters.search);
    return vacantes.filter((v) => {
      if (filters.provincia.length > 0 && !filters.provincia.includes(v.provincia)) return false;
      if (filters.especialidad.length > 0 && !filters.especialidad.includes(`${v.especialidadCodigo} - ${v.especialidadNombre}`))
        return false;
      if (filters.jornada.length > 0 && !filters.jornada.includes(v.jornada)) return false;
      if (filters.causa.length > 0 && !filters.causa.includes(v.causa)) return false;
      if (filters.obligacion.length > 0 && (!v.obligacion || !filters.obligacion.includes(v.obligacion))) return false;
      if (filters.soloItinerantes && !v.itinerante) return false;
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

  // Al cambiar filtros u orden, la página actual puede dejar de existir (o quedar
  // a mitad de una lista completamente distinta): siempre se vuelve a la primera.
  useEffect(() => {
    setPagination((p) => ({ ...p, pageIndex: 0 }));
  }, [filters, sorting]);

  const table = useReactTable({
    data: filtered,
    columns,
    state: { sorting, pagination },
    onSortingChange: setSorting,
    onPaginationChange: setPagination,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    columnResizeMode: 'onChange',
    enableColumnResizing: true,
  });

  const pageCount = table.getPageCount();

  return (
    <div>
      <VacantesTableFilters
        values={filters}
        onChange={setFilters}
        provincias={provincias}
        especialidades={especialidades}
        jornadas={jornadas}
        causas={causas}
        obligaciones={obligaciones}
        hayItinerantes={hayItinerantes}
      />
      <div className={styles.wrapper}>
        <table className={styles.table} style={{ width: table.getTotalSize() }}>
          <thead>
            {table.getHeaderGroups().map((headerGroup) => (
              <tr key={headerGroup.id}>
                {headerGroup.headers.map((header) => (
                  <th
                    key={header.id}
                    onClick={header.column.getToggleSortingHandler()}
                    className={header.column.id === 'accion' ? styles.sticky : undefined}
                    style={{ cursor: header.column.getCanSort() ? 'pointer' : undefined, width: header.getSize() }}
                  >
                    {flexRender(header.column.columnDef.header, header.getContext())}
                    {{ asc: ' ▲', desc: ' ▼' }[header.column.getIsSorted() as string] ?? ''}
                    {header.column.getCanResize() && (
                      <div
                        className={`${styles.resizer} ${header.column.getIsResizing() ? styles.resizerActive : ''}`}
                        onMouseDown={header.getResizeHandler()}
                        onTouchStart={header.getResizeHandler()}
                        onClick={(e) => e.stopPropagation()}
                      />
                    )}
                  </th>
                ))}
              </tr>
            ))}
          </thead>
          <tbody>
            {table.getRowModel().rows.map((row) => (
              <tr key={row.id}>
                {row.getVisibleCells().map((cell) => (
                  <td
                    key={cell.id}
                    className={cell.column.id === 'accion' ? styles.sticky : undefined}
                    style={{ width: cell.column.getSize() }}
                  >
                    {flexRender(cell.column.columnDef.cell, cell.getContext())}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
        {filtered.length === 0 && <p className={styles.empty}>No quedan vacantes que coincidan con los filtros.</p>}
      </div>
      {filtered.length > 0 && (
        <div className={styles.pagination}>
          <span className={styles.paginationInfo}>
            {filtered.length} vacante{filtered.length === 1 ? '' : 's'} — página {pagination.pageIndex + 1} de {pageCount}
          </span>
          <div className={styles.paginationControls}>
            <button type="button" onClick={() => table.setPageIndex(0)} disabled={!table.getCanPreviousPage()}>
              «
            </button>
            <button type="button" onClick={() => table.previousPage()} disabled={!table.getCanPreviousPage()}>
              ‹ Anterior
            </button>
            <button type="button" onClick={() => table.nextPage()} disabled={!table.getCanNextPage()}>
              Siguiente ›
            </button>
            <button type="button" onClick={() => table.setPageIndex(pageCount - 1)} disabled={!table.getCanNextPage()}>
              »
            </button>
            <select
              value={pagination.pageSize}
              onChange={(e) => table.setPageSize(Number(e.target.value))}
              aria-label="Vacantes por página"
            >
              {PAGE_SIZE_OPTIONS.map((size) => (
                <option key={size} value={size}>
                  {size} / página
                </option>
              ))}
            </select>
          </div>
        </div>
      )}
    </div>
  );
}
