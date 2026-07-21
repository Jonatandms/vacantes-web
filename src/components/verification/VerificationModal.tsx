import { useEffect } from 'react';
import type { VerificationResult } from '../../hooks/useVerification';
import styles from './VerificationModal.module.css';

interface Props {
  result: VerificationResult;
  onClose: () => void;
}

export function VerificationModal({ result, onClose }: Props) {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  return (
    <div className={styles.overlay} onClick={onClose}>
      <div
        className={styles.dialog}
        role="dialog"
        aria-modal="true"
        aria-labelledby="verification-title"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 id="verification-title">Comprobación de la selección</h2>

        {result.completo ? (
          <p className={styles.success}>
            ✅ Has clasificado las {result.total} vacantes. Tu lista de preferencias está completa.
          </p>
        ) : (
          <>
            <p className={styles.warning}>
              ⚠️ Todavía te quedan {result.faltantes.length} de {result.total} vacantes sin clasificar.
            </p>
            <div className={styles.list}>
              <ul>
                {result.faltantes.map((v) => (
                  <li key={v.id}>
                    <strong>{v.codigoVacante}</strong> — {v.nombreCentro}
                    <div className={styles.meta}>
                      {v.municipio} ({v.provincia}) · {v.especialidadCodigo} - {v.especialidadNombre}
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          </>
        )}

        <div className={styles.actions}>
          <button type="button" className={styles.closeButton} onClick={onClose}>
            {result.completo ? 'Cerrar' : 'Volver a la tabla'}
          </button>
        </div>
      </div>
    </div>
  );
}
