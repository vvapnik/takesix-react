import { useLayoutEffect, useRef, type RefObject } from 'react'
import { panOf, revealOffset } from '../pan.js'

/**
 * Where a level that scrolls at phone width (see pan.ts) starts: a new level
 * at its beginning. Call before the zoom animation, which measures the screen.
 */
export function usePanStart(
  viewerRef: RefObject<HTMLDivElement | null>,
  gridAreaRef: RefObject<HTMLDivElement | null>,
  layoutKey: number,
): void {
  useLayoutEffect(() => {
    const pan = panOf(gridAreaRef.current)
    if (!pan) return
    pan.scrollLeft = 0
    const root = viewerRef.current?.parentElement
    if (root) root.scrollTop = 0
  }, [viewerRef, gridAreaRef, layoutKey])
}

/**
 * Scrolls such a level to a card: the one a link or a journey step points at,
 * or the one the reader comes back from. Only TakeSix itself scrolls, never
 * the page around it. Call after the fit zoom, which gives the level its height.
 */
export function usePanReveal(
  viewerRef: RefObject<HTMLDivElement | null>,
  gridAreaRef: RefObject<HTMLDivElement | null>,
  cardEls: RefObject<Map<string, HTMLDivElement>>,
  layoutKey: number,
  path: string[],
  highlight: string | null,
): void {
  const last = useRef({ layoutKey, path })

  useLayoutEffect(() => {
    const before = last.current
    last.current = { layoutKey, path }
    const pan = panOf(gridAreaRef.current)
    const root = viewerRef.current?.parentElement
    const card = cardEls.current.get(highlight ?? before.path[path.length] ?? '')
    if (!pan || !root || !card) return
    const c = card.getBoundingClientRect()
    const p = pan.getBoundingClientRect()
    const r = root.getBoundingClientRect()
    // The journey controls lie over the bottom padding
    const view = root.clientHeight - (parseFloat(getComputedStyle(root).paddingBottom) || 0)
    const left = revealOffset(c.left - p.left + pan.scrollLeft, c.width, pan.clientWidth, pan.scrollLeft)
    const top = revealOffset(c.top - r.top + root.scrollTop, c.height, view, root.scrollTop)
    // On the level already shown the move is seen; a new level opens in place
    const smooth = before.layoutKey === layoutKey && !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    const behavior = smooth ? 'smooth' : 'auto'
    pan.scrollTo({ left, behavior })
    root.scrollTo({ top, behavior })
    // The path changes only together with layoutKey
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [layoutKey, highlight])
}
