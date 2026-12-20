import {ServedMedia} from './served-media'
import { kitchenSound } from './kitchen-sounds'
import { startSizzle } from './kitchen-sizzle'
import { useEffect, useRef, useState } from 'react'
import type { CookingScene } from '../game/cooking/scene'
import { freshProgress } from '../game/cooking/progress'
import { freshOtherProgress } from './other-dishes'
import { cheeseGuide, current, measuredPour, pathLength, readTool, recipes, scrambleDoneness, seconds, type Dish, type Input, type Run } from '../game/cooking/kitchen-rules'

const names: Record<Dish, string> = { toast: 'Natto egg toast', fruit: 'Kiwi & yogurt bowl', coffee: 'Pour-over coffee', cezve: 'Cinnamon butter cezve coffee', steak: 'Skillet steak sandwich' }
type Snapshot = {
  saved: { run: Run; credited: boolean; seq: number } | null; left: number | null; used: number; now: number; steps: number
  result: { total: number; accuracy: number; plating: number; feedback: string } | null
}
async function call(path: string, dish?: Dish, body?: object) {
  const response = await fetch('/api/' + path + (dish ? '?dish=' + dish : ''), {
    cache: 'no-store', ...(body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : {}),
  })
  const data = await response.json()
  if (!response.ok) throw Error(data.error ?? 'The kitchen could not respond.')
  return data
}
function paintRecipe(scene: CookingScene, dish: Dish, run?: Run) {
  if(dish==='cezve'||dish==='steak') {
    const activeStep=run?current(run):null
    const now=Date.now()
    scene.setSpecialRecipe({dish,run,stepId:activeStep?.id,elapsed:run?.started===null||run?.started===undefined?0:Math.max(0,(now-run.started)/1000),progress:run&&run.started!==null?readTool(run,now):0,flow:run?.flow??0,served:Boolean(run&&run.index>=recipes[dish].length&&!run.failed)})
    return
  }
  const measured = (id: string) => run?.measures.find(m => m.id === id)
  const group = (key: string) => run?.measures.filter(m => m.id.startsWith(key)) ?? []
  const active = run && current(run)
  if (dish === 'toast') {
    const p = freshProgress()
    p.currentStep = run ? Math.max(0, (active?.group ?? 13) - 1) : 0
    p.cheeseWidths = group('cheese').map(m => m.amount * 100)
    p.cheeseCuts = p.cheeseWidths.length
    p.panButter = Boolean(measured('pan-butter'))
    p.panButterGrams = measured('pan-butter')?.amount
    p.nattoOpened = Boolean(measured('natto-open'))
    p.mustardPortions = group('mustard').length
    p.mustardSpots = group('mustard').map(m => m.amount)
    p.mustardAdded = p.mustardPortions >= 4
    p.nattoMixStartedAt = active?.id === 'natto-stir' ? run?.started ?? null : null
    p.nattoMixSeconds = measured('natto-stir')?.amount ?? 0
    p.eggsCracked = group('egg').filter(m => m.score >= 55).length
    p.eggsWasted = group('egg').length - p.eggsCracked
    p.heatLevel = measured('heat-level')?.choice as typeof p.heatLevel ?? null
    p.heatPhase = !run?.started ? null : active?.id === 'heat-phase' ? 'heat' : active?.id === 'rest-phase' ? 'off' : null
    p.yolksBroken = group('yolk').length
    p.doneness = run ? scrambleDoneness(run, Date.now()) : 0
    p.butterSpreadStrokes = group('spread').length
    p.butterPaths = group('spread').flatMap(m => m.points ? [m.points] : [])
    if (active?.action === 'spread' && run?.points.length) p.butterPaths.push(run.points)
    p.butterCoverage = group('spread').reduce((total, m) => total + m.score, 0) / 2
    p.toastButterGrams = p.butterSpreadStrokes ? 3.5 * p.butterSpreadStrokes : null
    p.cheeseOnToast = Boolean(measured('layer-cheese'))
    p.nattoSpoons = measured('top-natto') ? 1 : null
    p.nattoSpillPercent = measured('top-natto')?.spill ?? 0
    p.eggOnToast = Boolean(measured('top-egg'))
    p.eggSpillPercent = measured('top-egg')?.spill ?? 0
    p.oilMl = measured('oil')?.amount ?? null
    p.plated = Boolean(measured('serve-toast'))
    p.complete = p.plated
    scene.setProgress(p)
    return
  }
  const p = freshOtherProgress(dish)
  p.step = run ? Math.max(0, (active?.group ?? 7) - 1) : 0
  if (dish === 'coffee') {
    p.groundsPercent = group('grounds').reduce((amount, m) => amount + (100 - (m.spill ?? 0)) / 4, 0)
    p.grounds = p.groundsPercent > 0
    p.levelTamped = Boolean(measured('tamp'))
    p.filterRemoved = Boolean(measured('drip'))
    p.filterTorn = Boolean(run?.failed && measured('tamp'))
    p.bloomMl = measured('bloom')?.amount ?? null
    p.bloomStartedAt = active?.id === 'bloom-wait' ? run?.started ?? null : null
    p.brewStartedAt = active?.id === 'brew' ? run?.started ?? null : null
    p.brewMlMeasured = run ? Math.max(0, (measured('brew')?.amount ?? run.volume) - (measured('drip')?.spill ?? 0)) : null
    p.cupPercent = (measured('cup')?.amount ?? 0) * 100
    p.plated = Boolean(measured('serve-coffee'))
  } else {
    p.yogurtGrams = measured('yogurt')?.amount ?? null
    p.kiwiSlices = group('kiwi').length
    p.blueberryGrams = measured('berries')?.amount ?? null
    p.almondGrams = measured('almonds')?.amount ?? null
    p.oatGrams = measured('oats')?.amount ?? null
    p.flaxseedGrams = measured('flax')?.amount ?? null
    p.yogurt = p.yogurtGrams !== null
    p.kiwi = p.kiwiSlices >= 5 && (Boolean(measured('arrange')) || active?.id === 'arrange' && Boolean(run?.points.length))
    p.blueberries = p.blueberryGrams !== null
    p.almonds = p.almondGrams !== null
    p.oats = p.oatGrams !== null
    p.flaxseed = p.flaxseedGrams !== null
    p.plated = Boolean(measured('serve-fruit'))
    p.placements = measured('arrange')?.points?.length ? measured('arrange')!.points : active?.id === 'arrange' ? run?.points : undefined
    p.kiwiThickness = group('kiwi').map(m => m.amount)
  }
  p.complete = p.plated
  scene.setOtherDish(dish, p)
}
export function LiveKitchen({ scene, canvas }: { scene: CookingScene; canvas: HTMLCanvasElement }) {
  const [dish, select] = useState<Dish>('toast')
  const [pressing, setPressing] = useState(false)
  const sizzleStop=useRef<(() => void) | null>(null)
  const [username, setUsername] = useState<string | null>(null)
  const [ready, setReady] = useState(false)
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null)
  const [message, setMessage] = useState('')
  const [clock, setClock] = useState(Date.now())
  const [busy, setBusy] = useState(false)
  const [stoppedAt, freezeTool] = useState<number | null>(null)
  const [flow, setFlow] = useState(.5)
  const [help, setHelp] = useState(false)
  const latest = useRef<Snapshot | null>(null)
  const inputBusy = useRef(false)
  const inFlight = useRef<Promise<void> | null>(null)
  const commandWaiting = useRef(false)
  const offset = useRef(0)
  const pointer = useRef([.5, .5])
  const lastGesture = useRef(0)
  const bgm=useRef<HTMLAudioElement>(null)
  const [musicPlaying,setMusicPlaying]=useState(false)
  useEffect(()=>{const audio=bgm.current;if(!audio)return;audio.volume=.22;const start=()=>{if(localStorage.getItem('comfort.music.muted')!=='yes')void audio.play().catch(()=>{});};window.addEventListener('pointerdown',start,{once:true});return()=>window.removeEventListener('pointerdown',start);},[])
  const accept = (data: Snapshot) => { offset.current = data.now - Date.now(); latest.current = data; setSnapshot(data) }
  useEffect(() => {
    let closed = false
    call('session').then(data => { if (!closed) setUsername(data.username) })
      .catch(e => { if (!closed) setMessage(e.message) }).finally(() => { if (!closed) setReady(true) })
    const frame = window.setInterval(() => setClock(Date.now()), 100)
    return () => {
      closed = true;
      clearInterval(frame)
    }
  }, [])
  useEffect(() => {
    let closed = false
    if (username) call('status', dish).then(data => { if (!closed) accept(data) }).catch(e => { if (!closed) setMessage(e.message) })
    return () => { closed = true }
  }, [dish, username])
  useEffect(() => paintRecipe(scene, dish, snapshot?.saved?.run), [scene, dish, snapshot])
  const run = snapshot?.saved?.run
  const step = run && current(run)
  const served = Boolean(snapshot?.result && !run?.failed)
  useEffect(() => { scene.focusRecipe(dish,step?.group,served) }, [scene,dish,step?.group,served])
  const now = stoppedAt ?? clock + offset.current
  const active = Boolean(run?.started)
  const doneness = run && dish === 'toast' ? scrambleDoneness(run, now) : 0
  useEffect(() => { if (dish === 'toast') scene.setEggDoneness(doneness) }, [scene, dish, doneness])
  const switchRecipe = async (key: Dish) => {
    if (commandWaiting.current || dish === key) return
    commandWaiting.current = true
    if (inFlight.current) await inFlight.current
    latest.current = null
    setSnapshot(null)
    setMessage('')
    select(key)
    commandWaiting.current = false
  }
  const act = async (path: string, body: Input = {}, quiet = false) => {
    if (commandWaiting.current || (quiet && inputBusy.current)) return
    if (!quiet) { commandWaiting.current = true; setBusy(true); setMessage('') }
    if (inFlight.current) await inFlight.current
    inputBusy.current = true
    if(path==='begin-action'&&step?.action==='grind')await scene.loadGrinder()
    if(path==='commit'&&step?.id.startsWith('cheese'))scene.cutCheese(cueValue)
    if(path==='begin-action'||path==='commit'||path==='move')kitchenSound(latest.current?.saved?current(latest.current.saved.run)?.id??'':path)
    const pending = (async () => {
      try {
        accept(await call(path, dish, { ...body, seq: latest.current?.saved?.seq }))
      } catch (e) {
        setMessage((e as Error).message)
        if (latest.current) try { accept(await call('status', dish)) } catch { /* Keep the last visible state. */ }
      }
    })()
    inFlight.current = pending
    await pending
    if (inFlight.current === pending) inFlight.current = null
    inputBusy.current = false
    if (!quiet) { commandWaiting.current = false; freezeTool(null); setBusy(false) }
  }
  useEffect(() => {
    if (step?.action !== 'brew' || !active) return
    const interval = setInterval(() => { void act('move', { flow, point: pointer.current }, true) }, 250)
    return () => clearInterval(interval)
  }, [step?.id, active, flow, dish])
  useEffect(() => {
    if (!snapshot?.result || snapshot.result.total <= 90 || snapshot.saved?.credited) return
    const interval = setInterval(() => {
      if (!inputBusy.current) void call('status', dish).then(accept).catch(() => {})
    }, 2000)
    return () => clearInterval(interval)
  }, [snapshot?.result?.total, snapshot?.saved?.credited, dish])
  const visualValue = run && active ? readTool(run, now) : 0
  const age = run ? seconds(run, now) : 0
  const tactileRecipe = dish === 'cezve' || dish === 'steak'
  const cheese = run && step?.id.startsWith('cheese') ? cheeseGuide(run) : null
  const cueValue = cheese ? cheese.min + visualValue * cheese.span : visualValue
  useEffect(() => {
    if (!active || !['finish-eggs','heat-phase','rest-phase'].includes(step?.id??'')) return
    let grip: number | null = null
    const handle = (event: PointerEvent) => {
      if (event.type === 'pointerdown') {
        if (!scene.stirPoint(event)) return
        grip = event.pointerId
        canvas.setPointerCapture(grip)
      }
      if (event.pointerId !== grip) return
      event.stopImmediatePropagation()
      event.preventDefault()
      if (event.type === 'pointerup' || event.type === 'pointercancel') {
        grip = null
        scene.releaseStir()
        return
      }
      const coordinates = scene.stirPoint(event)
      if (!coordinates) return
      pointer.current = coordinates
      scene.stirAt(coordinates)
      if (performance.now() - lastGesture.current > 140) {
        lastGesture.current = performance.now()
        void act('move', { point: coordinates }, true)
      }
    }
    const events = ['pointerdown','pointermove','pointerup','pointercancel'] as const
    events.forEach(event => canvas.addEventListener(event,handle,true))
    return () => { events.forEach(event => canvas.removeEventListener(event,handle,true)); scene.releaseStir() }
  }, [active,step?.id,dish,canvas,scene])
  useEffect(() => {
    if (!active || !tactileRecipe || (step?.action !== 'aim' && step?.action !== 'amount')) return
    let pointerId: number | null = null
    const handle = (event: PointerEvent) => {
      if (event.type === 'pointerdown') {
        pointerId = event.pointerId
        canvas.setPointerCapture(pointerId)
      }
      if (event.pointerId !== pointerId) return
      event.stopImmediatePropagation()
      event.preventDefault()
      if (event.type === 'pointerup' || event.type === 'pointercancel') {
        pointerId = null
        return
      }
      const rect = canvas.getBoundingClientRect()
      if (!rect.width || !rect.height) return
      pointer.current = [Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width)), Math.max(0, Math.min(1, (event.clientY - rect.top) / rect.height))]
      scene.setActionCue(step.id, pointer.current[0], pointer.current[1], 1)
      if (performance.now() - lastGesture.current > 140) {
        lastGesture.current = performance.now()
        void act('move', { point: pointer.current }, true)
      }
    }
    const events = ['pointerdown','pointermove','pointerup','pointercancel'] as const
    events.forEach(event => canvas.addEventListener(event, handle, true))
    return () => events.forEach(event => canvas.removeEventListener(event, handle, true))
  }, [active, tactileRecipe, step?.id, step?.action, canvas, scene])
  useEffect(() => {
    if (!step || !active) { scene.setActionCue(null); return }
    const x = step.action === 'aim' ? cueValue : pointer.current[0]
    const intensity = step.action === 'amount' ? Math.min(1, (tactileRecipe ? pointer.current[0] * (step.limit ?? 1) : visualValue) / (step.limit ?? 1)) : visualValue
    scene.setActionCue(step.id, step.id === 'drip' ? .5 : x, step.id === 'drip' ? .5 : pointer.current[1], step.action === 'brew' ? flow : step.id === 'drip' ? Math.max(0, 1 - seconds(run!, now) / 9) : intensity)
  }, [scene, step?.id, active, visualValue, clock, flow, tactileRecipe])
  useEffect(()=>{
    if(!active||(step?.action!=='hold'&&step?.action!=='pour')||!pressing)return
    void act('move',{flow:1},true)
    const timer=setInterval(()=>void act('move',{flow:1},true),180)
    return ()=>{clearInterval(timer);void act('move',{flow:0,observedAt:Date.now()+offset.current})}
  },[active,step?.id,pressing])
  useEffect(()=>{
    if(!active||step?.action!=='foam')return
    const sample=()=>void act('move',{flow:pressing?0:1},true)
    sample();const interval=setInterval(sample,180);return()=>clearInterval(interval)
  },[active,step?.id,step?.action,pressing])
  const pouring=step?.action==='pour'
  const servingCup=step?.id==='cup-cezve'
  const pourLevel=run?measuredPour(run):0
  const foam=step?.id.startsWith('cezve-foam')??false
  const searing=Boolean(step&&(step.id.startsWith('steak-side')||step.id.startsWith('steak-veg')||step.id==='heat-phase'))
  useEffect(()=>{
    if(!searing||!active){
      sizzleStop.current?.()
      sizzleStop.current=null
    }
  },[searing,active,step?.id])
  useEffect(()=>()=>{sizzleStop.current?.();sizzleStop.current=null},[])
  async function beginVisibleAction(){
    if(searing){
      sizzleStop.current?.()
      sizzleStop.current=startSizzle()
    }
    await act('begin-action')
    if(!latest.current?.saved?.run.started){
      sizzleStop.current?.()
      sizzleStop.current=null
    }
  }
  useEffect(() => {
    if (dish !== 'cezve' && dish !== 'steak') return
    const progress = pouring ? pourLevel : tactileRecipe && step?.action === 'amount' ? pointer.current[0] * (step.limit ?? 1) : visualValue
    const actionProgress = step?.action === 'foam' ? run?.foamHeight??0 : step?.action === 'hold' ? Math.min(1, (run?.activeSeconds ?? 0) / (step.target ?? 1)) : progress
    scene.setSpecialRecipe({ dish, run, stepId: step?.id, elapsed: active ? seconds(run!, now) : 0, progress: actionProgress, flow: (step?.action==='hold'||step?.action==='pour') ? (pressing?1:0) : run?.flow ?? 0, served })
  }, [scene, dish, run, step?.id, active, now, pouring, pourLevel, visualValue, pressing, served])
  const needsGesture = Boolean(step && (['stir', 'spread', 'brew', 'arrange', 'grind'].includes(step.action) || step.id.startsWith('steak-side') || tactileRecipe && (step.action === 'aim' || step.action === 'amount')))
  const amountValue = tactileRecipe && step?.action === 'amount' ? pointer.current[0] * (step.limit ?? 1) : visualValue
  const target = step?.id === 'cup' ? 'Fill the cup to about four fifths by eye' :
    step?.action === 'brew' ? 'Keep a steady stream · aim for 200 ml' :
    step?.target && step.unit ? 'Target ' + step.target + ' ' + step.unit : 'Aim for the center'
  return <div className="live-kitchen">
    <audio ref={bgm} src="/audio/morning-kitchen.mp3" loop preload="metadata" onPlay={()=>setMusicPlaying(true)} onPause={()=>setMusicPlaying(false)} />
    <header className="comfort-header"><button onClick={()=>{const audio=bgm.current;if(!audio)return;if(audio.paused){localStorage.setItem('comfort.music.muted','no');void audio.play().catch(()=>{});}else{localStorage.setItem('comfort.music.muted','yes');audio.pause();}}}>{musicPlaying?'Mute music':'Play music'}</button><a href="https://balagan.live/#games">← Balagan</a><strong><img src="/comfort.svg" alt="" /> Comfort Foods</strong>
      {username ? <span>{username}</span> : ready ? <a href="/auth/start" data-l10n="Sign in">Sign in</a> : <span>Checking your kitchen…</span>}
    </header>
    <nav aria-label="Recipes" className="comfort-tabs">{(Object.keys(names) as Dish[]).map(key =>
      <button key={key} aria-pressed={dish === key} onClick={() => void switchRecipe(key)} data-l10n={names[key]}>{names[key]}</button>
    )}</nav>
    <main className="comfort-stage">
    <div className="comfort-visual" ref={host => { if (host && canvas.parentElement !== host) host.appendChild(canvas) }} />
    <section className="comfort-panel" aria-label="Recipe controls">
      <div className="comfort-top"><span>Cook as often as you like · {snapshot?.used ?? 0} starts today</span><button onClick={() => setHelp(!help)} data-l10n="Rules">Rules</button></div>
      {help && <p>There is no daily start limit. A score above 90 earns five Balagan tokens. Starting over leaves the current recipe behind.</p>}
      {served&&run?.measures.some(measure=>measure.id==='serve-'+dish)&&<ServedMedia key={dish} dish={dish}/>}
      <h1 data-l10n={names[dish]}>{names[dish]}</h1>
      {!username && ready && <p>Sign in to cook. Each recipe is free, and your progress follows your account.</p>}
      {username && snapshot && !run && <button disabled={busy} onClick={() => void act('start')} data-l10n="Start recipe">Start recipe</button>}
      {step && run && <>
        <p className="comfort-step">Step {step.group} of {recipes[dish].at(-1)?.group} · action {run.index + 1} of {recipes[dish].length}</p>
        <h2>{step.title}</h2>
        {['heat-phase','rest-phase','salt','finish-eggs'].includes(step.id) && <p>Scramble {Math.round(doneness)}% done{step.id === 'salt' ? ' · Salt near 90%' : ['finish-eggs','heat-phase','rest-phase'].includes(step.id) ? ' · Stop near 95%' : ''}</p>}
        {step.id.startsWith('egg') && <p>{run.measures.filter(m => m.id.startsWith('egg') && m.score >= 55).length}/2 usable eggs · {3 - run.measures.filter(m => m.id.startsWith('egg')).length} eggs left</p>}
        <p>{needsGesture ? step.action === 'grind' ? 'Drag steadily to turn the grinder. Only movement counts toward the 15 seconds.' : step.action === 'arrange' ? 'Tap three places to add the kiwi and arrange the toppings.' : step.action === 'brew' ? target : ['finish-eggs','heat-phase','rest-phase'].includes(step.id) ? 'Drag the spatula through the eggs in the pan, then lift it.' : tactileRecipe && step.action === 'aim' ? 'Drag the knife across the ingredient in the 3D scene, then commit the cut.' : tactileRecipe && step.action === 'amount' ? 'Drag across the 3D scene to weigh the amount, then commit.' : 'Move the utensil across the dish, then stop.' : step.action === 'prompt' || step.action === 'heat' ? '' : target}</p>
        {step.action === 'choice' ? <div className="comfort-buttons">{['sand-like','fine','coarse'].map(choice=>
          <button key={choice} disabled={busy} onClick={()=>void act('commit',{choice})}>{choice}</button>)}</div>
          : step.action === 'heat' ? <div className="comfort-buttons">{['low', 'medium', 'high'].map(choice =>
          <button key={choice} disabled={busy} onClick={() => void act('commit', { choice })}>{choice} heat</button>)}</div>
          : step.action === 'prompt' ? <button disabled={busy} onClick={() => void act('commit')}>{step.title}</button>
          : !active ? <button disabled={busy} onClick={() => void beginVisibleAction()} data-l10n="Begin action">Begin action</button>
          : <>
            {(step.action==='hold'||pouring||foam)&&<button type="button" aria-pressed={pressing}
              onPointerDown={e=>{e.currentTarget.setPointerCapture(e.pointerId);setPressing(true)}}
              onPointerUp={()=>setPressing(false)} onPointerCancel={()=>setPressing(false)} onLostPointerCapture={()=>setPressing(false)}
              onKeyDown={e=>{if(e.key===' '){e.preventDefault();setPressing(true)}}} onKeyUp={e=>{if(e.key===' '){e.preventDefault();setPressing(false)}}}
              onBlur={()=>setPressing(false)}>{foam?'Hold to lift the cezve off the heat':pouring?'Hold to tilt the jug':step.id==='cezve-blend'?'Hold the blender switch':'Hold the press against the toast'}</button>}
            {foam&&<p>Foam {Math.round((run.foamHeight??0)*100)}% · Lift near 90%, hold until below 40%, then finish the rise.</p>}
            {pouring&&<p>{step?.id==='cezve-decant'?'Coffee poured: '+Math.round(pourLevel)+' mL':servingCup?Math.round(pourLevel*100)+'% full':Math.round(pourLevel)+' mL poured'}</p>}
            {(step.action==='hold'||step.action==='grind')&&<p>{(run.activeSeconds??0).toFixed(1)} / {step.target} active seconds</p>}
            {needsGesture && <div className={'cook-control ' + step.action} aria-label="Utensil control area" onPointerDown={e => {
              e.currentTarget.setPointerCapture(e.pointerId)
              const rect = e.currentTarget.getBoundingClientRect()
              pointer.current = [(e.clientX - rect.left) / rect.width, (e.clientY - rect.top) / rect.height]
              if (['finish-eggs','heat-phase','rest-phase'].includes(step.id)) scene.stirAt(pointer.current)
              void act('move', { point: pointer.current, flow }, true)
            }} onPointerUp={() => scene.releaseStir()} onPointerCancel={() => scene.releaseStir()} onPointerMove={e => {
              if (!e.currentTarget.hasPointerCapture(e.pointerId)) return
              const rect = e.currentTarget.getBoundingClientRect()
              pointer.current = [Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width)), Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height))]
              if (['finish-eggs','heat-phase','rest-phase'].includes(step.id)) scene.stirAt(pointer.current)
              if (step.action !== 'arrange' && performance.now() - lastGesture.current > 155) {
                lastGesture.current = performance.now(); void act('move', { point: pointer.current, flow }, true)
              }
            }}><span aria-hidden="true" className="cook-tool" style={{ left: pointer.current[0] * 100 + '%', top: pointer.current[1] * 100 + '%' }} />
              {step.action === 'arrange' && run.points.map(([x, y], i) => <i key={i} style={{ left: x * 100 + '%', top: y * 100 + '%' }} />)}</div>}
            {step.action === 'brew' && <label className="flow-setting">Pour strength <input type="range" min="0" max="1" step=".01" value={flow} onChange={e => setFlow(Number(e.target.value))} /> <b>{Math.round(run.volume)} ml</b></label>}
            {step.action === 'aim' && <div className="tool-track" aria-hidden="true"><span style={{ left: cueValue * 100 + '%' }}>│</span><i style={{ left: (cheese?.target ?? .5) * 100 + '%' }} /></div>}
            {step.action === 'amount' && (step.id === 'cup' ? <div className="cup-visual" role="img" aria-label="Coffee rising in the cup"><div style={{ height: Math.min(visualValue, 1) * 100 + '%' }} /></div> :
              <strong className="measure-value">{amountValue.toFixed(1)} {step.unit}</strong>)}
            {(step.action === 'timer' || step.action === 'stir' && step.id !== 'finish-eggs') && <strong className="measure-value">{Math.floor(['heat-phase','rest-phase','finish-eggs'].includes(step.id)?run.activeSeconds??0:age)} s</strong>}
            <button data-l10n={step.action === 'timer' && step.id !== 'drip' ? 'Continue' : ['aim','amount','brew','stir','spread'].includes(step.action) ? 'Stop and commit' : undefined} disabled={busy || (pressing&&!foam) || (foam&&((run.foamHeight??1)>.40||(run.foamPeak??0)<.1)) || (pouring&&((run.flow??0)>0||pourLevel<=0)) || ((step.action==='hold'||step.action==='grind')&&(run.activeSeconds??0)<(step.target??0)-(step.action==='grind'?0:1)) || (['finish-eggs','heat-phase','rest-phase'].includes(step.id) && pathLength(run.points) < .35) || (step.id === 'bloom-wait' && age < 30)   || (step.action === 'arrange' && run.points.length < 3)} onClick={() => {
              const timed = step.action === 'aim' || !tactileRecipe && step.action === 'amount'
              if (timed) freezeTool(now)
              if(searing){sizzleStop.current?.();sizzleStop.current=null}
              void act('commit', timed ? { observedAt: now } : {})
            }}>
              {pouring?'Keep this pour':foam?'Finish this cooled rise':step.id==='cezve-blend'?'Stop blender':step.id==='steak-side1'?'Flip the steak':step.id==='steak-side2'?'Lift steak from the pan':step.id === 'drip' ? 'Lift filter' : step.action === 'arrange' ? 'Finish arrangement' : step.action === 'timer' ? 'Continue' : 'Stop and commit'}
            </button>
          </>}
        <button className="comfort-secondary" disabled={busy} onClick={() => { if (confirm('Start over and leave this recipe?')) void act('restart') }} data-l10n="Start over">Start over</button>
      </>}
      {snapshot?.result && <>
        <div className="comfort-result"><strong>{snapshot.result.total}/100</strong><span>{snapshot.result.accuracy} accuracy · {snapshot.result.plating} plating</span></div>
        <p>{snapshot.result.feedback}</p>
        <details><summary>Action scores</summary><ul>{run?.measures.map(m => <li key={m.id}>{m.title} · {m.score}/100{m.spill ? ' · spillage recorded' : ''}</li>)}</ul></details>
        {snapshot.result.total > 90 && <p>{snapshot.saved?.credited ? '5 Balagan tokens credited.' : '5 Balagan tokens earned. Credit is processing.'}</p>}
        <button disabled={busy} onClick={() => void act('start')} data-l10n="Cook again">Cook again</button>
        {!run?.failed && <button className="comfort-secondary" onClick={() => {
          const link = document.createElement('a')
          try { link.href = scene.capturePlate(); link.download = 'comfort-foods.png'; link.click() }
          catch { setMessage('This browser could not capture the plate.') }
        }} data-l10n="Capture plate">Capture plate</button>}
      </>}
      <p role="status">{message}</p>
    </section>
    </main>

  </div>
}
