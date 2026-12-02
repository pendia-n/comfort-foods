import { DurableObject } from 'cloudflare:workers'
import { gameAuth, gameUser } from './auth'
import { createRun, current, recipes, scoreRun, startAction, moveTool, commitAction, type Dish, type Input, type Run } from '../game/cooking/kitchen-rules'

const game = 'comfort-foods'
const LIMIT = 3
const json = (body: unknown, status = 200) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } })
type Env = { ASSETS: Fetcher; BALAGAN: Fetcher; BALAGAN_WALLET: Fetcher; KITCHENS: DurableObjectNamespace<Kitchen> }
type Saved = { run: Run; credited: boolean; seq: number; abandoned: boolean }

export default {
  async fetch(req: Request, env: Env) {
    const url = new URL(req.url)
    if (url.pathname.startsWith('/auth/')) return await gameAuth(req, env, game) ?? json({}, 404)
    if (url.pathname === '/api/health') return json({ ok: true, game })
    if (!url.pathname.startsWith('/api/')) return env.ASSETS.fetch(req)
    const path = url.pathname.slice(5)
    if (!['session', 'status', 'start', 'begin-action', 'move', 'commit', 'restart'].includes(path)) return json({}, 404)
    const read = path === 'session' || path === 'status'
    if (req.method !== (read ? 'GET' : 'POST')) return json({}, 405)
    if (!read && req.headers.get('Origin') !== url.origin) return json({ error: 'Wrong request origin.' }, 403)
    const user = await gameUser(req, env, game).catch(() => null)
    if (path === 'session') return json({ username: user?.username ?? null })
    if (!user) return json({ error: 'Sign in to Balagan to start a free recipe.' }, 401)
    const day = new Date().toISOString().slice(0, 10)
    const dish = url.searchParams.get('dish')
    if (dish !== 'toast' && dish !== 'fruit' && dish !== 'coffee' && dish !== 'cezve' && dish !== 'steak') return json({ error: 'Choose a recipe.' }, 400)
    const body = read ? {} : await req.json().catch(() => ({}))
    const id = env.KITCHENS.idFromName(user.id + ':' + dish + ':' + day)
    return env.KITCHENS.get(id).fetch('https://kitchen/' + path, {
      method: 'POST', body: JSON.stringify({ dish, uid: user.id, body }),
    })
  },
} satisfies ExportedHandler<Env>

export class Kitchen extends DurableObject<Env> {
  private sql = this.ctx.storage.sql
  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env)
    this.sql.exec('CREATE TABLE IF NOT EXISTS attempts (n INTEGER PRIMARY KEY, uid TEXT NOT NULL, record TEXT NOT NULL)')
  }

  private latest() {
    return this.sql.exec<{ n: number; uid: string; record: string }>('SELECT * FROM attempts ORDER BY n DESC LIMIT 1').toArray()[0]
  }

  private write(n: number, uid: string, record: Saved) {
    this.sql.exec('INSERT OR REPLACE INTO attempts VALUES (?,?,?)', n, uid, JSON.stringify(record))
  }

  async fetch(req: Request) {
    const path = new URL(req.url).pathname.slice(1)
    const { dish, uid, body } = await req.json() as { dish: Dish; uid: string; body: Input & { seq?: number } }
    const now = Date.now()
    const response = this.ctx.storage.transactionSync(() => {
      const row = this.latest()
      let n = row?.n ?? 0
      let saved = row ? JSON.parse(row.record) as Saved : null
      const ended = saved && (saved.abandoned || !current(saved.run))
      if ((path === 'start' && (!saved || ended)) || path === 'restart') {
        if (n >= LIMIT) return json({ error: 'You’ve used today’s three attempts for this dish.' }, 409)
        if (path === 'restart' && saved && !ended) {
          if (body?.seq !== saved.seq) return json({ error: 'Refresh this recipe before starting over.' }, 409)
          saved.abandoned = true
          this.write(n, uid, saved)
        }
        n++
        saved = { run: createRun(crypto.randomUUID(), dish, now, crypto.getRandomValues(new Uint32Array(1))[0]), seq: 0, abandoned: false, credited: false }
        this.write(n, uid, saved)
      } else if (path !== 'start' && path !== 'status') {
        if (!saved || ended || body?.seq !== saved.seq) return json({ error: 'This kitchen state changed. Refresh the recipe.' }, 409)
        const accepted = path === 'begin-action' ? startAction(saved.run, now) : path === 'move' ? moveTool(saved.run, now, body) : commitAction(saved.run, now, body)
        if (!accepted) return json({ error: 'Finish the current action first.' }, 409)
        saved.seq++
        this.write(n, uid, saved)
      }
      return json({ saved, used: n, left: LIMIT - n, now, steps: recipes[dish].length, result: saved ? scoreRun(saved.run) : null })
    })
    if (response.ok) {
      const pendingReward = this.sql.exec<{ record: string }>('SELECT record FROM attempts').toArray().some(row => {
        const record = JSON.parse(row.record) as Saved
        return !record.credited && !record.abandoned && (scoreRun(record.run)?.total ?? 0) > 90
      })
      if (pendingReward) {
        if (await this.ctx.storage.getAlarm() === null) await this.ctx.storage.setAlarm(Date.now() + 100)
      }
    }
    return response
  }

  async alarm() {
    const rows = this.sql.exec<{ n: number; uid: string; record: string }>('SELECT * FROM attempts').toArray()
    let retry = false
    for (const row of rows) {
      const record = JSON.parse(row.record) as Saved
      if (record.credited || record.abandoned || (scoreRun(record.run)?.total ?? 0) <= 90) continue
      const response = await this.env.BALAGAN_WALLET.fetch(new Request('https://wallet.internal/cooking-reward', {
        method: 'POST', body: JSON.stringify({ game, userId: row.uid, runId: record.run.id }),
      })).catch(() => null)
      if (response?.ok) {
        record.credited = true
        this.write(row.n, row.uid, record)
      } else retry = true
    }
    if (retry) await this.ctx.storage.setAlarm(Date.now() + 15000)
  }
}
