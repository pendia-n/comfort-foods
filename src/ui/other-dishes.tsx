import { useEffect, useState } from 'react'
import type { CookingScene } from '../game/cooking/scene'
import { ActionChallenge } from './action-challenge'

export type OtherDish = 'coffee' | 'fruit'
export type OtherProgress = {
  schema: 1; kind: OtherDish; step: number; complete: boolean; startedAt: number
  filterRemoved?: boolean; filterTorn?: boolean; grounds: boolean; levelTamped: boolean; bloomMl: number | null; bloomStartedAt: number | null; bloomSeconds: number
  brewStartedAt: number | null; brewSeconds: number; cupPercent: number | null; plated: boolean
  yogurt: boolean; kiwi: boolean; blueberries: boolean; almonds: boolean; oats: boolean; flaxseed: boolean
  fruitArrangement: 'balanced' | 'crescent' | 'scattered'
  groundsPercent: number; spiralDepth: number | null; bloomMlMeasured: number | null; brewMlMeasured: number | null; overflowMl: number
  yogurtGrams: number | null; kiwiSlices: number; kiwiEvenness: number; blueberryGrams: number | null; almondGrams: number | null; oatGrams: number | null; flaxseedGrams: number | null
  placements?: number[][]; kiwiThickness?: number[]
}
type DishScore = { total: number; accuracy: number; plating: number; recommendation: string; steps: { name: string; score: number }[] }
const KEY = (kind: OtherDish) => `toastworks.${kind}.v1`
const clamp = (n: number, a = 0, b = 100) => Math.max(a, Math.min(b, n))
const near = (n: number, target: number, tolerance: number) => clamp(100 - Math.abs(n - target) / tolerance * 100)
export function freshOtherProgress(kind: OtherDish): OtherProgress {
  return { schema: 1, kind, step: 0, complete: false, startedAt: Date.now(), grounds: false, levelTamped: false,
    bloomMl: null, bloomStartedAt: null, bloomSeconds: 0, brewStartedAt: null, brewSeconds: 0, cupPercent: null,
    plated: false, yogurt: false, kiwi: false, blueberries: false, almonds: false, oats: false, flaxseed: false,
    fruitArrangement: 'balanced', groundsPercent: 0, spiralDepth: null, bloomMlMeasured: null, brewMlMeasured: null, overflowMl: 0,
    yogurtGrams: null, kiwiSlices: 0, kiwiEvenness: 0, blueberryGrams: null, almondGrams: null, oatGrams: null, flaxseedGrams: null }
}
function readProgress(kind: OtherDish): OtherProgress {
  try { const x = JSON.parse(localStorage.getItem(KEY(kind)) ?? 'null'); return x?.schema === 1 && x?.kind === kind ? { ...freshOtherProgress(kind), ...x } : freshOtherProgress(kind) }
  catch { return freshOtherProgress(kind) }
}
export function scoreOtherDish(p: OtherProgress): DishScore {
  const steps = p.kind === 'coffee' ? [
    { name: 'Coffee grounds in filter', score: near(p.groundsPercent || (p.grounds ? 100 : 0), 100, 30) },
    { name: 'Level bed', score: p.levelTamped ? 100 : 0 },
    { name: 'Spiral and bloom', score: (p.spiralDepth === null ? 0 : near(p.spiralDepth, 50, 50) * .4) + (p.bloomMlMeasured === null ? 0 : near(p.bloomMlMeasured, 35, 35) * .6) },
    { name: 'Bloom wait', score: near(p.bloomSeconds, 30, 30) },
    { name: 'Continuous 200 ml brew', score: p.brewMlMeasured === null ? near(p.brewSeconds, 30, 30) : near(p.brewMlMeasured, 200, 80) - p.overflowMl / 4 },
    { name: 'Cup fill', score: p.cupPercent === null ? 0 : near(p.cupPercent, 80, 20) },
    { name: 'Serve on plate', score: p.plated ? 100 : 0 },
  ] : [
    { name: 'Yogurt · 150 g', score: p.yogurtGrams === null ? (p.yogurt ? 100 : 0) : near(p.yogurtGrams, 150, 75) }, { name: 'Kiwi · five even slices', score: p.kiwiSlices ? (p.kiwiSlices === 5 ? near(p.kiwiEvenness, 100, 100) : 55) : p.kiwi ? 60 : 0 },
    { name: 'Blueberries · 50 g', score: p.blueberryGrams === null ? (p.blueberries ? 100 : 0) : near(p.blueberryGrams, 50, 25) }, { name: 'Almonds · 35 g and oats · 60 g', score: ((p.almondGrams === null ? (p.almonds ? 100 : 0) : near(p.almondGrams, 35, 18)) + (p.oatGrams === null ? (p.oats ? 100 : 0) : near(p.oatGrams, 60, 30))) / 2 },
    { name: 'Flaxseed · 20 g', score: p.flaxseedGrams === null ? (p.flaxseed ? 100 : 0) : near(p.flaxseedGrams, 20, 10) },
    { name: 'Ingredient coverage', score: [p.yogurt,p.kiwi,p.blueberries,p.almonds,p.oats,p.flaxseed].filter(Boolean).length / 6 * 100 },
    { name: 'Bowl arrangement', score: p.complete ? p.fruitArrangement === 'balanced' ? 100 : p.fruitArrangement === 'crescent' ? 94 : 76 : 0 },
  ]
  const accuracy = Math.round(steps.reduce((n, s) => n + s.score, 0) / steps.length)
  const plating = p.kind === 'coffee' ? Math.round((p.cupPercent === null ? 0 : near(p.cupPercent, 80, 20)) * .7 + (p.plated ? 100 : 0) * .3) : Math.round(([p.kiwi,p.blueberries,p.almonds,p.oats,p.yogurt,p.flaxseed].filter(Boolean).length / 6 * 65) + (p.complete ? (p.fruitArrangement === 'balanced' ? 35 : 25) : 0))
  const weakest = steps.reduce((a,b) => b.score < a.score ? b : a)
  const recommendation = weakest.score < 92 ? `Next time, focus on ${weakest.name.toLowerCase()} for a more consistent result.` : `Lovely work. Try a different ${p.kind === 'coffee' ? 'pouring rhythm' : 'bowl arrangement'} next time.`
  return { total: Math.round(accuracy * .75 + plating * .25), accuracy, plating, recommendation, steps }
}
const coffeeNames = ['Add grounds to the paper filter','Pat the coffee bed level','Pour a little hot water to bloom','Wait 30 seconds','Brew in one steady stream','Fill cup to 80%','Set the cup on a plate']
const fruitNames = ['Add yogurt','Slice and add kiwi','Add blueberries','Add almonds and oats','Sprinkle flaxseed','Arrange the ingredients','Serve the fruit bowl']
const elapsed = (t: number | null, now: number) => t === null ? 0 : Math.max(0, (now - t) / 1000)

export function OtherDishApp({ kind, scene, onSelectDish }: { kind: OtherDish; scene: CookingScene; onSelectDish(dish: 'toast' | OtherDish): void }) {
  const [p, setP] = useState(() => readProgress(kind))
  const [now, setNow] = useState(Date.now())
  const [rating, setRating] = useState<DishScore | null>(null)
  const names = kind === 'coffee' ? coffeeNames : fruitNames
  const step = p.step
  useEffect(() => { const id = window.setInterval(() => setNow(Date.now()), 500); return () => clearInterval(id) }, [])
  useEffect(() => { scene.setOtherDish(kind, p) }, [scene, kind, p])
  const update = (fn: (old: OtherProgress) => OtherProgress) => setP(old => { const next = fn(old); localStorage.setItem(KEY(kind), JSON.stringify(next)); return next })
  const advance = (patch: Partial<OtherProgress>) => update(old => ({ ...old, ...patch, step: old.step + 1 }))
  const seconds = kind === 'coffee' ? step === 3 ? elapsed(p.bloomStartedAt, now) : elapsed(p.brewStartedAt, now) : 0
  const currentScore = scoreOtherDish(p)
  const reset = () => { const next = freshOtherProgress(kind); localStorage.setItem(KEY(kind), JSON.stringify(next)); setP(next); setRating(null) }
  const finish = async () => {
    const final = { ...p, complete: true, plated: true, step: 7 }
    localStorage.setItem(KEY(kind), JSON.stringify(final)); setP(final)
    try { const r = await fetch(`/api/rate/${kind}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(final) }); if (r.ok) setRating(await r.json() as DishScore); else setRating(scoreOtherDish(final)) } catch { setRating(scoreOtherDish(final)) }
  }
  const moveDishItem = (dish: OtherDish, item: string) => {
    if (dish !== kind) return
    if (kind === 'coffee') {
      if (step === 0 && item === 'coffee:grounds') advance({ grounds: true })
      else if (step === 1 && item === 'coffee:tamper') advance({ levelTamped: true })
      else if (step === 2 && item === 'coffee:kettle') advance({ bloomMl: p.bloomMl ?? 30, bloomStartedAt: Date.now() })
      else if (step === 3 && item === 'coffee:kettle' && elapsed(p.bloomStartedAt, Date.now()) >= 30) advance({ bloomSeconds: elapsed(p.bloomStartedAt, Date.now()), bloomStartedAt: null })
      else if (step === 4 && item === 'coffee:kettle') p.brewStartedAt === null
        ? update(old => ({ ...old, brewStartedAt: Date.now() }))
        : advance({ brewSeconds: elapsed(p.brewStartedAt, Date.now()), brewStartedAt: null })
      else if (step === 5 && item === 'coffee:kettle') advance({ cupPercent: p.cupPercent ?? 80 })
      else if (step === 6 && item === 'coffee:cup') void finish()
      return
    }
    if (step === 0 && item === 'fruit:yogurt') advance({ yogurt: true })
    else if (step === 1 && item === 'fruit:kiwi') advance({ kiwi: true })
    else if (step === 2 && item === 'fruit:blueberries') advance({ blueberries: true })
    else if (step === 3 && item === 'fruit:almonds') update(old => { const next = { ...old, almonds: true }; return next.oats ? { ...next, step: 4 } : next })
    else if (step === 3 && item === 'fruit:oats') update(old => { const next = { ...old, oats: true }; return next.almonds ? { ...next, step: 4 } : next })
    else if (step === 4 && item === 'fruit:flaxseed') advance({ flaxseed: true })
  }
  useEffect(() => {
    scene.setInteractionHandlers({
      onCheeseCut: () => {}, onPanMoved: () => {}, onOpenNatto: () => {}, onAddMustard: () => {}, onStirNatto: () => {},
      onOtherDishMove: moveDishItem,
    })
    return () => scene.setInteractionHandlers(null)
  }, [scene, kind, p])
  return <div className="other-dish-page">
    <header className="other-topbar"><div className="wordmark"><span className="brand-mark">t</span><span>toastworks<small>three little kitchen challenges</small></span></div><button className="reset-button" onClick={reset}>Restart this dish</button></header>
    <main className="other-layout">
      <aside className="glass-card other-recipe"><div className="eyebrow">PICK A LITTLE RECIPE</div><div className="dish-tabs">{(['coffee','fruit','toast'] as const).map(d => <button key={d} className={d===kind?'selected':''} onClick={() => onSelectDish(d)}>{d==='coffee'?'Pour-over coffee':d==='fruit'?'Fruit bowl':'Natto egg toast'}</button>)}</div><h1>{kind==='coffee'?'Hand-pour coffee':'Fruit bowl'}</h1><p>{kind==='coffee'?'A small bloom, a patient pause, and one steady stream.':'Kiwi, blueberries, almonds, oats, yogurt, and flaxseed in a colorful bowl.'}</p><div className="steps-heading"><span>RECIPE FLOW</span><span>{String(p.complete?7:step).padStart(2,'0')} / 07</span></div><ol className="step-list">{names.map((name,i)=><li key={name} className={`${i===step&&!p.complete?'is-current':''} ${(p.complete||i<step)?'is-done':''}`}><span className="step-marker">{p.complete||i<step?'✓':String(i+1).padStart(2,'0')}</span>{name}</li>)}</ol><p className="recipe-foot">Your progress is saved separately for each dish.</p></aside>
      <section className="other-cook"><div className="scene-caption"><span className="live-dot"/> LITTLE KITCHEN · {p.complete?'SERVED':`STEP ${step+1}`}</div><div className="other-instructions">Drag the labeled ingredient or tool to its destination. Drag empty space to look around · scroll to zoom. Buttons are fallbacks.</div><div className="glass-card other-action">
        {p.complete ? <div className="result-card"><div className="result-overline">FRESH FROM YOUR KITCHEN</div><div className="result-number">{(rating??currentScore).total}<small>/100</small></div><div className="result-scores"><div><span>Step accuracy</span><b>{(rating??currentScore).accuracy}%</b></div><div><span>Plating</span><b>{(rating??currentScore).plating}%</b></div></div><div className="recommendation"><span>✳</span><p><small>ONE THING TO TRY NEXT TIME</small><b>{(rating??currentScore).recommendation}</b></p></div><div className="step-review"><b>Step-by-step review</b>{(rating??currentScore).steps.map((s,i)=><div className="review-row" key={s.name}><span>{String(i+1).padStart(2,'0')} · {s.name}</span><b>{Math.round(s.score)}%</b></div>)}</div></div> : <>
          <div className="action-kicker">STEP {String(step+1).padStart(2,'0')} / 07</div><h2>{names[step]}</h2><p className="action-copy">{kind==='coffee'?'Drag the named coffee tool to the filter, cup, or plate to perform the step.':'Drag each named ingredient from its own prep well into the fruit bowl. It appears in the bowl when added.'}</p>
          {kind==='coffee' && step===0 && <ActionChallenge kind="pour" title="Grounds swing" target="four 25% swings · keep all in the filter" targetValue={18} range={[0,25]} actionLabel={`STOP SWING ${Math.floor((p.groundsPercent ?? 0)/25)+1} / 4`} onStop={v=>update(old=>{const next=Math.min(100,old.groundsPercent+v);return {...old,groundsPercent:next,grounds:next>=95,step:next>=95?1:0}})}/>}
          {kind==='coffee' && step===1 && <div className="action-controls"><div className="live-procedure"><span className="procedure-hand">✋</span><span>Pressing a spiral into the grounds…</span><div className="spiral-bed" /></div><ActionChallenge kind="spiral" title="Spiral stop" target="middle depth · don’t puncture the paper" targetValue={50} range={[0,100]} onStop={v=>advance({levelTamped:true,spiralDepth:v})}/></div>}
          {kind==='coffee' && step===2 && <ActionChallenge kind="pour" title="Bloom water" target="35 ml" targetValue={35} range={[0,70]} onStop={v=>advance({bloomMl:v,bloomMlMeasured:v,bloomStartedAt:Date.now()})}/>}
          {kind==='coffee' && step===3 && <><div className="timer-row"><span>Bloom timer</span><b>{Math.min(30,Math.floor(seconds))} / 30 sec</b></div><div className="meter"><i style={{width:`${clamp(seconds/30*100)}%`}}/></div><button className="primary-action" disabled={seconds<30} onClick={()=>advance({bloomSeconds:seconds,bloomStartedAt:null})}>Finish bloom and continue</button><small className="micro-note">The saved timer keeps running after a reload.</small></>}
          {kind==='coffee' && step===4 && <><div className="timer-row"><span>One continuous stream · no pause</span><b>{Math.floor(seconds)} sec</b></div><button className="primary-action" onClick={()=>p.brewStartedAt===null?update(old=>({...old,brewStartedAt:Date.now()})):advance({brewSeconds:seconds,brewStartedAt:null,brewMlMeasured:Math.min(240,seconds*8),overflowMl:Math.max(0,seconds*8-200)})}>{p.brewStartedAt===null?'Start stream':'Stop stream · finish brew'}</button><div className="live-procedure"><span className="procedure-stream" style={{height:`${Math.min(150,seconds*4)}px`}}/><span>Receiving vessel filling visibly as the stream continues</span></div></>}
          {kind==='coffee' && step===5 && <ActionChallenge kind="pour" title="Cup pour" target="visually about 80% · no volume readout" targetValue={80} range={[15,100]} onStop={v=>advance({cupPercent:v})}/>}
          {kind==='coffee' && step===6 && <button className="primary-action" onClick={finish}>Set cup on serving plate</button>}
          {kind==='fruit' && step===0 && <ActionChallenge kind="scoop" title="Yogurt scoop" target="150 g" targetValue={150} range={[30,270]} onStop={v=>advance({yogurt:true,yogurtGrams:v})}/>}
          {kind==='fruit' && step===1 && <ActionChallenge kind="slice" objectVisual="🥝" advanceLabel="Next slice →" title={`Kiwi slice ${p.kiwiSlices+1} / 5`} target="five evenly sized slices" targetValue={20} range={[3,37]} onStop={v=>update(old=>{const kiwiSlices=old.kiwiSlices+1;const kiwiEvenness=old.kiwiSlices?((old.kiwiEvenness*old.kiwiSlices)+Math.max(0,100-Math.abs(v-20)*5))/(old.kiwiSlices+1):Math.max(0,100-Math.abs(v-20)*5);return {...old,kiwiSlices,kiwiEvenness,kiwi:kiwiSlices>=5,step:kiwiSlices>=5?2:1}})}/>}
          {kind==='fruit' && step===2 && <ActionChallenge kind="scoop" title="Blueberry scoop" target="50 g" targetValue={50} range={[10,100]} onStop={v=>advance({blueberries:true,blueberryGrams:v})}/>}
          {kind==='fruit' && step===3 && <div className="action-controls">{!p.almonds
            ? <ActionChallenge key="almonds" kind="pour" title="Almond pour" target="35 g" targetValue={35} range={[0,75]} advanceLabel="Add almonds · continue to oats →" onStop={v=>update(old=>({...old,almonds:true,almondGrams:v}))}/>
            : <ActionChallenge key="oats" kind="pour" title="Oat pour" target="60 g" targetValue={60} range={[0,120]} advanceLabel="Add oats · continue →" onStop={v=>advance({oats:true,oatGrams:v})}/>}</div>}
          {kind==='fruit' && step===4 && <ActionChallenge kind="pour" title="Flaxseed sprinkle" target="20 g" targetValue={20} range={[0,50]} onStop={v=>advance({flaxseed:true,flaxseedGrams:v})}/>}
          {kind==='fruit' && step===5 && <div className="action-controls"><div className="plate-choices"><span>Arrangement</span>{(['balanced','crescent','scattered'] as const).map(a=><button className={p.fruitArrangement===a?'selected':''} key={a} onClick={()=>update(old=>({...old,fruitArrangement:a}))}>{a}</button>)}</div><button className="primary-action" onClick={()=>advance({})}>Arrange the bowl</button></div>}
          {kind==='fruit' && step===6 && <button className="primary-action" onClick={finish}>Serve the fruit bowl</button>}
        </>}
      </div></section>
      <aside className="glass-card other-score"><div className="side-heading">YOUR COOK</div><div className="preview-label">STEP ACCURACY SO FAR</div><div className="preview-score">{p.complete?(rating??currentScore).accuracy:currentScore.accuracy}<small>%</small></div><div className="preview-caption">{p.complete?`${(rating??currentScore).plating}% plating quality`:'Friendly live estimate'}</div><div className="mini-receipt">{kind==='coffee'?<><div><span>Bloom wait</span><b>{Math.round(p.bloomSeconds)} / 30s</b></div><div><span>Brew time</span><b>{Math.round(p.brewSeconds)}s</b></div><div><span>Cup fill</span><b>{p.cupPercent??0}%</b></div></>:<><div><span>Kiwi</span><b>{p.kiwi?'Added':'—'}</b></div><div><span>Blueberries</span><b>{p.blueberries?'Added':'—'}</b></div><div><span>Almonds, oats & flax</span><b>{p.almonds&&p.oats&&p.flaxseed?'Added':'In progress'}</b></div></>}</div></aside>
    </main>
  </div>
}
