import { existsSync, readFileSync, statSync } from 'node:fs'
import { extname, isAbsolute, relative, resolve } from 'node:path'
import type { Block, TakeSixDocument } from '@takesix/core'
import { mapMedia, mediaFilePath, mediaTarget } from '../utils/media.js'

const MIME: Record<string, string> = {
  '.mp4': 'video/mp4', '.m4v': 'video/mp4', '.webm': 'video/webm', '.ogv': 'video/ogg', '.mov': 'video/quicktime',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif',
  '.webp': 'image/webp', '.avif': 'image/avif', '.svg': 'image/svg+xml',
}

export interface MediaOptions {
  /** Folder of the `.takesix.json`: relative media paths start there. */
  inputDir: string
  /** Folder the HTML page goes to. */
  outDir: string
  /** Put local files up to this many bytes into the page as `data:` URLs; larger ones are copied. */
  inlineLimit?: number
}

export interface MediaBundle {
  /** The document with inlined media in place of their paths. */
  document: TakeSixDocument
  /** Files to copy next to the page: absolute paths. */
  copies: { from: string; to: string }[]
  warnings: string[]
}

/**
 * The local videos and pictures a document's text shows, made to work next
 * to the HTML page: copied there keeping their relative path, or put into the
 * page as `data:` URLs (`inlineLimit`). Missing files, paths outside the
 * folder and links that show nothing are warnings.
 */
export function bundleMedia(doc: TakeSixDocument, options: MediaOptions): MediaBundle {
  const inputDir = resolve(options.inputDir)
  const outDir = resolve(options.outDir)
  const copies = new Map<string, string>()
  const warnings: string[] = []

  const mapBlock = (block: Block): Block => {
    const details = block.details === undefined ? undefined : mapMedia(block.details, ({ url }) => {
      const where = `Block "${block.id}"`
      const target = mediaTarget(url)
      if (target.kind === null) {
        warnings.push(target.reason === 'unsafe'
          ? `${where}: media link not shown (only https:, relative paths and data: video/picture URLs are): ${url}`
          : `${where}: media link is neither a video, a picture nor a video site, shown as a link: ${url}`)
        return url
      }
      if (!target.local) return url
      const path = mediaFilePath(url)
      if (isAbsolute(path)) {
        warnings.push(`${where}: media path from the site root is left as is (use a path relative to the diagram): ${url}`)
        return url
      }
      const file = resolve(inputDir, path)
      if (!existsSync(file) || !statSync(file).isFile()) {
        warnings.push(`${where}: media file not found: ${file}`)
        return url
      }
      const size = statSync(file).size
      if (options.inlineLimit !== undefined) {
        if (size <= options.inlineLimit) {
          const mime = MIME[extname(file).toLowerCase()] ?? 'application/octet-stream'
          return `data:${mime};base64,${readFileSync(file).toString('base64')}`
        }
        warnings.push(`${where}: ${path} is larger than the inline limit (${(size / 1048576).toFixed(1)} MB), copied next to the page instead`)
      }
      if (inputDir === outDir) return url
      const to = resolve(outDir, path)
      if (relative(outDir, to).startsWith('..')) {
        warnings.push(`${where}: ${path} is outside the diagram's folder and is not copied; the page will not find it`)
        return url
      }
      copies.set(to, file)
      return url
    })
    const children = block.children?.map(mapBlock)
    return {
      ...block,
      ...(details !== undefined && { details }),
      ...(children && { children }),
    }
  }

  return {
    document: { ...doc, blocks: doc.blocks.map(mapBlock) },
    copies: [...copies].map(([to, from]) => ({ from, to })),
    warnings,
  }
}
