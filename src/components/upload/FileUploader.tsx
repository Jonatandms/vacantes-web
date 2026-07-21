import { useRef, useState } from 'react';
import type { DragEvent } from 'react';
import { parseVacantesFile } from '../../lib/parsing/parseVacantesFile';
import { useVacantesStore } from '../../store/useVacantesStore';
import styles from './FileUploader.module.css';

export function FileUploader() {
  const loadVacantes = useVacantesStore((s) => s.loadVacantes);
  const [isDragOver, setIsDragOver] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);

  const handleFile = async (file: File) => {
    setIsLoading(true);
    setErrors([]);
    try {
      const { vacantes, errors: parseErrors } = await parseVacantesFile(file);
      if (vacantes.length > 0) {
        loadVacantes(vacantes, file.name);
      }
      setErrors(parseErrors);
    } catch (err) {
      setErrors([err instanceof Error ? err.message : 'Error inesperado al leer el fichero.']);
    } finally {
      setIsLoading(false);
    }
  };

  const onDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragOver(false);
    const file = e.dataTransfer.files[0];
    if (file) void handleFile(file);
  };

  return (
    <div>
      <div
        className={`${styles.dropzone} ${isDragOver ? styles.dragOver : ''}`}
        onClick={() => inputRef.current?.click()}
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragOver(true);
        }}
        onDragLeave={() => setIsDragOver(false)}
        onDrop={onDrop}
        role="button"
        tabIndex={0}
      >
        <p>{isLoading ? 'Procesando fichero…' : 'Arrastra aquí el PDF o Excel de vacantes, o haz clic para elegirlo'}</p>
        <p className={styles.hint}>Formatos admitidos: .pdf, .xlsx</p>
        <input
          ref={inputRef}
          type="file"
          accept=".pdf,.xlsx,.xls"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) void handleFile(file);
            e.target.value = '';
          }}
        />
      </div>
      {errors.length > 0 && (
        <div className={styles.errorBox}>
          <strong>{errors.length === 1 ? 'Aviso:' : 'Avisos:'}</strong>
          <ul>
            {errors.map((err, i) => (
              <li key={i}>{err}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
