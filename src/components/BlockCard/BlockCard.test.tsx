import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { Block } from '@takesix/core'
import type { ComponentProps } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { BlockCard } from './index.js'

const block: Block = { id: 'web', title: 'Web app', description: 'Frontend', at: 'A1:C2', children: [] }

function setup(props: Partial<ComponentProps<typeof BlockCard>> = {}) {
  const all: ComponentProps<typeof BlockCard> = {
    block, area: { col: 0, row: 0, width: 3, height: 2 }, editing: false,
    onRename: vi.fn(), onDescribe: vi.fn(), onOpenShapes: vi.fn(), onDelete: vi.fn(),
    onAddChild: vi.fn(), onAddText: vi.fn(), onDrillIn: vi.fn(),
    connectingFrom: null, canLinkTo: false, isConnected: false,
    onStartConnect: vi.fn(), onConnectTarget: vi.fn(), onRegisterEl: vi.fn(),
    isDragged: false, isDropTarget: false, onDragStartBlock: vi.fn(), onDragEndBlock: vi.fn(),
    onNudge: vi.fn(), selectable: false, selected: false, onToggleSelect: vi.fn(),
    cellAt: () => null, canPlace: () => true, onPlace: vi.fn(),
    ...props,
  }
  const { container } = render(<BlockCard {...all} />)
  return { props: all, card: container.querySelector<HTMLElement>('[data-block-id="web"]')! }
}

describe('BlockCard', () => {
  it('shows the title and description and its place', () => {
    const { card } = setup()
    expect(screen.getByText('Web app')).toBeInTheDocument()
    expect(screen.getByText('Frontend')).toBeInTheDocument()
    expect(card.dataset.at).toBe('A1:C2')
  })

  it('colours the card by its tone, a theme token or a colour of its own', () => {
    expect(setup({ block: { ...block, tone: 'danger' } }).card.style.getPropertyValue('--ts-tone')).toBe('var(--ts-tone-danger)')
  })

  it('draws a colour of its own, and neutral or unknown tones as a plain card', () => {
    const own = setup({ block: { ...block, tone: '#7a5af8' } }).card
    expect(own.dataset.tone).toBe('#7a5af8')
    expect(own.style.getPropertyValue('--ts-tone')).toBe('#7a5af8')
    for (const tone of ['neutral', 'pink', '#12345'] as const) {
      const { card } = setup({ block: { ...block, tone: tone as never } })
      expect(card.dataset.tone).toBeUndefined()
      cleanup()
    }
  })

  describe('with a figure', () => {
    const figure = "<svg viewBox='0 0 16 10'><rect width='16' height='10'/></svg>"
    const small = { col: 0, row: 0, width: 1, height: 2 }

    it('shows the drawing as an image, with the title and what is inside as its caption', () => {
      const { card } = setup({ block: { ...block, icon: '🖥', figure, details: 'Text', children: undefined } })
      expect(card.dataset.figure).toBe('captioned')
      const src = decodeURIComponent(card.querySelector('img')!.getAttribute('src')!)
      expect(src).toMatch(/^data:image\/svg\+xml.*<svg xmlns="http:\/\/www.w3.org\/2000\/svg" viewBox='0 0 16 10'>/)
      expect(screen.getByRole('heading', { name: 'Web app' })).toBeInTheDocument()
      expect(card).toHaveTextContent('🖥')
      expect(screen.getByRole('button', { name: 'Read Web app' })).toBeInTheDocument()
      expect(card.title).toBe('Web app · Frontend')
    })

    it('shows the drawing alone on a small card, its title in the tooltip and for screen readers', () => {
      const { card } = setup({ block: { ...block, icon: '🖥', figure }, area: small })
      expect(card.dataset.figure).toBe('bare')
      expect(card.dataset.iconOnly).toBeUndefined()
      expect(card.title).toBe('Web app · Frontend')
      expect(screen.getByRole('heading', { name: 'Web app' })).toBeInTheDocument()
      cleanup()
      expect(setup({ block: { ...block, figure }, area: { ...small, width: 6, height: 1 } }).card.dataset.figure).toBe('bare')
    })

    it('knows the proportions of the drawing, for rows as tall as their content', () => {
      const height = (svg: string) => {
        const { card } = setup({ block: { ...block, figure: svg } })
        const value = card.querySelector('img')!.parentElement!.style.getPropertyValue('--ts-figure-height')
        cleanup()
        return value
      }
      expect(height(figure)).toBe('62.5%')
      expect(height('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0,0,440,84"/>')).toBe('19.1%')
      expect(height('<svg width="10"/>')).toBe('')
      expect(height("<svg viewBox='0 0 0 10'/>")).toBe('')
    })

    it('opens on a click on the drawing', async () => {
      const { props, card } = setup({ block: { ...block, figure, details: 'Text', children: undefined }, area: small })
      await userEvent.click(card.querySelector('img')!)
      expect(props.onDrillIn).toHaveBeenCalled()
    })

    it('keeps the caption and the controls while editing, also on a small card', async () => {
      const { props, card } = setup({ block: { ...block, figure }, area: small, editing: true })
      expect(card.dataset.figure).toBe('captioned')
      const title = screen.getByRole('heading', { name: 'Web app' })
      title.textContent = 'Site'
      title.focus()
      title.blur()
      expect(props.onRename).toHaveBeenCalledWith('web', 'Site')
      await userEvent.click(screen.getByRole('button', { name: 'Connect from Web app' }))
      expect(props.onStartConnect).toHaveBeenCalledWith('web')
    })

    it('is a plain card whatever its shape, and ignores what is not an SVG', () => {
      expect(setup({ block: { ...block, figure, shape: 'decision' } }).card.dataset.shape).toBeUndefined()
      cleanup()
      const { card } = setup({ block: { ...block, figure: 'https://example.com/a.png' } })
      expect(card.dataset.figure).toBeUndefined()
      expect(card.querySelector('img')).toBeNull()
    })
  })

  it('has no edit controls when reading', () => {
    setup()
    expect(screen.queryByRole('button', { name: 'Delete Web app' })).toBeNull()
  })

  it('deletes the block in edit mode', async () => {
    const { props } = setup({ editing: true })
    await userEvent.click(screen.getByRole('button', { name: 'Delete Web app' }))
    expect(props.onDelete).toHaveBeenCalledWith('web')
  })

  it('offers a link button only with onCopyLink', async () => {
    const onCopyLink = vi.fn(async () => true)
    setup({ onCopyLink })
    await userEvent.click(screen.getByRole('button', { name: 'Copy link to Web app' }))
    expect(onCopyLink).toHaveBeenCalledWith('web')
  })
})
