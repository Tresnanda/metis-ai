import { describe, it, expect, vi, beforeEach } from 'vitest'
import { runAPIStep } from './api.step.js'
import type { StepContext } from '../../../types.js'

const ctx: StepContext = {
  steps: { prev: { id: 'fan-123' } },
  secrets: { WEBHOOK_SECRET: 'secret-abc' },
  params: {}
}

describe('runAPIStep', () => {
  beforeEach(() => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ success: true }),
      text: async () => '{"success":true}'
    })
  })

  it('calls the URL with interpolated headers and body', async () => {
    await runAPIStep({
      url: 'https://api.example.com/notify',
      method: 'POST',
      headers: { 'X-Secret': '{{secrets.WEBHOOK_SECRET}}' },
      body: { fan_id: '{{steps.prev.id}}' }
    }, ctx)

    expect(global.fetch).toHaveBeenCalledWith(
      'https://api.example.com/notify',
      expect.objectContaining({
        method: 'POST',
        headers: expect.objectContaining({ 'X-Secret': 'secret-abc' }),
        body: JSON.stringify({ fan_id: 'fan-123' })
      })
    )
  })

  it('returns parsed JSON response', async () => {
    const result = await runAPIStep({ url: 'https://api.example.com', method: 'GET' }, ctx)
    expect(result.data).toEqual({ success: true })
    expect(result.status).toBe(200)
  })

  it('throws on non-ok response', async () => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: false, status: 500, text: async () => 'Server error'
    })
    await expect(
      runAPIStep({ url: 'https://api.example.com', method: 'GET' }, ctx)
    ).rejects.toThrow('API step failed 500')
  })
})
