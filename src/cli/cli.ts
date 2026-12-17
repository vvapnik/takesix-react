import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { basename, dirname, join, resolve } from 'node:path'
import { formatIssues, parseDocument } from '@takesix/core'
import { standaloneHtml } from '../standalone/index.js'
import { bundleMedia } from './media.js'

const DEFAULT_INLINE_MB = 5

const USAGE = `Usage: takesix build <diagram.json> [-o out.html] [--inline-media[=<MB>]]
  Validates a takesix document and writes one self-contained HTML page:
  it opens as the diagram without a server or network.
  Videos and pictures in the text with a path relative to the diagram
  (![Demo](./media/demo.mp4)) are copied next to the page, keeping the path.
  --inline-media puts them into the page itself instead, each file up to
  <MB> megabytes (default ${DEFAULT_INLINE_MB}); larger ones are still copied.`

/** `--inline-media[=<MB>]` in bytes, undefined without it, NaN for a bad value. */
export function inlineLimit(args: string[]): number | undefined {
  const arg = args.find(a => a === '--inline-media' || a.startsWith('--inline-media='))
  if (!arg) return undefined
  const mb = arg.includes('=') ? Number(arg.slice(arg.indexOf('=') + 1)) : DEFAULT_INLINE_MB
  return mb >= 0 ? Math.round(mb * 1048576) : NaN
}

/** Output path: -o, or the input next to itself with .html instead of (.takesix).json. */
export function outputPath(file: string, args: string[]): string {
  const o = args.indexOf('-o')
  if (o >= 0 && args[o + 1]) return resolve(args[o + 1]!)
  return resolve(join(dirname(file), basename(file).replace(/(\.takesix)?\.json$/i, '') + '.html'))
}

export function main(argv: string[]): number {
  const [command, file, ...rest] = argv
  if (command !== 'build' || !file) {
    console.error(USAGE)
    return 2
  }
  let text: string
  try {
    text = readFileSync(file, 'utf8')
  } catch (e) {
    console.error(`Cannot read ${file}: ${(e as Error).message}`)
    return 2
  }
  const result = parseDocument(text)
  if (!result.ok) {
    console.error(`${file}: invalid takesix document:`)
    console.error(formatIssues(result.issues))
    return 1
  }
  if (result.issues.length) console.error(formatIssues(result.issues))
  const limit = inlineLimit(rest)
  if (Number.isNaN(limit)) {
    console.error('--inline-media=<MB> takes a number of megabytes, e.g. --inline-media=2')
    return 2
  }
  const out = outputPath(file, rest)
  const media = bundleMedia(result.document, { inputDir: dirname(resolve(file)), outDir: dirname(out), inlineLimit: limit })
  for (const warning of media.warnings) console.error(`Warning: ${warning}`)
  mkdirSync(dirname(out), { recursive: true })
  for (const { from, to } of media.copies) {
    mkdirSync(dirname(to), { recursive: true })
    copyFileSync(from, to)
  }
  writeFileSync(out, standaloneHtml(media.document))
  console.log(`Wrote ${out}${media.copies.length ? ` and ${media.copies.length} media file${media.copies.length > 1 ? 's' : ''} next to it` : ''}`)
  return 0
}
