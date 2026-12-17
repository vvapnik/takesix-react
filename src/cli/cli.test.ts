// @vitest-environment node
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { main, outputPath } from './cli.js'

const dir = mkdtempSync(join(tmpdir(), 'takesix-cli-'))
const valid = JSON.stringify({ takesix: '1.0', title: 'Shop', blocks: [{ id: 'a', title: 'A', at: 'A1' }] })

afterEach(() => vi.restoreAllMocks())

describe('outputPath', () => {
  it('puts the page next to the input, without .takesix.json', () => {
    expect(outputPath('x/shop.takesix.json', [])).toBe(resolve('x/shop.html'))
    expect(outputPath('shop.json', [])).toBe(resolve('shop.html'))
  })
  it('takes -o', () => {
    expect(outputPath('shop.json', ['-o', 'out/a.html'])).toBe(resolve('out/a.html'))
  })
})

describe('takesix build', () => {
  it('writes a self-contained page', () => {
    vi.spyOn(console, 'log').mockImplementation(() => {})
    const file = join(dir, 'shop.takesix.json')
    writeFileSync(file, valid)
    expect(main(['build', file])).toBe(0)
    const html = readFileSync(join(dir, 'shop.html'), 'utf8')
    expect(html).toContain('<title>Shop</title>')
    expect(html).toContain('id="takesix-data"')
  })
  it('refuses an invalid document', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const file = join(dir, 'bad.json')
    writeFileSync(file, '{"takesix":"1.0"}')
    expect(main(['build', file])).toBe(1)
  })
  it('prints usage without a file', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    expect(main(['build'])).toBe(2)
    expect(error.mock.calls[0]![0]).toContain('Usage')
  })
})

describe('takesix build with media', () => {
  const withVideo = (url: string) => JSON.stringify({
    takesix: '1.2', title: 'Demo',
    blocks: [{ id: 'a', title: 'A', at: 'A1', details: `Intro\n\n![Demo](${url})` }],
  })

  it('copies local media next to the page, keeping the path', () => {
    vi.spyOn(console, 'log').mockImplementation(() => {})
    const src = mkdtempSync(join(tmpdir(), 'takesix-media-'))
    mkdirSync(join(src, 'media'))
    writeFileSync(join(src, 'media', 'demo.mp4'), 'video')
    writeFileSync(join(src, 'd.takesix.json'), withVideo('./media/demo.mp4'))
    const out = join(src, 'site', 'd.html')
    expect(main(['build', join(src, 'd.takesix.json'), '-o', out])).toBe(0)
    expect(readFileSync(join(src, 'site', 'media', 'demo.mp4'), 'utf8')).toBe('video')
    expect(readFileSync(out, 'utf8')).toContain('./media/demo.mp4')
  })

  it('puts small media into the page with --inline-media', () => {
    vi.spyOn(console, 'log').mockImplementation(() => {})
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    const src = mkdtempSync(join(tmpdir(), 'takesix-media-'))
    writeFileSync(join(src, 'small.mp4'), 'video')
    writeFileSync(join(src, 'big.png'), Buffer.alloc(2 * 1048576))
    writeFileSync(join(src, 'd.takesix.json'), JSON.stringify({
      takesix: '1.2', title: 'Demo',
      blocks: [{ id: 'a', title: 'A', at: 'A1', details: '![S](small.mp4)\n\n![B](big.png)' }],
    }))
    expect(main(['build', join(src, 'd.takesix.json'), '--inline-media=1'])).toBe(0)
    const html = readFileSync(join(src, 'd.html'), 'utf8')
    expect(html).toContain(`data:video/mp4;base64,${Buffer.from('video').toString('base64')}`)
    expect(html).toContain('big.png')
    expect(error.mock.calls.flat().join('\n')).toContain('larger than the inline limit')
  })

  it('warns about missing files and links that show nothing', () => {
    vi.spyOn(console, 'log').mockImplementation(() => {})
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    const src = mkdtempSync(join(tmpdir(), 'takesix-media-'))
    writeFileSync(join(src, 'd.takesix.json'), JSON.stringify({
      takesix: '1.2', title: 'Demo',
      blocks: [{ id: 'a', title: 'A', at: 'A1', details: '![Gone](gone.mp4)\n\n![Page](https://example.com/page)' }],
    }))
    expect(main(['build', join(src, 'd.takesix.json')])).toBe(0)
    const printed = error.mock.calls.flat().join('\n')
    expect(printed).toContain('media file not found')
    // From validateDocument (@takesix/core 1.3), once
    expect(printed.match(/https:\/\/example\.com\/page/g)).toHaveLength(1)
  })

  it('refuses a bad --inline-media value', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const file = join(dir, 'm.json')
    writeFileSync(file, valid)
    expect(main(['build', file, '--inline-media=lots'])).toBe(2)
  })
})
