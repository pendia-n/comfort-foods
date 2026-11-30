import { Hono } from 'hono'
import { rateCook } from '../game/cooking/scoring'
import type { CookingProgress } from '../game/cooking/progress'
import { scoreOtherDish, type OtherProgress } from '../ui/other-dishes'

const app = new Hono()
app.get('/api/health', c => c.json({ ok: true, service: 'toastworks-cooking-api', scoring: 'deterministic-rules-v1' }))
app.post('/api/rate', async c => {
  try {
    const body = await c.req.json() as CookingProgress
    if (!body || body.schema !== 1 || !Number.isInteger(body.currentStep) || body.currentStep < 0 || body.currentStep > 13) {
      return c.json({ error: 'Invalid cooking session.' }, 400)
    }
    return c.json(rateCook(body))
  } catch {
    return c.json({ error: 'Could not read the cooking session.' }, 400)
  }
})
app.post('/api/rate/:dish', async c => {
  try {
    const kind = c.req.param('dish')
    if (kind !== 'coffee' && kind !== 'fruit') return c.json({ error: 'Unknown recipe.' }, 404)
    const body = await c.req.json() as OtherProgress
    if (!body || body.schema !== 1 || body.kind !== kind || !Number.isInteger(body.step) || body.step < 0 || body.step > 7) {
      return c.json({ error: 'Invalid recipe session.' }, 400)
    }
    return c.json(scoreOtherDish(body))
  } catch {
    return c.json({ error: 'Could not read the recipe session.' }, 400)
  }
})

export default app
