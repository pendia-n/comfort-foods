import type { CookingProgress } from './progress'

export type StepRating = { name: string; score: number; note: string; tip: string }
export type CookRating = {
  total: number
  accuracy: number
  plating: number
  grade: string
  recommendation: string
  steps: StepRating[]
}

const clamp = (value: number, min = 0, max = 100) => Math.max(min, Math.min(max, value))
const near = (actual: number, target: number, tolerance: number) => clamp(100 - Math.abs(actual - target) / tolerance * 100)

export function rateCook(p: CookingProgress): CookRating {
  const steps: StepRating[] = [
    { name: 'Cheese slices', score: (p.cheeseCuts === 5 ? 55 : clamp(100 - Math.abs(5 - p.cheeseCuts) * 16)) + (p.cheeseWidths.length ? p.cheeseWidths.reduce((s,w,i)=>s+near(w,(i+1)*20,20),0)/p.cheeseWidths.length*.45 : 45), note: `${p.cheeseCuts} knife stops · ${p.cheeseWidths.map(w=>Math.round(w)).join(', ')}`, tip: 'Watch the moving knife and stop at evenly spaced points across the brick.' },
    { name: 'Butter in cold pan', score: p.panButter ? 100 : 0, note: p.panButter ? 'Butter added before heat' : 'Butter step skipped', tip: 'Add the butter while the pan is still cold, then bring it up to low heat.' },
    { name: 'Natto preparation', score: p.nattoOpened && p.mustardAdded ? near(p.mustardPortions*25,100,100) : p.nattoOpened || p.mustardPortions ? 60 : 0, note: `${p.nattoOpened ? 'Pack open' : 'Pack not opened'} · ${p.mustardPortions}/4 mustard portions`, tip: 'Sweep the sachet across the opened pack and use all four 25% presses inside.' },
    { name: 'Natto mixing', score: near(p.nattoMixSeconds, 60, 60), note: `${Math.round(p.nattoMixSeconds)} seconds mixed`, tip: 'Give the natto the full minute of stirring for a more even, glossy mix.' },
    { name: 'Eggs', score: p.eggsCracked === 2 ? (p.eggCrackQuality.slice(0,2).reduce((s,v)=>s+v,0)/2) : clamp(p.eggsCracked * 48) - p.eggsWasted*10, note: `${p.eggsCracked} usable eggs · ${p.eggsWasted} wasted of 3`, tip: 'Stop the hand swing at medium force; too little or too much wastes an egg.' },
    { name: 'Low-heat start', score: (p.heatLevel === 'low' ? 70 : p.heatLevel === 'medium' ? 48 : p.heatLevel === 'high' ? 28 : 0) + clamp(p.initialStirs * 6, 0, 30), note: `${p.heatLevel ?? 'No heat'} · ${p.initialStirs} stirs`, tip: 'Choose low heat and stir gently from the beginning to keep the curds tender.' },
    { name: 'Yolks', score: p.yolksBroken === 2 ? 100 : clamp(p.yolksBroken * 48), note: `${p.yolksBroken} of 2 yolks broken`, tip: 'Break both yolks into the whites before the scramble thickens.' },
    { name: 'Heat/rest rhythm', score: clamp(100 - (Math.abs(p.heatSeconds - 60) + Math.abs(p.offSeconds - 60)) / 2.4), note: `${Math.round(p.heatSeconds)}s on · ${Math.round(p.offSeconds)}s off`, tip: 'Try two calm 30-second heat phases, each followed by 30 seconds off the burner while stirring.' },
    { name: 'Salt timing', score: p.saltGrams === null ? 0 : near(p.saltGrams, 2, 2), note: p.saltGrams === null ? 'No salt added' : `${p.saltGrams.toFixed(1)} g shaken at 85%`, tip: 'Stop the moving shaker near 2 g, when the scramble reaches about 85%.' },
    { name: 'Egg doneness', score: near(p.doneness, 95, 5), note: `${Math.round(p.doneness)}% game doneness`, tip: 'Stop stirring close to 95%; residual warmth will carry the eggs the rest of the way.' },
    { name: 'Toast base', score: (p.toastButterGrams === null ? 0 : near(p.toastButterGrams, 3, 3) * 0.55) + (p.cheeseOnToast ? 45 : 0), note: `${p.toastButterGrams ?? 0} g butter · ${p.cheeseOnToast ? 'cheese layered' : 'no cheese'}`, tip: 'Use about 3 g butter and lay all five cheese slices neatly across the toast.' },
    { name: 'Natto topping', score: p.nattoSpoons === null ? 0 : near(p.nattoSpoons, 1, 1), note: p.nattoSpoons === null ? 'Not added' : `${p.nattoSpoons.toFixed(1)} spoonful`, tip: 'A single even spoonful gives the natto room to show without hiding the egg.' },
    { name: 'Finish & plate', score: (p.eggOnToast ? 35 : 0) + (p.oilMl === null ? 0 : near(p.oilMl, 1, 1) * 0.35) + (p.plated ? 30 : 0), note: `${p.eggOnToast ? 'Egg added' : 'No egg'} · ${p.oilMl ?? 0} ml oil · ${p.plated ? 'served' : 'not plated'}`, tip: 'Set the egg on top, use a fine olive-oil drizzle, and give the toast a little breathing room on the plate.' },
  ]
  const accuracy = Math.round(steps.reduce((sum, step) => sum + step.score, 0) / steps.length)
  const layoutBonus = p.plateStyle === 'balanced' ? 100 : p.plateStyle === 'crescent' ? 96 : 78
  const coverage = p.cheeseOnToast && p.eggOnToast && (p.nattoSpoons ?? 0) > 0 ? 100 : 45
  const plating = Math.round(layoutBonus * 0.55 + coverage * 0.3 + (p.plated ? 100 : 0) * 0.15)
  const total = Math.round(accuracy * 0.75 + plating * 0.25)
  const weakest = steps.reduce((a, b) => b.score < a.score ? b : a)
  const recommendation = weakest.score < 92 ? weakest.tip : plating < 92 ? 'Try a tidier garnish or leave a clean rim of plate visible around the toast.' : 'Beautifully balanced. Next, try the crescent arrangement and compare the look.'
  const grade = total >= 92 ? 'Beautiful brew' : total >= 82 ? 'Lovely result' : total >= 68 ? 'Getting tasty' : 'A curious first plate'
  return { total, accuracy, plating, grade, recommendation, steps }
}
