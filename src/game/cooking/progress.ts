export type PlateStyle = 'balanced' | 'crescent' | 'scattered'
export type HeatPhase = 'heat' | 'off' | null

export type CookingProgress = {
  schema: 1
  currentStep: number
  complete: boolean
  startedAt: number
  cheeseCuts: number
  panButter: boolean
  panButterGrams?: number
  nattoOpened: boolean
  mustardAdded: boolean
  nattoMixStartedAt: number | null
  nattoMixSeconds: number
  eggsCracked: number
  heatLevel: 'low' | 'medium' | 'high' | null
  initialStirs: number
  yolksBroken: number
  heatPhase: HeatPhase
  heatPhaseStartedAt: number | null
  heatCycles: number
  heatSeconds: number
  offSeconds: number
  saltGrams: number | null
  doneness: number
  toastButterGrams: number | null
  cheeseOnToast: boolean
  nattoSpoons: number | null
  eggOnToast: boolean
  oilMl: number | null
  plateStyle: PlateStyle
  plated: boolean
  cheeseWidths: number[]
  mustardPortions: number
  mustardSpots?: number[]
  eggCrackQuality: number[]
  eggsWasted: number
  saltShakes: number
  butterCoverage: number
  butterSpreadStrokes: number
  butterPaths?: number[][][]
  nattoSpillPercent: number
  eggSpillPercent: number
  screenshotTaken: boolean
}

export const COOKING_SAVE_KEY = 'toastworks.cook.v1'
export const RECIPE_STEP_COUNT = 13

export const STEP_NAMES = [
  'Slice white cheese into five pieces',
  'Butter the cold pan',
  'Open natto & add mustard',
  'Stir natto for one minute',
  'Crack two eggs',
  'Start a low-heat scramble',
  'Break the yolks',
  'Alternate heat and rest',
  'Salt at 90% doneness',
  'Stir eggs to 95%',
  'Butter toast & add cheese',
  'Spoon on the natto',
  'Top, drizzle & plate',
] as const

export function freshProgress(now = Date.now()): CookingProgress {
  return {
    schema: 1, currentStep: 0, complete: false, startedAt: now,
    cheeseCuts: 0, panButter: false, nattoOpened: false, mustardAdded: false,
    nattoMixStartedAt: null, nattoMixSeconds: 0,
    eggsCracked: 0, heatLevel: null, initialStirs: 0, yolksBroken: 0,
    heatPhase: null, heatPhaseStartedAt: null, heatCycles: 0, heatSeconds: 0, offSeconds: 0,
    saltGrams: null, doneness: 90, toastButterGrams: null, cheeseOnToast: false,
    nattoSpoons: null, eggOnToast: false, oilMl: null, plateStyle: 'balanced', plated: false,
    cheeseWidths: [], mustardPortions: 0, eggCrackQuality: [], eggsWasted: 0, saltShakes: 0,
    butterCoverage: 0, butterSpreadStrokes: 0, nattoSpillPercent: 0, eggSpillPercent: 0, screenshotTaken: false,
  }
}

export function readProgress(storage: Pick<Storage, 'getItem'> = localStorage): CookingProgress {
  try {
    const raw = storage.getItem(COOKING_SAVE_KEY)
    if (!raw) return freshProgress()
    const data = JSON.parse(raw) as Partial<CookingProgress>
    if (data.schema !== 1 || !Number.isInteger(data.currentStep) || (data.currentStep ?? -1) < 0 || (data.currentStep ?? 99) > 13) return freshProgress()
    return { ...freshProgress(data.startedAt || Date.now()), ...data } as CookingProgress
  } catch {
    return freshProgress()
  }
}

export function persistProgress(progress: CookingProgress, storage: Pick<Storage, 'setItem'> = localStorage): void {
  try { storage.setItem(COOKING_SAVE_KEY, JSON.stringify(progress)) } catch { /* Keep the session playable if storage is unavailable. */ }
}

export function elapsedSince(startedAt: number | null, now = Date.now()): number {
  return startedAt ? Math.max(0, (now - startedAt) / 1000) : 0
}

export function resetProgress(storage: Pick<Storage, 'removeItem'> = localStorage): CookingProgress {
  try { storage.removeItem(COOKING_SAVE_KEY) } catch { /* Reset in memory even if storage is blocked. */ }
  return freshProgress()
}
