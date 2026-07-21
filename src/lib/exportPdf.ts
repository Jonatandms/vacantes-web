import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import type { VacanteConDistancia } from '../types/vacante';

export function exportPreferenciasPdf(seleccionadas: VacanteConDistancia[]): void {
  const doc = new jsPDF({ orientation: 'landscape' });

  doc.setFontSize(14);
  doc.text('Mis preferencias — acto de elección', 14, 15);
  doc.setFontSize(9);
  doc.setTextColor(100);
  doc.text(`Generado el ${new Date().toLocaleDateString('es-ES')} · ${seleccionadas.length} vacantes`, 14, 21);

  autoTable(doc, {
    startY: 26,
    head: [['#', 'Vacante', 'Centro', 'Municipio', 'Provincia', 'Especialidad', 'Jornada', 'Km']],
    body: seleccionadas.map((v, index) => [
      String(index + 1),
      v.codigoVacante,
      v.nombreCentro,
      v.municipio,
      v.provincia,
      `${v.especialidadCodigo} - ${v.especialidadNombre}`,
      v.jornada,
      v.distancia ? v.distancia.distanciaKm.toFixed(1) : '—',
    ]),
    styles: { fontSize: 8 },
    headStyles: { fillColor: [37, 99, 235] },
  });

  doc.save('mis-preferencias.pdf');
}
