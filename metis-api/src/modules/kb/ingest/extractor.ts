import { PDFParse } from 'pdf-parse'
import { parse as parseHtml } from 'node-html-parser'

export type TextSource =
  | { type: 'text'; content: string }
  | { type: 'pdf'; buffer: Buffer }
  | { type: 'url'; url: string }

export async function extractText(source: TextSource): Promise<string> {
  switch (source.type) {
    case 'text':
      return source.content

    case 'pdf': {
      try {
        const parser = new PDFParse({ data: new Uint8Array(source.buffer) })
        const result = await parser.getText()
        return result.text
      } catch (err) {
        throw new Error(`Failed to parse PDF: ${err instanceof Error ? err.message : String(err)}`)
      }
    }

    case 'url': {
      const parsed = new URL(source.url)
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
        throw new Error(`Unsupported URL protocol: ${parsed.protocol}`)
      }
      const res = await fetch(source.url)
      if (!res.ok) throw new Error(`Failed to fetch URL ${source.url}: ${res.status}`)
      const html = await res.text()
      const root = parseHtml(html)
      root.querySelectorAll('script, style, nav, header, footer').forEach(el => el.remove())
      return root.text.replace(/\s+/g, ' ').trim()
    }
  }
}
