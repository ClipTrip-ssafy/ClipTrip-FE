import { http } from './client'
import type { CallUpdate } from './types'

// EventSource cannot attach the bearer token. Use the same authenticated client as REST.
export async function streamCall(id: string, callId: string, signal: AbortSignal, update: (data: CallUpdate) => void) {
  const { data } = await http.get<ReadableStream<Uint8Array>>(
    `/reservations/${id}/calls/${callId}/events`,
    { adapter: 'fetch', responseType: 'stream', headers: { Accept: 'text/event-stream' }, timeout: 0, signal },
  )
  const reader = data.getReader()
  const decoder = new TextDecoder()
  let buffer = ''
  try {
    while (!signal.aborted) {
      const { value, done } = await reader.read()
      if (done || signal.aborted) break
      buffer += decoder.decode(value, { stream: true })
      const frames = buffer.split(/\r?\n\r?\n/)
      buffer = frames.pop() ?? ''
      for (const frame of frames) {
        const lines = frame.split(/\r?\n/)
        if (!lines.some(line => /^event: *call$/.test(line))) continue
        const payload = lines.filter(line => line.startsWith('data:')).map(line => line.slice(5)).join('\n')
        const event: CallUpdate = JSON.parse(payload)
        if (event.reservationId === id && event.call.callId === callId) update(event)
      }
    }
  } finally {
    await reader.cancel().catch(() => {})
  }
}
