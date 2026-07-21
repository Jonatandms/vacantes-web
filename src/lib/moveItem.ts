/** Mueve el elemento en `from` a la posición `to`, desplazando el resto (no intercambia). */
export function moveItem<T>(arr: readonly T[], from: number, to: number): T[] {
  const next = [...arr];
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
}
