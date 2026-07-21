import { useEffect, useMemo, useRef, useState } from 'react';
import { normalizeText } from '../../lib/normalizeText';
import styles from './MultiSelectFilter.module.css';

interface Props {
  label: string;
  allLabel: string;
  options: string[];
  selected: string[];
  onChange: (selected: string[]) => void;
}

/**
 * Desplegable de selección múltiple (0, 1 o varias opciones a la vez), con
 * checkbox por opción. Sustituye a un <select> nativo porque este solo permite
 * elegir un valor.
 */
export function MultiSelectFilter({ label, allLabel, options, selected, onChange }: Props) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  useEffect(() => {
    if (!open) setSearch('');
  }, [open]);

  const visibleOptions = useMemo(() => {
    if (!search.trim()) return options;
    const needle = normalizeText(search);
    return options.filter((o) => normalizeText(o).includes(needle));
  }, [options, search]);

  const toggle = (option: string) => {
    if (selected.includes(option)) onChange(selected.filter((s) => s !== option));
    else onChange([...selected, option]);
  };

  const buttonLabel =
    selected.length === 0
      ? allLabel
      : selected.length === 1
        ? selected[0]
        : `${label} (${selected.length})`;

  return (
    <div className={styles.root} ref={rootRef}>
      <div className={`${styles.trigger} ${selected.length > 0 ? styles.triggerActive : ''}`}>
        <button
          type="button"
          className={styles.triggerMain}
          onClick={() => setOpen((o) => !o)}
          title={buttonLabel}
        >
          <span className={styles.triggerLabel}>{buttonLabel}</span>
        </button>
        {selected.length > 0 && (
          <button
            type="button"
            className={styles.clearBadge}
            aria-label={`Quitar filtro de ${label.toLowerCase()}`}
            onClick={() => onChange([])}
          >
            ×
          </button>
        )}
      </div>
      {open && (
        <div className={styles.panel}>
          {options.length > 8 && (
            <input
              type="search"
              className={styles.panelSearch}
              placeholder={`Buscar ${label.toLowerCase()}…`}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              autoFocus
            />
          )}
          <ul className={styles.optionList}>
            {visibleOptions.map((option) => (
              <li key={option}>
                <label className={styles.optionRow}>
                  <input type="checkbox" checked={selected.includes(option)} onChange={() => toggle(option)} />
                  <span>{option}</span>
                </label>
              </li>
            ))}
            {visibleOptions.length === 0 && <li className={styles.emptyOption}>Sin resultados</li>}
          </ul>
        </div>
      )}
    </div>
  );
}
