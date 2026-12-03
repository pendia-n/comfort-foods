export type Dish = 'toast' | 'fruit' | 'coffee' | 'cezve' | 'steak'
type Action = 'prompt' | 'aim' | 'amount' | 'timer' | 'heat' | 'stir' | 'spread' | 'brew' | 'arrange' | 'hold' | 'grind' | 'choice' | 'pour' | 'foam'
type Step = { id: string; title: string; action: Action; target?: number; limit?: number; tolerance?: number; unit?: string; group?: number }
type Measure = { id: string; title: string; amount: number; score: number; spill?: number; choice?: string; points?: number[][]; doneness?: number }
export type Input = { observedAt?: number; choice?: string; point?: number[]; flow?: number }
export type Run = {
  id: string; dish: Dish; startedAt: number; index: number; started: number | null; nonce: number;
  measures: Measure[]; points: number[][]; flow: number; sampledAt: number;
  activeSeconds?: number; steakRestAt?: number; foamHeight?: number; foamPeak?: number;
  volume: number; overflow: number; wet: number[]; flowDeviation: number; failed: string | null;
}
const make = (id: string, title: string, action: Action, target?: number, limit?: number, tolerance?: number, unit?: string, group?: number): Step =>
  ({ id, title, action, target, limit, tolerance, unit, group })
const copies = (count: number, id: string, title: string, action: Action, target: number, limit: number, tolerance: number, unit: string, group: number) =>
  Array.from({ length: count }, (_, i) => make(id + (i + 1), title + ' ' + (i + 1) + ' of ' + count, action, target, limit, tolerance, unit, group))
const amount = (id: string, title: string, grams: number, group: number) => make(id, title, 'amount', grams, grams * 2, grams * .65, 'g', group)
const timer = (id: string, title: string, time: number, group: number) => make(id, title, 'timer', time, time * 2, Math.max(2, time * .24), 's', group)
const prompt = (id: string, title: string, group: number) => make(id, title, 'prompt', undefined, undefined, undefined, '', group)
const slice = (n: number, id: string, title: string, group: number) => copies(n, id, title, 'aim', .5, 1, .40, '', group)
export const recipes: Record<Dish, Step[]> = {
  toast: [
    ...copies(4, 'cheese', 'Slice cheese', 'aim', .5, 1, .23, '', 1),
    make('pan-butter', 'Butter the cold pan', 'amount', 7, 15, 7, 'g', 2),
    make('natto-open', 'Peel open the natto packet', 'prompt', undefined, undefined, undefined, '', 3),
    ...copies(4, 'mustard', 'Press a quarter of the mustard packet', 'aim', .5, 1, .42, '', 3),
    make('natto-stir', 'Stir natto with chopsticks', 'stir', 60, 120, 40, 's', 4),
    ...copies(3, 'egg', 'Crack egg', 'aim', .58, 1, .34, '', 5),
    make('heat-level', 'Choose the stove heat', 'heat', undefined, undefined, undefined, '', 6),
    make('stir-eggs', 'Stir eggs and butter', 'stir', 12, 40, 10, 's', 6),
    ...copies(2, 'yolk', 'Break yolk', 'aim', .56, 1, .38, '', 7),
    make('heat-phase', 'Stir the eggs over the heat', 'stir', 30, 100, 30, 's', 8),
    make('rest-phase', 'Fold the eggs away from the heat', 'stir', 30, 100, 30, 's', 8),
    make('salt', 'Shake salt over the eggs', 'amount', 2, 4.5, 2, 'g', 9),
    make('finish-eggs', 'Finish stirring the scramble', 'stir', 8, 24, 8, 's', 10),
    ...copies(2, 'spread', 'Spread butter from end to end', 'spread', .8, 1, .6, '', 11),
    make('layer-cheese', 'Layer the cheese on the toast', 'prompt', undefined, undefined, undefined, '', 11),
    make('top-natto', 'Pour the natto onto the cheese', 'aim', .5, 1, .48, '', 12),
    make('top-egg', 'Transfer the eggs onto the toast', 'aim', .5, 1, .48, '', 13),
    make('oil', 'Drizzle olive oil', 'amount', 3.5, 8, 3.5, 'ml', 13),
    make('serve-toast', 'Serve the toast', 'prompt', undefined, undefined, undefined, '', 13),
  ],
  fruit: [
    make('yogurt', 'Scoop yogurt', 'amount', 150, 300, 95, 'g', 1),
    ...copies(5, 'kiwi', 'Slice kiwi', 'aim', .5, 1, .40, '', 2),
    make('berries', 'Pour blueberries', 'amount', 50, 110, 40, 'g', 3),
    make('almonds', 'Pour almond slivers', 'amount', 35, 80, 27, 'g', 4),
    make('oats', 'Pour rolled oats', 'amount', 60, 125, 48, 'g', 4),
    make('flax', 'Sprinkle flaxseed', 'amount', 20, 48, 17, 'g', 5),
    make('arrange', 'Place three topping groups around the bowl', 'arrange', undefined, undefined, undefined, '', 6),
    make('serve-fruit', 'Serve the fruit bowl', 'prompt', undefined, undefined, undefined, '', 7),
  ],
  coffee: [
    ...copies(4, 'grounds', 'Pour a quarter of the coffee grounds', 'aim', .5, 1, .43, '', 1),
    make('tamp', 'Level the grounds in a spiral', 'amount', .48, 1, .40, '', 2),
    make('bloom', 'Pour 35 ml to bloom', 'amount', 35, 80, 25, 'ml', 3),
    make('bloom-wait', 'Let the grounds bloom', 'timer', 30, 120, 40, 's', 4),
    make('brew', 'Brew coffee in one continuous stream', 'brew', 200, 300, 95, 'ml', 5),
    make('drip', 'Let the final drips fall, then lift the filter', 'timer', 9, 45, 13, 's', 6),
    make('cup', 'Fill the cup by eye', 'amount', .8, 1.2, .4, '', 7),
    make('serve-coffee', 'Set the cup on the saucer', 'prompt', undefined, undefined, undefined, '', 7),
  ],
  cezve: [
    amount('cezve-beans', 'Weigh the coffee beans', 20, 1),
    make('cezve-grind-size','Choose the grind texture','choice',undefined,undefined,undefined,'',1),
    make('cezve-grind','Turn the hand grinder','grind',15,30,4,'s',1),
    ...Array.from({length:3},(_,i)=>[make('cezve-water'+(i+1),'Pour water into the cezve · '+(i+1)+' of 3','pour',100,200,60,'ml',2+i),make('cezve-foam'+(i+1),'Lift and cool the rising foam · '+(i+1)+' of 3','foam',.92,1.3,.25,'',2+i)]).flat(),
    make('cezve-decant','Pour the brewed coffee into the blender jar','pour',200,260,55,'ml',4),
    prompt('cezve-salt','Add a pinch of salt',4),
    amount('cezve-butter','Slice butter',5,4),
    amount('cezve-coconut','Spoon in coconut oil paste',10,4),
    amount('cezve-cinnamon','Add ground cinnamon',3,4),
    make('cezve-blend','Hold the blender switch for 55 active seconds','hold',55,110,12,'s',5),
    make('cup-cezve','Fill the serving cup to four fifths','pour',.8,1.2,.35,'',6),
    prompt('serve-cezve','Pour the remainder into the container and serve',6),
  ],
  steak: [
    amount('steak-red','Weigh the red bell pepper',10,1), ...slice(3,'steak-red-slice','Thin-slice the red bell pepper',1),
    amount('steak-yellow','Weigh the yellow bell pepper',5,1), ...slice(3,'steak-yellow-slice','Thin-slice the yellow bell pepper',1),
    ...slice(3,'steak-garlic','Thin-slice garlic clove',1),
    ...slice(5,'steak-tomato-slice','Slice the tomato',1), ...slice(5,'steak-tomato-dice','Dice a tomato slice',1),
    amount('steak-olive','Add olive oil to the pan',15,2),
    make('steak-heat','Choose the stove heat','heat',undefined,undefined,undefined,'',2),
    timer('steak-side1','Sear the first side, then flip',60,2),
    timer('steak-side2','Sear the second side, then lift the steak out',60,2),
    prompt('steak-rest','Set the steak aside to rest while you cook',3),
    amount('steak-avocado','Add avocado oil to the pan residue',10,3),
    timer('steak-veg1','Cook the diced tomato and prepared peppers',30,3),
    ...slice(6,'steak-whole-red','Cut the whole red pepper into six even pieces',3),
    timer('steak-veg2','Add the six pieces and cook',15,3),
    timer('steak-veg3','Add the sliced garlic and cook',30,3),
    prompt('steak-scoop','Scoop the vegetables out and keep the pan residue',3),
    ...Array.from({length:4},(_,i)=>make('steak-press'+i,'Press toast '+(1+Math.floor(i/2))+' · side '+(1+i%2),'hold',15,30,4,'s',4)),
    ...slice(2,'steak-toast-cut','Cut a toast slice in half',5),
    prompt('top-steak-vegetables','Spoon the vegetables onto the toast',5),
    ...slice(4,'steak-cut','Slice the rested steak',5),
    prompt('top-steak','Lay the sliced steak over the vegetables',5),
    prompt('serve-steak','Serve the sandwich',5),
  ],
}
const clamp = (n: number, min = 0, max = 1) => Math.max(min, Math.min(n, max))
const near = (actual: number, target: number, tolerance: number) => clamp(1 - Math.abs(actual - target) / tolerance) * 100
const inside = (point?: number[]) => Array.isArray(point) && point.length === 2 && point.every(n => Number.isFinite(n) && n >= 0 && n <= 1)
const eligibleEgg = (m: Measure) => m.id.startsWith('egg') && m.score >= 55

export function createRun(id: string, dish: Dish, now: number, nonce: number): Run {
  return { id, dish, startedAt: now, index: 0, started: null, nonce, measures: [], points: [], flow: 0,
    sampledAt: 0, volume: 0, overflow: 0, wet: [], flowDeviation: 0, failed: null }
}
export const current = (run: Run) => run.failed ? null : recipes[run.dish][run.index] ?? null
export const seconds = (run: Run, now: number) => run.started === null ? 0 : Math.max(0, (now - run.started) / 1000)
export function readTool(run: Run, now: number) {
  const step = current(run)
  if (!step || run.started === null) return 0
  const elapsed = seconds(run, now)
  if (step.action === 'amount') return Math.min(step.limit!, elapsed * step.limit! / (1.85 + (run.nonce % 7) * .085))
  const phase = (elapsed * 1.43 + (run.nonce % 19) * .023) % 2
  return phase <= 1 ? phase : 2 - phase
}
export function cheeseGuide(run: Run) {
  const last = run.measures.filter(m => m.id.startsWith('cheese')).at(-1)?.amount ?? 0
  const pieces = 6 - Number(current(run)?.id.at(-1))
  return { min: last + .035, span: 1 - last - .035 * pieces, target: last + (1 - last) / pieces }
}
export function scrambleDoneness(run: Run, now: number) {
  const active = current(run)?.id
  const amount = (id: string) => run.measures.find(m => m.id === id)?.amount ?? (active === id ? (['heat-phase','rest-phase','finish-eggs'].includes(id)?run.activeSeconds??0:seconds(run, now)) : 0)
  const cooked = run.measures.find(m => m.id === 'finish-eggs')?.doneness
  if (cooked !== undefined) return cooked
  const yolks = run.measures.filter(m => m.id.startsWith('yolk')).length
  const heat = run.measures.find(m => m.id === 'heat-level')?.choice
  const rate = heat === 'high' ? 1.65 : heat === 'medium' ? 1.45 : 1.28
  const rest = heat === 'high' ? .74 : heat === 'medium' ? .65 : .55
  const heatProgress = Math.min(30, amount('heat-phase')) * rate * (active==='heat-phase'?Math.min(1,pathLength(run.points)/2):1)
  const restProgress = Math.min(30, amount('rest-phase')) * rest * (active==='rest-phase'?Math.min(1,pathLength(run.points)/2):1)
  const stirring = ['heat-phase','rest-phase','finish-eggs'].includes(active??'') ? Math.min(32, pathLength(run.points) * 9) : 0
  return clamp(yolks * 10 + Math.min(78 - yolks * 10, heatProgress + restProgress) + stirring, 0, 100)
}
export function startAction(run: Run, now: number) {
  if (!current(run) || run.started !== null) return false
  run.started = now
  run.sampledAt = now
  run.activeSeconds = 0
  run.flow = current(run)?.action==='foam'?1:0
  run.foamHeight=.05;run.foamPeak=0
  return true
}
function sampleBrew(run: Run, now: number) {
  if (run.started === null) return
  // Time away from the controls can add at most one second to the controlled pour.
  const dt = clamp((now - run.sampledAt) / 1000, 0, 1)
  const rate = run.flow * 22
  if (run.points.length) {
    const [x, y] = run.points.at(-1)!
    if (Math.hypot(x - .5, y - .5) <= .46) {
      run.volume += rate * dt
      if (dt && rate > 2) {
        const sector = Math.floor((Math.atan2(y - .5, x - .5) + Math.PI) / (Math.PI * 2) * 8) % 8
        if (!run.wet.includes(sector)) run.wet.push(sector)
      }
    } else run.overflow += rate * dt
  }
  if (run.volume > 225) { run.overflow += run.volume - 225; run.volume = 225 }
  run.flowDeviation += dt * Math.abs(rate - 11)
  run.sampledAt = now
}
export function measuredPour(run: Run) {
  const step=current(run)
  if(step?.action!=='pour')return 0
  return Math.min(step.limit!, (run.activeSeconds??0) * step.target! / 3)
}

export function moveTool(run: Run, now: number, input: Input) {
  const step = current(run)
  if(step?.action==='foam'&&run.started!==null){
    if(input.flow!==0&&input.flow!==1)return false
    const dt=clamp((now-run.sampledAt)/1000,0,.5)
    run.foamHeight=clamp((run.foamHeight??.05)+dt*(run.flow===1?.14:-.32),.04,1.3)
    run.foamPeak=Math.max(run.foamPeak??0,run.foamHeight);run.sampledAt=now;run.flow=input.flow;return true
  }
  if (step && run.started !== null && (step.action === 'hold' || step.action === 'grind' || step.action === 'pour')) {
    if (step.action !== 'grind' && input.flow !== 0 && input.flow !== 1) return false
    if (step.action === 'grind' && !inside(input.point)) return false
    const previous = run.points.at(-1)
    const moved = previous && input.point && Math.hypot(previous[0]-input.point[0],previous[1]-input.point[1]) >= .018
    const engaged = step.action !== 'grind' ? run.flow === 1 : moved
    if (engaged) run.activeSeconds = (run.activeSeconds ?? 0) + clamp(((input.flow===0&&Number.isFinite(input.observedAt)?Math.min(now,Math.max(run.sampledAt,input.observedAt!)):now)-run.sampledAt)/1000,0,.35)
    run.sampledAt = now
    if (step.action !== 'grind') run.flow = input.flow!
    else run.points = [input.point!]
    return true
  }
  if(step?.id.startsWith('steak-side')&&run.started!==null&&inside(input.point)){run.points.push(input.point!);if(run.points.length>200)run.points.shift();return true;}
  if (!step || !['stir', 'spread', 'arrange', 'brew', 'aim', 'amount'].includes(step.action) || run.started === null || !inside(input.point)) return false
  if(['heat-phase','rest-phase','finish-eggs'].includes(step.id)){
    const previous=run.points.at(-1);
    if(previous&&Math.hypot(previous[0]-input.point![0],previous[1]-input.point![1])>.008)run.activeSeconds=(run.activeSeconds??0)+clamp((now-run.sampledAt)/1000,0,.25);
    run.sampledAt=now;
  }
  if (step.action === 'brew') {
    if (!Number.isFinite(input.flow)) return false
    sampleBrew(run, now)
    run.flow = clamp(input.flow!)
  }
  const cap = step.action === 'arrange' ? 3 : 200
  if (run.points.length < cap) run.points.push(input.point!)
  else if (step.action === 'brew') run.points[cap - 1] = input.point!
  return true
}
export function pathLength(points: number[][]) {
  return points.reduce((total, point, i) => i ? total + Math.hypot(point[0] - points[i - 1][0], point[1] - points[i - 1][1]) : total, 0)
}
export function commitAction(run: Run, now: number, input: Input = {}) {
  const step = current(run)
  if (!step) return false
  const elapsed = seconds(run, now)
  if (!['prompt', 'heat', 'choice'].includes(step.action) && (run.started === null || elapsed < .16)) return false
  if (step.id === 'bloom-wait' && elapsed < 30) return false
  if (step.id.startsWith('steak-cut') && run.steakRestAt !== undefined && now - run.steakRestAt < 300000) return false
  if (step.id === 'steak-rest') run.steakRestAt = now
  if (['finish-eggs','heat-phase','rest-phase'].includes(step.id) && pathLength(run.points) < .35) return false
  const doneness = run.dish === 'toast' ? scrambleDoneness(run, now) : undefined
  let amount = 1, score = 100, spill = 0
  if (step.action === 'choice') {
    if (!['sand-like','fine','coarse'].includes(input.choice ?? '')) return false
    score = input.choice === 'sand-like' ? 100 : input.choice === 'fine' ? 72 : 40
  } else if(step.action==='foam'){
    if((run.foamPeak??0)<.1||(run.foamHeight??1)>.40)return false
    amount=run.foamPeak??0;score=near(amount,.92,.35);spill=Math.max(0,amount-1)*100
  } else if (step.action === 'pour') {
    amount = measuredPour(run)
    if(run.flow!==0||amount<=0)return false
    const capacity = step.id==='cup-cezve'?1:150
    spill = Math.max(0,amount-capacity)
    score = near(amount,step.target!,step.tolerance!)
  } else if (step.action === 'hold' || step.action === 'grind') {
    amount = run.activeSeconds ?? 0
    if (amount < step.target! - 1) return false
    score = near(amount,step.target!,step.tolerance!)
  } else if (step.action === 'aim' || step.action === 'amount') {
    const observedAt = input.observedAt
    if (observedAt !== undefined && (!Number.isFinite(observedAt) || run.started === null ||
        observedAt < run.started + 160 || observedAt > now + 120 || observedAt < now - 1500)) return false
    const pointerValue = run.points.at(-1)?.[0]
    amount = step.action === 'aim' ? readTool(run, Math.min(observedAt ?? now, now)) : pointerValue === undefined ? readTool(run,Math.min(observedAt??now,now)) : pointerValue*step.limit!
    if (step.id.startsWith('cheese')) {
      const guide = cheeseGuide(run)
      amount = guide.min + amount * guide.span
      score = near(amount, guide.target, .19)
    } else {
      score = near(amount, step.target!, step.tolerance!)
      if (/^(grounds|mustard|top-)/.test(step.id)) spill = Math.max(0, 100 - score * 1.4)
      if (step.id === 'salt') score *= .55 + near(doneness ?? 0, 90, 36) / 222.22
      if(step.id==='cup'){const available=run.measures.find(m=>m.id==='brew')?.amount??0;amount=Math.min(amount,available/200);}
      if (step.id === 'cup') spill = Math.max(0, (amount - 1) * 100)
      if (step.id === 'tamp' && amount > .86) run.failed = 'The tamper tore the paper filter.'
    }
  } else if (step.action === 'timer' || step.action === 'stir') {
    amount = ['heat-phase','rest-phase','finish-eggs'].includes(step.id)?run.activeSeconds??0:elapsed
    score = near(amount, step.target!, step.tolerance!)
    if (step.id === 'drip') spill = Math.min(run.volume, Math.max(0, (9 - elapsed) * 2.3))
    if (step.action === 'stir') {
      if (step.id === 'finish-eggs') score = near(doneness ?? 0, 95, 16);
      score *= clamp(pathLength(run.points) / (step.id === 'natto-stir' ? 2.4 : 1.25));
    }
  } else if (step.action === 'heat') {
    if (!['low', 'medium', 'high'].includes(input.choice ?? '')) return false
    score = input.choice === 'low' ? 100 : input.choice === 'medium' ? 62 : 28
  } else if (step.action === 'spread') {
    amount = pathLength(run.points)
    const outside = run.points.filter(([x, y]) => Math.abs(x - .5) > .36 || Math.abs(y - .5) > .30).length
    spill = run.points.length ? outside / run.points.length * 100 : 0
    score = clamp(amount / .72) * (100 - spill)
  } else if (step.action === 'arrange') {
    if (run.points.length !== 3) return false
    const [a, b, c] = run.points
    const distance = Math.min(Math.hypot(a[0] - b[0], a[1] - b[1]), Math.hypot(a[0] - c[0], a[1] - c[1]), Math.hypot(b[0] - c[0], b[1] - c[1]))
    score = clamp(distance / .29) * 100
    if (run.points.some(([x, y]) => Math.hypot(x - .5, y - .5) > .46)) score *= .48
  } else if (step.action === 'brew') {
    sampleBrew(run, now)
    amount = run.volume
    if(amount<80)run.failed='Too little coffee was brewed to fill a serving cup.'
    spill = run.overflow
    score = near(amount, 200, 95) * .7 + (run.wet.length / 8 * 100) * .2 + clamp(1 - run.flowDeviation / Math.max(1, elapsed * 11)) * 10
    score = Math.max(0, score - spill)
  }
  run.measures.push({ id: step.id, title: step.title, amount, score: Math.round(score), spill, choice: input.choice,
    ...(step.id === 'finish-eggs' || step.id === 'salt' ? { doneness } : {}),
    ...(step.action === 'arrange' || step.action === 'spread' ? { points: run.points.slice() } : {}) })
  run.index++
  run.started = null
  run.points = []
  run.nonce++
  if (step.id === 'egg2' && run.measures.filter(eligibleEgg).length === 2) run.index++
  if (step.id === 'egg3' && run.measures.filter(eligibleEgg).length < 2) run.failed = 'The pan needs two usable eggs. The remaining eggs were wasted.'
  return true
}

export function scoreRun(run: Run) {
  if (current(run)) return null
  if (run.failed) return { total: 0, accuracy: 0, plating: 0, feedback: run.failed }
  const weakest = run.measures.reduce((a, b) => a.score > b.score ? b : a)
  const accuracy = Math.round(run.measures.reduce((sum, m) => sum + m.score, 0) / run.measures.length)
  const plateMeasures = run.measures.filter(m => /^(arrange|cup|serve-|spread|top-|layer-|oil)/.test(m.id))
  const plating = Math.round(plateMeasures.reduce((sum, m) => sum + m.score, 0) / plateMeasures.length)
  return { total: Math.round(accuracy * .75 + plating * .25), accuracy, plating, feedback: weakest.score === 100 ? 'Every action met the recipe targets.' : 'To improve this recipe, focus on: ' + weakest.title + '.' }
}
