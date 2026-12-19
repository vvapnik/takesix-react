import { describe, expect, it } from 'vitest'
import { gridStyle } from './layout.js'

describe('gridStyle', () => {
  it('counts the columns in use, whose width a scrolling phone level keeps', () => {
    const areas = new Map([
      ['a', { col: 0, row: 0, width: 2, height: 2 }],
      ['b', { col: 4, row: 0, width: 2, height: 2 }],
      ['c', { col: 4, row: 3, width: 1, height: 1 }],
    ])
    expect(gridStyle(areas, false)).toMatchObject({ '--ts-used-cols': 4 })
  })
})
