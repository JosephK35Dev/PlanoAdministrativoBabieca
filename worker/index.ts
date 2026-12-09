import { authorized, createSession } from '../server/session'
import { queryDb } from '../server/db'

interface Env {
  DATABASE_URL: string
  ACCESS_PASSWORD: string
  SESSION_SECRET: string
  ASSETS: { fetch(request: Request): Promise<Response> }
}

const json = (body: unknown, status=200, headers?: HeadersInit) => Response.json(body, { status, headers })

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url)
    if (url.pathname === '/api/auth' && request.method === 'GET') {
      return json({ authorized: await authorized(request.headers.get('Cookie'), env.SESSION_SECRET) })
    }
    if (url.pathname === '/api/auth' && request.method === 'POST') {
      if (!env.ACCESS_PASSWORD || !env.SESSION_SECRET || env.SESSION_SECRET.length < 32) {
        return json({ error: 'Configuración de acceso incompleta' }, 503)
      }
      try {
        const body = await request.json() as { password?: unknown }
        if (typeof body.password !== 'string' || body.password !== env.ACCESS_PASSWORD) return json({ error: 'Clave incorrecta' }, 401)
        const token = await createSession(env.SESSION_SECRET)
        const secure = new URL(request.url).protocol === 'https:' ? '; Secure' : ''
        return json({ ok: true }, 200, { 'Set-Cookie': `babieca_session=${token}; HttpOnly${secure}; SameSite=Strict; Path=/; Max-Age=28800` })
      } catch { return json({ error: 'No se pudo crear la sesión' }, 500) }
    }
    if (url.pathname === '/api/db') {
      if (request.method !== 'POST') return json({ error: 'Method not allowed' }, 405)
      if (!await authorized(request.headers.get('Cookie'), env.SESSION_SECRET)) return json({ error: 'No autorizado' }, 401)
      try { return json(await queryDb(await request.json(), env.DATABASE_URL)) }
      catch { return json({ error: 'Consulta no válida' }, 400) }
    }
    return env.ASSETS.fetch(request)
  },
}
