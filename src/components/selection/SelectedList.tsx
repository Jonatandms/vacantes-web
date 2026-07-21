import { DndContext, PointerSensor, closestCenter, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core';
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { useVacantesSeleccionadas } from '../../store/selectors';
import { useVacantesStore } from '../../store/useVacantesStore';
import { SelectedListItem } from './SelectedListItem';
import styles from './SelectedList.module.css';

export function SelectedList() {
  const seleccionadas = useVacantesSeleccionadas();
  const selectedOrder = useVacantesStore((s) => s.selectedOrder);
  const reorderSelected = useVacantesStore((s) => s.reorderSelected);
  const deselectVacante = useVacantesStore((s) => s.deselectVacante);
  const reorderByManualPosition = useVacantesStore((s) => s.reorderByManualPosition);

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }));

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const from = selectedOrder.indexOf(String(active.id));
    const to = selectedOrder.indexOf(String(over.id));
    if (from === -1 || to === -1) return;
    reorderSelected(from, to);
  };

  if (seleccionadas.length === 0) {
    return <p className={styles.empty}>Todavía no has elegido ninguna vacante. Usa "Elegir" en la tabla.</p>;
  }

  return (
    <div className={styles.wrapper}>
      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
        <SortableContext items={selectedOrder} strategy={verticalListSortingStrategy}>
          <ol className={styles.list}>
            {seleccionadas.map((v, index) => (
              <SelectedListItem
                key={v.id}
                vacante={v}
                position={index + 1}
                total={seleccionadas.length}
                onRemove={() => deselectVacante(v.id)}
                onSetPosition={(pos) => reorderByManualPosition(v.id, pos)}
              />
            ))}
          </ol>
        </SortableContext>
      </DndContext>
    </div>
  );
}
