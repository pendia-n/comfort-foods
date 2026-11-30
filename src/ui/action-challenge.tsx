import { useEffect, useState } from 'react'

type ChallengeKind = 'scoop' | 'slice' | 'pour' | 'spiral' | 'squeeze' | 'crack' | 'salt' | 'spread'
type Props = { kind: ChallengeKind; title: string; target: string; targetValue: number; range?: [number, number]; stoppedValue?: number | null; disabled?: boolean; onStop: (value: number) => void; actionLabel?: string; objectVisual?: string; advanceLabel?: string }
const captions: Record<ChallengeKind, { tool: string; object: string; action: string }> = {
  scoop: { tool: '🥄', object: '🥣', action: 'SCOOP IN · LIFT OUT' }, slice: { tool: '🔪', object: '🧀', action: 'SLIDE · STOP · CUT DOWN' }, pour: { tool: '🫗', object: '🥣', action: 'TIP · STREAM · STOP' }, spiral: { tool: '🫖', object: '◉', action: 'CIRCLE OUTSIDE → CENTER' }, squeeze: { tool: '🤏', object: '🟨', action: 'SWEEP ACROSS OPEN PACK' }, crack: { tool: '✋', object: '🍳', action: 'SWING · STOP ON PAN EDGE' }, salt: { tool: '🧂', object: '🍳', action: 'SHAKE · STOP THE POUR' }, spread: { tool: '🔪', object: '🍞', action: 'HOVER · LOWER · SPREAD' },
}

/** A small playable timing lane: the stop is captured from the live motion, not from a form field. */
export function ActionChallenge({ kind, title, target, targetValue, range = [targetValue * 0.35, targetValue * 1.8], stoppedValue, disabled, onStop, actionLabel, objectVisual, advanceLabel }: Props) {
  const [phase, setPhase] = useState(0)
  const [motion, setMotion] = useState(0)
  const [stopped, setStopped] = useState<number | null>(null)
  useEffect(() => {
    if (stopped !== null) return
    let raf = 0
    const start = performance.now()
    const tick = (now: number) => {
      const t = (now - start) / 1000
      setMotion((Math.sin(t * 4.6 + phase * 1.9) + 1) / 2)
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [stopped, phase])
  const currentValue = range[0] + motion * (range[1] - range[0])
  const current = stoppedValue ?? stopped
  const done = current !== null
  const stop = () => {
    if (disabled || done) return
    const recorded = Math.round(currentValue * 10) / 10
    setStopped(recorded)
    onStop(recorded)
  }
  const reset = () => { setStopped(null); setPhase(value => value + 1) }
  const visual = objectVisual ? { ...captions[kind], object: objectVisual } : captions[kind]
  const handLeft = `${12 + motion * 70}%`
  return <section className={`action-challenge challenge-${kind}`} aria-label={`${title} interactive challenge`}>
    <div className="challenge-heading"><span>LIVE ACTION · WATCH THE TOOL</span><b>{done ? `${(current ?? 0).toFixed(1)} ${kind==='slice'?'% position':kind==='crack'?'force':kind==='spiral'?'depth':'g'}` : 'MOVING'}</b></div>
    <div className={`challenge-stage ${done ? 'is-stopped' : ''}`}>
      <div className="stage-light" />
      <div className="stage-worktop" />
      <div className="stage-prop" aria-hidden="true">{visual.object}</div>
      <div className="stage-hand" style={{ left: done ? handLeft : handLeft, transform: `translateX(-50%) rotate(${done ? 0 : (motion - .5) * 16}deg)` }} aria-hidden="true">{visual.tool}</div>
      {kind === 'slice' && <div className="stage-blade" style={{ left: handLeft, transform: `translateX(-50%) rotate(${done ? 90 : 0}deg)` }} aria-hidden="true" />}
      {kind === 'pour' && <div className="stage-stream" style={{ opacity: done ? 0 : .2 + motion * .8, height: `${18 + motion * 46}px`, left: handLeft }} />}
      <div className="target-mark" style={{ left: `${12 + (targetValue - range[0]) / (range[1] - range[0]) * 76}%` }}><i />TARGET</div>
      <div className="live-readout" aria-live="polite">{done ? `STOPPED · ${(current ?? 0).toFixed(1)} ${kind==='slice'?'%':kind==='crack'?'force':kind==='spiral'?'depth':'g'}` : `LIVE · ${currentValue.toFixed(1)} ${kind==='slice'?'%':kind==='crack'?'force':kind==='spiral'?'depth':'g'}`}</div>
    </div>
    <div className="challenge-lane"><div className="lane-target" style={{ left: `${12 + (targetValue - range[0]) / (range[1] - range[0]) * 76}%` }} /><div className="lane-cursor" style={{ left: handLeft }} /></div>
    <div className="challenge-footer"><span>{visual.action}<small>Target: {target}</small></span>{done
      ? <button className="primary-action" onClick={reset} disabled={disabled}>{advanceLabel ?? (kind === 'slice' ? 'Next cut →' : kind === 'crack' ? 'Use next egg →' : 'Continue →')}</button>
      : <button className="primary-action challenge-stop" onClick={stop} disabled={disabled}>{actionLabel ?? 'STOP ACTION'}</button>}</div>
  </section>
}
