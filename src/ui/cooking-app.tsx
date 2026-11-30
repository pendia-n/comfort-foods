import { useEffect, useMemo, useState } from 'react'
import type { CookingScene } from '../game/cooking/scene'
import { rateCook } from '../game/cooking/scoring'
import { elapsedSince, persistProgress, readProgress, resetProgress, STEP_NAMES, type CookingProgress, type PlateStyle } from '../game/cooking/progress'
import type { CookRating } from '../game/cooking/scoring'
import { ActionChallenge } from './action-challenge'

type Props = { scene: CookingScene }
const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(max, n))
const fmt = (n: number) => `${Math.floor(n / 60)}:${String(Math.floor(n % 60)).padStart(2, '0')}`

export function CookingApp({ scene }: Props) {
  const [progress, setProgress] = useState<CookingProgress>(() => readProgress())
  const [now, setNow] = useState(Date.now())
  const [apiRating, setApiRating] = useState<CookRating | null>(null)
  const rating = useMemo(() => apiRating ?? rateCook(progress), [apiRating, progress])
  const step = progress.currentStep

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 500)
    return () => window.clearInterval(timer)
  }, [])
  useEffect(() => { scene.setProgress(progress) }, [scene, progress])
  useEffect(() => {
    if (!progress.complete) return
    let canceled = false
    fetch('/api/rate', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(progress) })
      .then(async response => { if (response.ok) return await response.json() as CookRating; throw new Error('Hono API not available in this host') })
      .then(result => { if (!canceled) setApiRating(result) })
      .catch(() => { if (!canceled) setApiRating(rateCook(progress)) })
    return () => { canceled = true }
  }, [progress.complete, progress.startedAt])

  const change = (update: (current: CookingProgress) => CookingProgress) => {
    setProgress(current => {
      const next = update(current)
      persistProgress(next)
      return next
    })
  }
  const nextStep = (p: CookingProgress, stepNumber = p.currentStep + 1): CookingProgress => ({
    ...p, currentStep: stepNumber, heatPhase: null, heatPhaseStartedAt: null,
  })
  const reset = () => {
    if (!window.confirm('Start a fresh toast? Your current cooking session will be cleared.')) return
    setProgress(resetProgress())
    setApiRating(null)
  }

  const stepClock = step === 3 ? elapsedSince(progress.nattoMixStartedAt, now) : elapsedSince(progress.heatPhaseStartedAt, now)
  const phaseTarget = 30
  const phasePercent = clamp(stepClock / phaseTarget * 100, 0, 100)
  const nattoPercent = clamp(elapsedSince(progress.nattoMixStartedAt, now) / 60 * 100, 0, 100)
  const doneSteps = progress.complete ? 13 : step

  const addCut = (stop = 50) => change(p => {
    if (p.currentStep !== 0 || p.cheeseCuts >= 4) return p
    const cheeseCuts = Math.min(4, p.cheeseCuts + 1)
    const cheeseWidths = [...p.cheeseWidths, stop]
    return cheeseCuts >= 4 ? nextStep({ ...p, cheeseCuts, cheeseWidths }, 1) : { ...p, cheeseCuts, cheeseWidths }
  })
  const addPanButter = () => change(p => nextStep({ ...p, panButter: true }, 2))
  const openPack = () => change(p => {
    const next = { ...p, nattoOpened: true }
    return next.mustardAdded ? nextStep(next, 3) : next
  })
  const addMustard = () => change(p => {
    const mustardPortions = Math.min(4, p.mustardPortions + 1)
    const next = { ...p, mustardPortions, mustardAdded: mustardPortions >= 4 }
    return next.nattoOpened ? nextStep(next, 3) : next
  })
  const startOrFinishNatto = () => change(p => {
    if (p.nattoMixStartedAt === null) return { ...p, nattoMixStartedAt: Date.now() }
    const seconds = elapsedSince(p.nattoMixStartedAt)
    return nextStep({ ...p, nattoMixSeconds: seconds, nattoMixStartedAt: null }, 4)
  })
  const crackEgg = (force = 50) => change(p => {
    if (p.eggCrackQuality.length >= 3 || p.eggsCracked >= 2) return p
    const usable = force >= 30 && force <= 72
    const quality = usable ? Math.max(0, 100 - Math.abs(force - 50) * 3) : 0
    const eggCrackQuality = [...p.eggCrackQuality, quality]
    const eggsCracked = p.eggsCracked + (usable ? 1 : 0)
    const eggsWasted = p.eggsWasted + (usable ? 0 : 1)
    return eggsCracked >= 2 ? nextStep({ ...p, eggCrackQuality, eggsCracked, eggsWasted }, 5) : { ...p, eggCrackQuality, eggsCracked, eggsWasted }
  })
  const selectHeat = (heatLevel: 'low' | 'medium' | 'high') => change(p => {
    const next = { ...p, heatLevel }
    return next.initialStirs >= 5 ? nextStep(next, 6) : next
  })
  const stirStart = () => change(p => {
    const initialStirs = p.initialStirs + 1
    return initialStirs >= 5 && p.heatLevel ? nextStep({ ...p, initialStirs }, 6) : { ...p, initialStirs }
  })
  const breakYolk = () => change(p => {
    const yolksBroken = Math.min(2, p.yolksBroken + 1)
    return yolksBroken >= 2 ? nextStep({ ...p, yolksBroken, heatPhase: null }, 7) : { ...p, yolksBroken }
  })
  const advanceHeatCycle = () => change(p => {
    const elapsed = elapsedSince(p.heatPhaseStartedAt)
    if (p.heatPhase === null) return { ...p, heatPhase: 'heat', heatPhaseStartedAt: Date.now() }
    if (p.heatPhase === 'heat') return { ...p, heatSeconds: p.heatSeconds + elapsed, heatPhase: 'off', heatPhaseStartedAt: Date.now() }
    const heatCycles = p.heatCycles + 1
    const updated = { ...p, offSeconds: p.offSeconds + elapsed, heatCycles, heatPhase: null, heatPhaseStartedAt: null }
    return heatCycles >= 2 ? nextStep(updated, 8) : { ...updated, heatPhase: 'heat' as const, heatPhaseStartedAt: Date.now() }
  })
  const movePan = (onHeat: boolean) => change(p => {
    if (p.currentStep !== 7) return p
    if (onHeat) {
      if (p.heatPhase === 'off') {
        const heatCycles = p.heatCycles + 1
        const updated = { ...p, offSeconds: p.offSeconds + elapsedSince(p.heatPhaseStartedAt), heatCycles, heatPhase: 'heat' as const, heatPhaseStartedAt: Date.now() }
        return heatCycles >= 2 ? nextStep(updated, 8) : updated
      }
      return p.heatPhase === null ? { ...p, heatPhase: 'heat', heatPhaseStartedAt: Date.now() } : p
    }
    if (p.heatPhase === 'heat') return { ...p, heatSeconds: p.heatSeconds + elapsedSince(p.heatPhaseStartedAt), heatPhase: 'off', heatPhaseStartedAt: Date.now() }
    return p.heatPhase === null ? { ...p, heatPhase: 'off', heatPhaseStartedAt: Date.now() } : p
  })
  const stirNatto = () => change(p => {
    if (p.currentStep !== 3 || !p.nattoOpened || !p.mustardAdded) return p
    if (p.nattoMixStartedAt === null) return { ...p, nattoMixStartedAt: Date.now() }
    const seconds = elapsedSince(p.nattoMixStartedAt)
    if (seconds >= 60) return nextStep({ ...p, nattoMixSeconds: seconds, nattoMixStartedAt: null }, 4)
    return { ...p, nattoMixSeconds: seconds }
  })
  useEffect(() => {
    scene.setInteractionHandlers({ onCheeseCut: addCut, onPanMoved: movePan, onOpenNatto: openPack, onAddMustard: addMustard, onStirNatto: stirNatto, onOtherDishMove: () => {} })
    return () => scene.setInteractionHandlers(null)
  }, [scene, addCut, movePan, openPack, addMustard, stirNatto])
  const addSalt = (grams = 2) => change(p => nextStep({ ...p, saltGrams: grams, saltShakes: p.saltShakes + 1 }, 9))
  const stirEgg = () => change(p => ({ ...p, doneness: Math.min(100, p.doneness + 1) }))
  const finishEgg = () => change(p => nextStep(p, 10))
  const addToastButter = () => change(p => ({ ...p, toastButterGrams: p.toastButterGrams ?? 3 }))
  const addCheese = () => change(p => nextStep({ ...p, cheeseOnToast: true }, 11))
  const addNatto = () => change(p => nextStep({ ...p, nattoSpoons: p.nattoSpoons ?? 1 }, 12))
  const addEgg = () => change(p => ({ ...p, eggOnToast: true }))
  const drizzleOil = () => change(p => ({ ...p, oilMl: p.oilMl ?? 1 }))
  const serve = () => {
    const finished = { ...progress, plated: true, complete: true, currentStep: 13 }
    persistProgress(finished)
    setProgress(finished)
    setApiRating(null)
  }
  const capturePlate = () => {
    const canvas = document.querySelector('canvas')
    if (!(canvas instanceof HTMLCanvasElement)) return
    try {
      const link = document.createElement('a')
      link.href = canvas.toDataURL('image/png')
      link.download = `toastworks-plate-${new Date().toISOString().slice(0, 10)}.png`
      link.click()
      change(p => ({ ...p, screenshotTaken: true }))
    } catch { /* Some browsers can block WebGL screenshots when textures are unavailable. */ }
  }

  const setRange = (key: 'saltGrams' | 'toastButterGrams' | 'nattoSpoons' | 'oilMl', value: number) => change(p => ({ ...p, [key]: value }))
  const stepComplete = (index: number) => progress.complete || index < step

  return (
    <div className="game-shell">
      <header className="topbar">
        <a className="wordmark" href="#" aria-label="Toastworks home"><span className="brand-mark">t</span><span>toastworks<small>little kitchen, big comfort</small></span></a>
        <div className="top-status"><span className="autosave-dot" /> Saved on this device <span className="status-separator">·</span> No account needed</div>
        <button className="reset-button" onClick={reset}>{progress.complete ? 'Make another' : 'Start over'}</button>
      </header>

      <main className="workspace">
        <aside className="recipe-card glass-card">
          <div className="eyebrow">TODAY’S LITTLE RECIPE <span>01 / 01</span></div>
          <h1>Cheese & natto<br /><em>egg toast</em></h1>
          <p className="recipe-intro">A patient, buttery scramble with a savory natto finish. Take it one small step at a time.</p>
          <div className="recipe-tags"><span>≈ 4 min</span><span>13 gentle steps</span></div>
          <div className="steps-heading"><span>COOKING FLOW</span><span>{String(doneSteps).padStart(2, '0')} / 13</span></div>
          <ol className="step-list">
            {STEP_NAMES.map((name, index) => <li key={name} className={`${index === step && !progress.complete ? 'is-current' : ''} ${stepComplete(index) ? 'is-done' : ''}`}>
              <span className="step-marker">{stepComplete(index) ? '✓' : String(index + 1).padStart(2, '0')}</span><span>{name}</span>
            </li>)}
          </ol>
          <div className="recipe-foot"><span className="tiny-spark">✳</span> Nothing expires. Come back whenever.</div>
        </aside>

        <section className="cook-area" aria-label="Cooking actions">
          <div className="scene-caption"><span className="live-dot" /> THE LITTLE KITCHEN <span>·</span> {progress.complete ? 'DISH SERVED' : `STEP ${String(Math.min(step + 1, 13)).padStart(2, '0')}`}</div>
          <div className="scene-label scene-label-pan">SCRAMBLE PAN</div>
          <div className="scene-label scene-label-board">TOAST & PLATE</div>
          <div className="action-card glass-card">
            {progress.complete ? <Results rating={rating} onAgain={reset} onCapture={capturePlate} captured={progress.screenshotTaken} /> : <>
              <div className="action-kicker">STEP {String(step + 1).padStart(2, '0')} <span>/ 13</span></div>
              <h2>{STEP_NAMES[step]}</h2>
              <p className="action-copy">{stepCopy(step, progress)}</p>
              <StepAction
                step={step} progress={progress} now={now} stepClock={stepClock} phasePercent={phasePercent} nattoPercent={nattoPercent}
                onCut={addCut} onPanButter={addPanButter} onOpenPack={openPack} onMustard={addMustard}
                onMix={startOrFinishNatto} onCrack={crackEgg} onHeat={selectHeat} onStirStart={stirStart}
                onBreak={breakYolk} onHeatCycle={advanceHeatCycle} onSalt={addSalt} onSaltAmount={v => setRange('saltGrams', v)}
                onStirEgg={stirEgg} onFinishEgg={finishEgg} onButterAmount={v => setRange('toastButterGrams', v)}
                onAddButter={addToastButter} onAddCheese={addCheese} onNattoAmount={v => setRange('nattoSpoons', v)}
                onAddNatto={addNatto} onAddEgg={addEgg} onOilAmount={v => setRange('oilMl', v)}
                onDrizzle={drizzleOil} onPlateStyle={style => change(p => ({ ...p, plateStyle: style }))} onServe={serve}
              />
            </>}
          </div>
          <div className="scene-note"><span>✦</span> Drag the knife across the whole cheese to cut it. Drag the pan on/off the burner; pull the natto flap open, move the mustard sachet, and stir with chopsticks. Empty space orbits.</div>
        </section>

        <aside className="side-card glass-card">
          <div className="side-heading">YOUR COOK <span className="small-leaf">✳</span></div>
          <div className="doneness-block">
            <div className="doneness-title"><span>Egg doneness</span><b>{Math.round(progress.doneness)}%</b></div>
            <div className="meter"><i style={{ width: `${progress.doneness}%` }} /></div>
            <div className="meter-labels"><span>soft</span><span>recipe target 95%</span><span>set</span></div>
          </div>
          <div className="mini-receipt">
    <div><span>Cheese pieces</span><b>{progress.cheeseCuts === 0 ? 'whole brick' : `${progress.cheeseCuts+1} / 5 pieces`}</b></div>
            <div><span>Eggs</span><b>{progress.eggsCracked} / 2 cracked</b></div>
            <div><span>Natto mix</span><b>{Math.round(progress.nattoMixStartedAt ? elapsedSince(progress.nattoMixStartedAt, now) : progress.nattoMixSeconds)} / 60 sec</b></div>
            <div><span>Heat rhythm</span><b>{progress.heatCycles} / 2 cycles</b></div>
          </div>
          <div className="rating-preview">
            <div className="preview-label">STEP ACCURACY SO FAR</div>
            <div className="preview-score">{progress.complete ? rating.accuracy : estimateAccuracy(progress)}<small>%</small></div>
            <div className="preview-caption">{progress.complete ? `${rating.plating}% plating quality` : 'A friendly estimate, not a grade you can fail.'}</div>
          </div>
          <div className="side-tip"><span>✳</span><p>Learning note<br /><b>{step < 5 ? 'A little patience gives the toast its warmth.' : step < 10 ? 'Low heat keeps scrambled eggs soft.' : 'Leave the plate rim clear for a tidy finish.'}</b></p></div>
        </aside>
      </main>
      <footer className="footer-note"><span>Made for a calm little cooking break.</span><span>Rule-based scoring · No AI · Your progress stays in this browser</span></footer>
    </div>
  )
}

function stepCopy(step: number, p: CookingProgress): string {
  const copy = [
    'Watch the knife sweep quickly over the whole white-cheese brick. Stop once to make a cut. Each cut is permanent; after four cuts you will have five pieces.',
    'The pan is still cold. Add a small pat of butter before turning on the heat.',
    'Drag the pale natto-pack flap outward to open it, then drag the yellow mustard sachet onto the pack. Buttons are fallbacks.',
    'Drag the chopsticks into the open pack and stir. The one-minute timer starts on the first stir and continues if you reload or step away.',
    'Crack two eggs into the pan. Tap twice; no hurry.',
    'Choose low heat, then give the eggs and butter five calm stirs.',
    'Break both yolks so they can join the whites before the scramble sets.',
    'Move the pan onto the lit burner, then lift and drag it away to stir off heat. Return it to the burner to continue; buttons are fallbacks.',
    'The eggs are around 90% set. Choose a light pinch, then add the salt.',
    'Stir in small motions toward 95%. Stop when the meter reaches the recipe mark.',
    'Spread 3 g of butter on the toast, then lay your five cheese slices over it.',
    'Add one spoonful of the mustard natto over the cheese.',
    'Add the soft eggs, choose your arrangement, drizzle olive oil, then place it for serving.',
  ]
  if (step === 3 && p.nattoMixStartedAt !== null) return 'Keep stirring with the chopsticks until the minute is up, then stir once more to finish. The timer continues if you reload.'
  if (step === 7 && p.heatPhase === 'heat') return 'The pan is on the burner. Let the 30-second phase finish, then drag it off the stove to stir.'
  if (step === 7 && p.heatPhase === 'off') return 'The pan is off the burner. Stir gently for 30 seconds, then drag it back over the heat source.'
  return copy[step] ?? ''
}

function StepAction(props: {
  step: number; progress: CookingProgress; now: number; stepClock: number; phasePercent: number; nattoPercent: number;
  onCut(value: number): void; onPanButter(): void; onOpenPack(): void; onMustard(): void; onMix(): void; onCrack(value: number): void;
  onHeat(value: 'low' | 'medium' | 'high'): void; onStirStart(): void; onBreak(): void; onHeatCycle(): void; onSalt(value: number): void;
  onSaltAmount(value: number): void; onStirEgg(): void; onFinishEgg(): void; onButterAmount(value: number): void;
  onAddButter(): void; onAddCheese(): void; onNattoAmount(value: number): void; onAddNatto(): void; onAddEgg(): void;
  onOilAmount(value: number): void; onDrizzle(): void; onPlateStyle(value: PlateStyle): void; onServe(): void;
}) {
  const { step, progress: p } = props
  if (step === 0) { const last = p.cheeseCuts ? Math.max(...p.cheeseWidths) : 0; const low = p.cheeseCuts === 0 ? 8 : last + 5; const high = [60,75,85,95][p.cheeseCuts] ?? 95; const target = last + (100-last)/(5-p.cheeseCuts); return <div className="action-controls"><div className="slice-counter"><div className="cheese-visual"><span /></div><div><b>{p.cheeseCuts+1} / 5 pieces</b><small>{p.cheeseCuts===0?'whole brick':'each cut is final'} · stop left to right</small></div></div><ActionChallenge kind="slice" title={`Cut line ${p.cheeseCuts+1} / 4`} target="four cut positions · make five pieces as even as possible" targetValue={target} range={[low,high]} onStop={v=>props.onCut(v)} actionLabel="STOP KNIFE · CUT DOWN"/></div> }
  if (step === 1) return <div className="action-controls"><div className="ingredient-status"><span className="ingredient-icon butter-icon">◆</span><span>Pan temperature <b>Cold</b></span><span className="pill-ok">ready</span></div><button className="primary-action" onClick={props.onPanButter}>Add butter to cold pan <span>↗</span></button></div>
  if (step === 2) return <div className="action-controls"><div className="live-procedure"><span className="procedure-hand">✋</span><span>Open natto pack · sweep mustard across the opening</span><b>{p.mustardPortions} / 4 sachet presses</b></div><ActionChallenge kind="squeeze" title="Mustard squeeze" target="four 25% portions inside the pack" targetValue={12.5} range={[0,25]} disabled={p.mustardPortions>=4} onStop={props.onMustard} actionLabel={`SQUEEZE ${Math.min(4,p.mustardPortions+1)} / 4 · SWEEP`} /></div>
  if (step === 3) {
    const seconds = p.nattoMixStartedAt ? elapsedSince(p.nattoMixStartedAt, props.now) : p.nattoMixSeconds
    return <div className="action-controls"><div className="timer-row"><span>Mixing time</span><b>{fmt(seconds)} <small>/ 1:00</small></b></div><div className="meter timer-meter"><i style={{ width: `${props.nattoPercent}%` }} /></div><button className="primary-action" onClick={props.onMix}>{p.nattoMixStartedAt ? 'Finish mixing · tap fallback' : 'Start stirring · tap fallback'} <span>↗</span></button><small className="micro-note">Or drag the chopsticks into the open pack and move them to stir; early finish changes the score.</small></div>
  }
  if (step === 4) return <div className="action-controls"><div className="egg-counter"><span className="egg-shape" /><span className="egg-shape" /><b>{p.eggsCracked} / 2 · {p.eggsWasted} wasted</b></div><ActionChallenge kind="crack" title={`Egg swing ${p.eggCrackQuality.length+1} / 3`} target="medium swing force · stop on the pan edge" targetValue={50} range={[0,100]} onStop={v=>props.onCrack(v)} disabled={p.eggCrackQuality.length>=3} actionLabel="STOP SWING · IMPACT"/></div>
  if (step === 5) return <div className="action-controls"><div className="heat-selector"><span>Stove setting</span>{(['low', 'medium', 'high'] as const).map(level => <button key={level} onClick={() => props.onHeat(level)} className={p.heatLevel === level ? 'selected' : ''}>{level}</button>)}</div><div className="stir-progress"><span>Gentle stirs</span><b>{p.initialStirs} / 5</b></div><button className="primary-action" disabled={!p.heatLevel} onClick={props.onStirStart}>Stir once <span>↗</span></button></div>
  if (step === 6) return <div className="action-controls"><div className="yolk-progress"><span className={p.yolksBroken > 0 ? 'broken' : ''}>Yolk 1</span><span className={p.yolksBroken > 1 ? 'broken' : ''}>Yolk 2</span></div><button className="primary-action" onClick={props.onBreak}>Break yolk {p.yolksBroken + 1} <span>↗</span></button></div>
  if (step === 7) return <div className="action-controls"><div className="timer-row"><span>{p.heatPhase === 'heat' ? 'On low heat' : p.heatPhase === 'off' ? 'Off heat · keep stirring' : 'Next: 30 seconds on heat'}</span><b>{p.heatCycles} <small>/ 2 cycles</small></b></div><div className="meter timer-meter"><i style={{ width: `${props.phasePercent}%` }} /></div><div className="timer-caption">{p.heatPhase ? `${Math.min(30, Math.floor(props.stepClock))} / 30 seconds` : `${Math.round(p.heatSeconds)}s on · ${Math.round(p.offSeconds)}s off`}</div><button className="primary-action" onClick={props.onHeatCycle}>{!p.heatPhase ? 'Start heat · tap fallback' : p.heatPhase === 'heat' ? 'Lift pan · tap fallback' : 'Return pan · tap fallback'} <span>↗</span></button><small className="micro-note">Or drag the pan off/on the burner; the clock follows each move.</small></div>
  if (step === 8) return <div className="action-controls"><ActionChallenge kind="salt" title="Salt shaker" target="2 g · one chosen shake" targetValue={2} range={[0,5]} onStop={v=>props.onSalt(v)} actionLabel="STOP SHAKING · ADD SALT"/></div>
  if (step === 9) return <div className="action-controls"><div className="doneness-title"><span>Scramble doneness</span><b>{Math.round(p.doneness)}%</b></div><div className="meter"><i style={{ width: `${p.doneness}%` }} /></div><div className="doneness-actions"><button className="soft-action" onClick={props.onStirEgg}>Stir gently +1%</button><button className="primary-action compact-primary" disabled={p.doneness < 95} onClick={props.onFinishEgg}>Finish at {Math.round(p.doneness)}% <span>↗</span></button></div></div>
  if (step === 10) return <div className="action-controls"><label className="range-label">Toast butter <b>{(p.toastButterGrams ?? 3).toFixed(1)} g</b><input type="range" min="0" max="6" step="0.1" value={p.toastButterGrams ?? 3} onChange={e => props.onButterAmount(Number(e.target.value))} /></label><div className="two-actions"><button className={`soft-action ${p.toastButterGrams !== null ? 'action-done' : ''}`} onClick={props.onAddButter}>{p.toastButterGrams !== null ? '✓ Butter spread' : 'Spread butter'}</button><button className="primary-action compact-primary" disabled={p.toastButterGrams === null} onClick={props.onAddCheese}>Lay five slices <span>↗</span></button></div></div>
  if (step === 11) return <div className="action-controls"><label className="range-label">Natto amount <b>{(p.nattoSpoons ?? 1).toFixed(1)} spoon</b><input type="range" min="0" max="2" step="0.1" value={p.nattoSpoons ?? 1} onChange={e => props.onNattoAmount(Number(e.target.value))} /></label><button className="primary-action" onClick={props.onAddNatto}>Spoon natto on top <span>↗</span></button></div>
  if (step === 12) return <div className="action-controls final-actions"><div className="two-actions"><button className={`soft-action ${p.eggOnToast ? 'action-done' : ''}`} onClick={props.onAddEgg}>{p.eggOnToast ? '✓ Eggs on toast' : 'Add scrambled eggs'}</button><button className={`soft-action ${p.oilMl !== null ? 'action-done' : ''}`} onClick={props.onDrizzle}>{p.oilMl !== null ? '✓ Olive oil' : 'Drizzle olive oil'}</button></div><label className="range-label">Oil <b>{(p.oilMl ?? 1).toFixed(1)} ml</b><input type="range" min="0" max="3" step="0.1" value={p.oilMl ?? 1} onChange={e => props.onOilAmount(Number(e.target.value))} /></label><div className="plate-choices"><span>Arrangement</span>{(['balanced', 'crescent', 'scattered'] as const).map(style => <button key={style} className={p.plateStyle === style ? 'selected' : ''} onClick={() => props.onPlateStyle(style)}>{style}</button>)}</div><button className="primary-action" disabled={!p.eggOnToast || p.oilMl === null} onClick={props.onServe}>Plate & serve <span>↗</span></button></div>
  return null
}

function estimateAccuracy(p: CookingProgress): number {
  const done = p.currentStep
  if (!done) return 0
  const scores = rateCook(p).steps.slice(0, done).map(item => item.score)
  return Math.round(scores.reduce((sum, n) => sum + n, 0) / scores.length)
}

function Results({ rating, onAgain, onCapture, captured }: { rating: CookRating; onAgain: () => void; onCapture: () => void; captured: boolean }) {
  return <div className="result-card">
    <div className="result-overline">FRESH FROM YOUR LITTLE KITCHEN</div>
    <div className="result-number">{rating.total}<small>/100</small></div>
    <h2>{rating.grade}</h2>
    <div className="result-scores"><div><span>Step accuracy</span><b>{rating.accuracy}%</b></div><div><span>Plating</span><b>{rating.plating}%</b></div></div>
    <div className="recommendation"><span>✳</span><p><small>ONE THING TO TRY NEXT TIME</small><b>{rating.recommendation}</b></p></div>
    <div className="step-review"><b>Step-by-step review</b>{rating.steps.map((item, i) => <div className="review-row" key={item.name}><span>{String(i + 1).padStart(2, '0')} · {item.name}</span><b>{Math.round(item.score)}%</b></div>)}</div>
    <button className="primary-action" onClick={onCapture}>{captured ? 'Capture plate again' : 'Camera · capture finished plate'} <span>↗</span></button>
    <button className="soft-action" onClick={onAgain}>Cook another toast</button>
  </div>
}
