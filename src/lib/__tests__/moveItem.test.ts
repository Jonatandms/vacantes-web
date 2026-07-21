import { describe, expect, it } from 'vitest';
import { moveItem } from '../moveItem';

describe('moveItem', () => {
  it('mueve un elemento hacia adelante desplazando los intermedios (no intercambia)', () => {
    const arr = ['a', 'b', 'c', 'd', 'e'];
    // mover 'e' (índice 4) a la posición del índice 1
    expect(moveItem(arr, 4, 1)).toEqual(['a', 'e', 'b', 'c', 'd']);
  });

  it('mueve un elemento hacia atrás desplazando los intermedios', () => {
    const arr = ['a', 'b', 'c', 'd', 'e'];
    // mover 'a' (índice 0) a la posición del índice 3
    expect(moveItem(arr, 0, 3)).toEqual(['b', 'c', 'd', 'a', 'e']);
  });

  it('no muta el array original', () => {
    const arr = ['a', 'b', 'c'];
    moveItem(arr, 0, 2);
    expect(arr).toEqual(['a', 'b', 'c']);
  });

  it('mover a la misma posición no cambia el orden', () => {
    const arr = ['a', 'b', 'c'];
    expect(moveItem(arr, 1, 1)).toEqual(['a', 'b', 'c']);
  });
});
