import { describe, expect, it } from 'vitest'
import { revealOffset } from './pan.js'

describe('revealOffset', () => {
  it('stays when the card is on screen', () => {
    expect(revealOffset(100, 200, 375, 50)).toBe(50)
  })

  it('centres a card out of view', () => {
    expect(revealOffset(500, 175, 375, 0)).toBe(400)
  })

  it('shows a card larger than the screen from its beginning', () => {
    expect(revealOffset(500, 400, 375, 0)).toBe(500)
  })

  it('never goes before the beginning', () => {
    expect(revealOffset(10, 200, 375, 300)).toBe(0)
  })
})
