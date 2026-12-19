import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { TakeSixDocument } from '@takesix/core'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { Viewer, type ViewerActions } from './index.js'

const doc: TakeSixDocument = {
  takesix: '1.0',
  title: 'Shop',
  blocks: [
    { id: 'web', title: 'Web app', at: 'A1:C2' },
    { id: 'api', title: 'API', at: 'D1:F2', children: [{ id: 'auth', title: 'Auth', at: 'A1' }] },
  ],
}

/** Every action is a mock. */
const mockActions = () => new Proxy({}, {
  get: (target: Record<string, unknown>, key: string) => (target[key] ??= vi.fn()),
}) as unknown as ViewerActions

function setup(editing = false, view: { in: string } | null = null) {
  const actions = mockActions()
  const onNavigate = vi.fn()
  render(<Viewer document={doc} editing={editing} actions={actions} typographyTick={0} view={view} onNavigate={onNavigate} />)
  return { actions, onNavigate }
}

describe('Viewer', () => {
  it('shows the top level', () => {
    setup()
    expect(screen.getByText('Web app')).toBeInTheDocument()
    expect(screen.getByText('API')).toBeInTheDocument()
    expect(screen.queryByText('Auth')).toBeNull()
  })

  it('opens the screen it is given', () => {
    setup(false, { in: 'api' })
    expect(screen.getByText('Auth')).toBeInTheDocument()
  })

  it('passes edits to the actions', async () => {
    const { actions } = setup(true)
    await userEvent.click(screen.getByRole('button', { name: 'Delete Web app' }))
    expect(actions.remove).toHaveBeenCalledWith('web')
  })
})

describe('A level with drawings at phone width', () => {
  const figure = "<svg viewBox='0 0 160 96'></svg>"
  const drawn: TakeSixDocument = {
    takesix: '1.3',
    title: 'Shop',
    blocks: [
      { id: 'web', title: 'Web app', at: 'A1:B2', figure },
      { id: 'api', title: 'API', at: 'E1:F2', figure, children: [{ id: 'auth', title: 'Auth', at: 'A1:B2', figure }] },
    ],
    links: [{ from: 'web', to: 'api' }],
  }
  const rect = (left: number, top: number, width: number, height: number) =>
    ({ left, top, width, height, right: left + width, bottom: top + height, x: left, y: top }) as DOMRect

  afterEach(() => { vi.restoreAllMocks(); delete (Element.prototype as { scrollTo?: unknown }).scrollTo })

  /** jsdom has no layout: a 375px screen with "web" on it and "api" off to the right. */
  function setupPhone(view: { in: string } | { at: string } | null = null) {
    Element.prototype.scrollTo = function (this: Element, to?: ScrollToOptions | number) {
      if (typeof to === 'object') { this.scrollLeft = to.left ?? this.scrollLeft; this.scrollTop = to.top ?? this.scrollTop }
    } as Element['scrollTo']
    const style = window.getComputedStyle.bind(window)
    vi.spyOn(window, 'getComputedStyle').mockImplementation((el, pseudo) => {
      const css = style(el, pseudo)
      return el.hasAttribute('data-pan') ? new Proxy(css, { get: (t, k) => (k === 'overflowX' ? 'auto' : Reflect.get(t, k)) }) : css
    })
    vi.spyOn(Element.prototype, 'clientWidth', 'get').mockReturnValue(375)
    vi.spyOn(Element.prototype, 'clientHeight', 'get').mockReturnValue(800)
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
      const shift = document.querySelector('[data-pan]')?.scrollLeft ?? 0
      const left = { web: 40, auth: 40, api: 488 }[this.getAttribute('data-block-id') ?? '']
      return left === undefined ? rect(0, 0, 375, 800) : rect(left - shift, 100, 208, 160)
    })
    const props = { document: drawn, editing: false, actions: mockActions(), typographyTick: 0, onNavigate: vi.fn() }
    const { rerender } = render(<Viewer {...props} view={view} />)
    return {
      pan: () => document.querySelector<HTMLElement>('[data-pan]')!,
      go: (next: { in: string } | { at: string } | null) => rerender(<Viewer {...props} view={next} />),
    }
  }

  it('scrolls only with drawings, and not while editing', () => {
    const on = () => document.querySelector('[data-pan]')!.classList.contains('panOn')
    const props = { actions: mockActions(), typographyTick: 0, view: null, onNavigate: vi.fn() }
    const { rerender } = render(<Viewer {...props} document={doc} editing={false} />)
    expect(on()).toBe(false)
    rerender(<Viewer {...props} document={drawn} editing={false} />)
    expect(on()).toBe(true)
    rerender(<Viewer {...props} document={drawn} editing />)
    expect(on()).toBe(false)
  })

  it('starts at the beginning, or at the block a link points at', () => {
    const { pan, go } = setupPhone()
    expect(pan().scrollLeft).toBe(0)
    go({ at: 'api' })
    // centred: 488 - (375 - 208) / 2
    expect(pan().scrollLeft).toBe(404.5)
  })

  it('routes arrows to cards out of view', () => {
    const { pan, go } = setupPhone()
    const path = () => document.querySelector('[data-link] path')!.getAttribute('d')
    const before = path()
    go({ at: 'api' })
    expect(pan().scrollLeft).toBeGreaterThan(0)
    expect(path()).toBe(before)
  })

  it('opens a block at its beginning', async () => {
    const { pan } = setupPhone({ at: 'api' })
    expect(pan().scrollLeft).toBe(404.5)
    await userEvent.click(document.querySelector('[data-block-id="api"]')!)
    expect(screen.getByText('Auth')).toBeInTheDocument()
    expect(pan().scrollLeft).toBe(0)
  })

  it('comes back to the block that was open', () => {
    const { pan, go } = setupPhone({ in: 'api' })
    expect(pan().scrollLeft).toBe(0)
    go(null)
    expect(screen.getByText('Web app')).toBeInTheDocument()
    expect(pan().scrollLeft).toBe(404.5)
  })
})
