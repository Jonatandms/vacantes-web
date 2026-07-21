import { useState } from 'react';
import { useVacantesSeleccionadas } from '../../store/selectors';
import styles from './ExportPdfButton.module.css';

export function ExportPdfButton() {
  const seleccionadas = useVacantesSeleccionadas();
  const [isExporting, setIsExporting] = useState(false);

  const handleExport = async () => {
    setIsExporting(true);
    try {
      // jsPDF arrastra html2canvas (~200kB) que no usamos — se carga solo al exportar, no en el bundle inicial.
      const { exportPreferenciasPdf } = await import('../../lib/exportPdf');
      exportPreferenciasPdf(seleccionadas);
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <button type="button" className={styles.button} disabled={seleccionadas.length === 0 || isExporting} onClick={() => void handleExport()}>
      {isExporting ? 'Generando…' : 'Exportar a PDF'}
    </button>
  );
}
