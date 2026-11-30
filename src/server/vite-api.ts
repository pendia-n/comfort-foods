import type { Plugin } from 'vite'
import app from './app'

export function honoDevApi(): Plugin {
  return {
    name: 'toastworks-hono-dev-api',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        if (!req.url?.startsWith('/api/')) return next()
        try {
          const url = new URL(req.url, `http://${req.headers.host ?? 'localhost'}`)
          const headers = new Headers()
          for (const [key, value] of Object.entries(req.headers)) {
            if (value !== undefined) headers.set(key, Array.isArray(value) ? value.join(', ') : value)
          }
          const method = req.method ?? 'GET'
          let body: Uint8Array | undefined
          if (method !== 'GET' && method !== 'HEAD') {
            const chunks: Uint8Array[] = []
            for await (const chunk of req) chunks.push(typeof chunk === 'string' ? new TextEncoder().encode(chunk) : new Uint8Array(chunk))
            const size = chunks.reduce((sum, chunk) => sum + chunk.byteLength, 0)
            body = new Uint8Array(size)
            let offset = 0
            for (const chunk of chunks) { body.set(chunk, offset); offset += chunk.byteLength }
          }
          const request = new Request(url, { method, headers, body, ...(body ? { duplex: 'half' } : {}) } as RequestInit)
          const response = await app.fetch(request)
          res.statusCode = response.status
          response.headers.forEach((value, key) => res.setHeader(key, value))
          res.end(Buffer.from(await response.arrayBuffer()))
        } catch (error) {
          next(error instanceof Error ? error : new Error(String(error)))
        }
      })
    },
  }
}
