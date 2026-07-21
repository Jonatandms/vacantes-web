import { FileUploader } from '../upload/FileUploader';
import { LocationInput } from '../location/LocationInput';
import { VacantesTable } from '../table/VacantesTable';
import { SelectedList } from '../selection/SelectedList';
import { VerificationButton } from '../verification/VerificationButton';
import { ExportPdfButton } from '../export/ExportPdfButton';
import { OnboardingModal } from '../onboarding/OnboardingModal';
import { useVacantesStore } from '../../store/useVacantesStore';
import { logout } from '../../lib/auth/cognitoAuth';
import styles from './AppLayout.module.css';

export function AppLayout() {
  const vacantes = useVacantesStore((s) => s.vacantes);
  const selectedOrder = useVacantesStore((s) => s.selectedOrder);
  const sourceFileName = useVacantesStore((s) => s.sourceFileName);
  const reset = useVacantesStore((s) => s.reset);

  return (
    <div>
      <OnboardingModal />
      <header className={styles.header}>
        <div className={styles.headerTop}>
          <div>
            <h1>Vacantes docentes</h1>
            <p className={styles.subtitle}>Ordena tus preferencias para el acto de elección de vacantes.</p>
          </div>
          <button type="button" className={styles.logoutButton} onClick={logout}>
            Cerrar sesión
          </button>
        </div>
      </header>

      {vacantes.length === 0 ? (
        <section className={styles.section}>
          <FileUploader />
        </section>
      ) : (
        <>
          <div className={styles.summary}>
            <span>
              {sourceFileName} — {vacantes.length} vacantes cargadas
            </span>
            <button type="button" className={styles.newFileButton} onClick={reset}>
              Cargar otro fichero
            </button>
          </div>
          <section className={styles.section}>
            <LocationInput />
          </section>
          <div className={styles.workArea}>
            <section>
              <VacantesTable />
            </section>
            <aside className={styles.sidebar}>
              <div className={styles.sidebarHeader}>
                <h2>Tus preferencias</h2>
                <span>
                  {selectedOrder.length} / {vacantes.length}
                </span>
              </div>
              <SelectedList />
              <ExportPdfButton />
              <VerificationButton />
            </aside>
          </div>
        </>
      )}
    </div>
  );
}
