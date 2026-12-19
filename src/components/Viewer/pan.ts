/**
 * A level with drawings at phone width keeps its layout at a readable size and
 * scrolls sideways inside its area, by its `.pan` element (Viewer.module.css).
 */

/** The element a level scrolls sideways in, or null while its layout fits the screen. */
export function panOf(area: HTMLElement | null): HTMLElement | null {
  const pan = area?.querySelector<HTMLElement>(':scope > [data-pan]')
  return pan && getComputedStyle(pan).overflowX === 'auto' ? pan : null
}

/**
 * Scroll offset that shows a card of `size` at `start` (from the beginning of
 * the content): unchanged when all of it is on screen already, else centred,
 * or from its beginning when it is larger than the screen.
 */
export function revealOffset(start: number, size: number, view: number, current: number): number {
  if (start >= current && start + size <= current + view) return current
  return Math.max(0, size >= view ? start : start - (view - size) / 2)
}
