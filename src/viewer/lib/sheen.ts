/** The latest pointer place of each tile that has a frame waiting, so a burst of pointer events writes the tile once per frame. */
const waiting = new WeakMap<HTMLElement, { x: number; y: number }>();

interface SheenMove {
  currentTarget: HTMLElement;
  clientX: number;
  clientY: number;
  pointerType?: string;
}

/**
 * Follows the pointer over one tile: writes the pointer's place inside the tile to `--mx` and `--my` on that tile alone (a custom
 * property set on a parent would restyle every tile below it), once per animation frame. A finger has no hover, so touch writes nothing.
 */
export function followPointer(event: SheenMove, requestFrame: (callback: () => void) => number = (callback) => requestAnimationFrame(callback)): void {
  if (event.pointerType === 'touch') return;
  const tile = event.currentTarget;
  const place = { x: event.clientX, y: event.clientY };
  if (waiting.has(tile)) {
    waiting.set(tile, place);
    return;
  }
  waiting.set(tile, place);
  requestFrame(() => {
    const latest = waiting.get(tile)!;
    waiting.delete(tile);
    const rect = tile.getBoundingClientRect();
    tile.style.setProperty('--mx', `${latest.x - rect.left}px`);
    tile.style.setProperty('--my', `${latest.y - rect.top}px`);
  });
}
