import { describe, expect, it } from 'vitest'
import { embedUrl, mapMedia, mediaLines, mediaTarget, parseMediaLine, resolveMediaUrl } from './media.js'

describe('parseMediaLine', () => {
  it('reads a line of its own', () => {
    expect(parseMediaLine('![Demo](./media/demo.mp4)')).toEqual({ caption: 'Demo', url: './media/demo.mp4' })
    expect(parseMediaLine('  ![](<media/my demo.mp4>)  ')).toEqual({ caption: '', url: 'media/my demo.mp4' })
  })

  it('ignores media inside other text', () => {
    expect(parseMediaLine('See ![Demo](demo.mp4)')).toBeNull()
    expect(parseMediaLine('[Demo](demo.mp4)')).toBeNull()
  })
})

describe('mediaTarget', () => {
  it('tells videos and pictures by the extension', () => {
    expect(mediaTarget('./media/demo.mp4')).toEqual({ kind: 'video', src: './media/demo.mp4', local: true })
    expect(mediaTarget('https://cdn.example.com/a.webm?x=1')).toEqual({ kind: 'video', src: 'https://cdn.example.com/a.webm?x=1', local: false })
    expect(mediaTarget('shots/board.PNG')).toMatchObject({ kind: 'image', local: true })
    expect(mediaTarget('/media/board.svg')).toMatchObject({ kind: 'image', local: true })
  })

  it('plays video sites in their player', () => {
    expect(mediaTarget('https://youtu.be/dQw4w9WgXcQ?t=1m30s')).toEqual({ kind: 'embed', src: 'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?start=90', local: false })
    expect(embedUrl('https://www.youtube.com/watch?v=dQw4w9WgXcQ')).toBe('https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ')
    expect(embedUrl('https://vimeo.com/76979871')).toBe('https://player.vimeo.com/video/76979871?dnt=1')
    expect(embedUrl('https://www.loom.com/share/abc123')).toBe('https://www.loom.com/embed/abc123')
    expect(embedUrl('https://example.com/watch?v=x')).toBeNull()
  })

  it('accepts data URLs of videos and pictures only', () => {
    expect(mediaTarget('data:video/mp4;base64,AAAA')).toMatchObject({ kind: 'video', local: false })
    expect(mediaTarget('data:image/png;base64,AAAA')).toMatchObject({ kind: 'image' })
    expect(mediaTarget('data:text/html;base64,AAAA')).toEqual({ kind: null, reason: 'unsafe' })
  })

  it('refuses other schemes and plain http', () => {
    expect(mediaTarget('javascript:alert(1)//.mp4')).toEqual({ kind: null, reason: 'unsafe' })
    expect(mediaTarget('http://example.com/a.mp4')).toEqual({ kind: null, reason: 'unsafe' })
    expect(mediaTarget('//example.com/a.mp4')).toEqual({ kind: null, reason: 'unsafe' })
    expect(mediaTarget('https://example.com/page')).toEqual({ kind: null, reason: 'unknown' })
  })
})

describe('resolveMediaUrl', () => {
  it('resolves relative paths against the document', () => {
    expect(resolveMediaUrl('./media/a.mp4', 'https://x.dev/docs/plan.takesix.json')).toBe('https://x.dev/docs/media/a.mp4')
    expect(resolveMediaUrl('./media/a.mp4', undefined)).toBe('./media/a.mp4')
    expect(resolveMediaUrl('https://y.dev/a.mp4', 'https://x.dev/')).toBe('https://y.dev/a.mp4')
  })
})

describe('mapMedia', () => {
  it('rewrites media lines outside code blocks', () => {
    const text = 'Intro\n![A](a.mp4)\n```\n![B](b.mp4)\n```'
    expect(mediaLines(text)).toEqual([{ caption: 'A', url: 'a.mp4' }])
    expect(mapMedia(text, m => `media/${m.url}`)).toBe('Intro\n![A](media/a.mp4)\n```\n![B](b.mp4)\n```')
    expect(mapMedia('![A](a.mp4)', () => 'my a.mp4')).toBe('![A](<my a.mp4>)')
  })
})
