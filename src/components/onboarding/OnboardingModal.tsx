import { useState } from 'react';
import styles from './OnboardingModal.module.css';

const STORAGE_KEY = 'vacantes-web:onboarding-dismissed';

export function OnboardingModal() {
  const [isOpen, setIsOpen] = useState(() => localStorage.getItem(STORAGE_KEY) !== 'true');
  const [dontShowAgain, setDontShowAgain] = useState(true);

  if (!isOpen) return null;

  const close = () => {
    if (dontShowAgain) localStorage.setItem(STORAGE_KEY, 'true');
    setIsOpen(false);
  };

  return (
    <div className={styles.overlay} onClick={close}>
      <div
        className={styles.dialog}
        role="dialog"
        aria-modal="true"
        aria-labelledby="onboarding-title"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 id="onboarding-title">Cómo funciona</h2>
        <ol className={styles.steps}>
          <li>
            <strong>Sube tu listado</strong> — el PDF o Excel de vacantes tal cual te lo dan.
          </li>
          <li>
            <strong>Indica tu ubicación</strong> — calculamos la distancia y ruta a cada centro.
          </li>
          <li>
            <strong>Filtra y ordena la tabla</strong> — por provincia, especialidad, jornada, distancia...
          </li>
          <li>
            <strong>Pulsa "Elegir"</strong> en cada vacante que quieras — desaparece de la tabla y pasa a tu lista de
            preferencias, en orden.
          </li>
          <li>
            <strong>Reordena tu lista</strong> arrastrando, o escribiendo directamente el número de posición.
          </li>
          <li>
            <strong>Comprueba que no falte ninguna</strong> con "Finalizar selección", y exporta el resultado a PDF.
          </li>
        </ol>
        <div className={styles.footer}>
          <label className={styles.checkboxLabel}>
            <input type="checkbox" checked={dontShowAgain} onChange={(e) => setDontShowAgain(e.target.checked)} />
            No volver a mostrar
          </label>
          <button type="button" className={styles.closeButton} onClick={close}>
            Entendido, empezar
          </button>
        </div>
      </div>
    </div>
  );
}
