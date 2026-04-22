import { describe, it, expect, vi, beforeEach } from 'vitest'

vi.mock('pdf-parse', () => ({
  PDFParse: vi.fn().mockImplementation(() => ({
    getText: vi.fn().mockResolvedValue({ text: 'extracted pdf text' }),
  })),
}))

vi.mock('node-html-parser', () => ({
  parse: vi.fn().mockReturnValue({
    querySelectorAll: vi.fn().mockReturnValue([{ remove: vi.fn() }]),
    text: 'clean page text',
  }),
}))

import { extractText } from './extractor.js'

describe('extractText', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('returns plain text content directly', async () => {
    const result = await extractText({ type: 'text', content: 'hello world' })
    expect(result).toBe('hello world')
  })

  it('extracts text from PDF buffer', async () => {
    const result = await extractText({ type: 'pdf', buffer: Buffer.from('fake pdf') })
    expect(result).toBe('extracted pdf text')
  })

  it('fetches and strips HTML from URL', async () => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      text: async () => '<html><body><p>clean page text</p></body></html>',
    })

    const result = await extractText({ type: 'url', url: 'https://example.com' })
    expect(result).toBe('clean page text')
    expect(global.fetch).toHaveBeenCalledWith('https://example.com')
  })

  it('throws on failed URL fetch', async () => {
    global.fetch = vi.fn().mockResolvedValue({ ok: false, status: 404 })
    await expect(extractText({ type: 'url', url: 'https://bad.example' })).rejects.toThrow('404')
  })
})
