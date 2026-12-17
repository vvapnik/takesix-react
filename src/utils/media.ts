// Media in a block's text (`details`): a line that holds only
// `![caption](url)` shows a video, a picture or a player from a video site,
// chosen by the URL. No React here: the CLI uses it too.

/** What a media line shows. */
export type MediaKind = 'video' | 'image' | 'embed'

/** A media line as written: `![caption](url)`. */
export interface MediaLine {
  caption: string
  url: string
}

/** How a media URL is shown, or why it is not. */
export type MediaTarget =
  | { kind: MediaKind; src: string; local: boolean }
  | { kind: null; reason: 'unsafe' | 'unknown' }

// A whole line, `![caption](url)` or `![caption](<url with spaces>)`
const MEDIA_LINE = /^\s*!\[([^\]]*)\]\((?:<([^>]+)>|([^)\s]+))\)\s*$/

const VIDEO_EXT = /\.(mp4|m4v|webm|ogv|mov)$/i
const IMAGE_EXT = /\.(png|jpe?g|gif|webp|avif|svg)$/i
const DATA_VIDEO = /^data:video\/[\w.+-]+;base64,/i
const DATA_IMAGE = /^data:image\/(png|jpeg|gif|webp|avif|svg\+xml);base64,/i
const SCHEME = /^[a-z][a-z0-9+.-]*:/i

/** The media line in `line`, or null when the line is something else. */
export function parseMediaLine(line: string): MediaLine | null {
  const m = MEDIA_LINE.exec(line)
  if (!m) return null
  return { caption: m[1]!.trim(), url: (m[2] ?? m[3]!).trim() }
}

/** A path relative to the document (`./media/demo.mp4`, `media/demo.mp4`, `/media/demo.mp4`). */
export function isRelativeUrl(url: string): boolean {
  return !SCHEME.test(url) && !url.startsWith('//')
}

/** The URL's path without query and fragment, for its extension. */
function pathOf(url: string): string {
  return url.replace(/[?#].*$/, '')
}

/** Seconds from YouTube's `t`: `90`, `90s` or `1h2m3s`. */
function seconds(t: string | null): number | undefined {
  if (!t) return undefined
  if (/^\d+s?$/.test(t)) return parseInt(t, 10)
  const m = /^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?$/.exec(t)
  if (!m || !t) return undefined
  return (Number(m[1] ?? 0) * 3600) + (Number(m[2] ?? 0) * 60) + Number(m[3] ?? 0)
}

const ID = /^[\w-]+$/

/** The player page of a video on YouTube, Vimeo or Loom, or null for other URLs. */
export function embedUrl(url: string): string | null {
  let u: URL
  try { u = new URL(url) } catch { return null }
  if (u.protocol !== 'https:') return null
  const host = u.hostname.replace(/^(www\.|m\.)/, '')
  const parts = u.pathname.split('/').filter(Boolean)
  if (host === 'youtube.com' || host === 'youtu.be' || host === 'youtube-nocookie.com') {
    let id: string | undefined
    if (host === 'youtu.be') id = parts[0]
    else if (parts[0] === 'watch') id = u.searchParams.get('v') ?? undefined
    else if (parts[0] === 'embed' || parts[0] === 'shorts' || parts[0] === 'live') id = parts[1]
    if (!id || !ID.test(id)) return null
    const start = seconds(u.searchParams.get('t') ?? u.searchParams.get('start'))
    // The privacy-enhanced player: no cookies until the reader plays the video
    return `https://www.youtube-nocookie.com/embed/${id}${start ? `?start=${start}` : ''}`
  }
  if (host === 'vimeo.com' || host === 'player.vimeo.com') {
    const id = parts[0] === 'video' ? parts[1] : parts[0]
    if (!id || !/^\d+$/.test(id)) return null
    // Do not track: no cookies or analytics for the reader
    return `https://player.vimeo.com/video/${id}?dnt=1`
  }
  if (host === 'loom.com') {
    const id = parts[1]
    if ((parts[0] !== 'share' && parts[0] !== 'embed') || !id || !ID.test(id)) return null
    return `https://www.loom.com/embed/${id}`
  }
  return null
}

/**
 * How a media URL is shown. Allowed: `https:` URLs, paths relative to the
 * document, and `data:` URLs of a video or an image (what
 * `takesix build --inline-media` writes). Everything else is unsafe; an
 * allowed URL that is neither a known file type nor a video site is unknown.
 */
export function mediaTarget(url: string): MediaTarget {
  if (DATA_VIDEO.test(url)) return { kind: 'video', src: url, local: false }
  if (DATA_IMAGE.test(url)) return { kind: 'image', src: url, local: false }
  const relative = isRelativeUrl(url)
  if (!relative && !/^https:\/\//i.test(url)) return { kind: null, reason: 'unsafe' }
  if (!relative) {
    const embed = embedUrl(url)
    if (embed) return { kind: 'embed', src: embed, local: false }
  }
  const path = pathOf(url)
  if (VIDEO_EXT.test(path)) return { kind: 'video', src: url, local: relative }
  if (IMAGE_EXT.test(path)) return { kind: 'image', src: url, local: relative }
  return { kind: null, reason: 'unknown' }
}

/** The address to load: a relative path resolved against `base` (the document's URL) when there is one. */
export function resolveMediaUrl(src: string, base: string | undefined): string {
  if (!base || !isRelativeUrl(src)) return src
  try { return new URL(src, base).href } catch { return src }
}

/** The file a relative media URL names: without query and fragment, percent-decoded. */
export function mediaFilePath(url: string): string {
  const path = pathOf(url)
  try { return decodeURIComponent(path) } catch { return path }
}

/**
 * Calls `fn` for every media line of a Markdown text (outside code blocks)
 * and puts the URL it returns in place of the old one. Returns the new text.
 */
export function mapMedia(text: string, fn: (media: MediaLine) => string): string {
  let fenced = false
  return text.split('\n').map(line => {
    if (line.startsWith('```')) { fenced = !fenced; return line }
    if (fenced) return line
    const media = parseMediaLine(line)
    if (!media) return line
    const url = fn(media)
    if (url === media.url) return line
    return `![${media.caption}](${/[\s()<>]/.test(url) ? `<${url}>` : url})`
  }).join('\n')
}

/** The media lines of a Markdown text, outside code blocks. */
export function mediaLines(text: string): MediaLine[] {
  const out: MediaLine[] = []
  mapMedia(text, media => { out.push(media); return media.url })
  return out
}
