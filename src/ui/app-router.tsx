import { useEffect, useState } from 'react'
import type { CookingScene } from '../game/cooking/scene'
import { CookingApp } from './cooking-app'
import { OtherDishApp, type OtherDish } from './other-dishes'
type Dish = OtherDish | 'toast'
export function AppRouter({ scene }: { scene: CookingScene }) {
  const [dish, setDish] = useState<Dish>(() => {
    try { const saved = localStorage.getItem('toastworks.active-dish'); return saved === 'coffee' || saved === 'fruit' || saved === 'toast' ? saved : 'toast' }
    catch { return 'toast' }
  })
  useEffect(() => {
    const audio = document.getElementById('comfort-foods-bgm') as HTMLAudioElement | null
    if (!audio) return
    audio.volume = 0.22
    const start = () => { void audio.play().catch(() => {}) }
    start()
    window.addEventListener('pointerdown', start, { once: true })
    window.addEventListener('keydown', start, { once: true })
    return () => {
      window.removeEventListener('pointerdown', start)
      window.removeEventListener('keydown', start)
    }
  }, [])
  const choose = (next: Dish) => { setDish(next); try { localStorage.setItem('toastworks.active-dish', next) } catch { /* Recipe still switches in memory. */ } }
  return <>
    <audio id="comfort-foods-bgm" src="/audio/winning-the-afternoon.mp3" loop preload="auto" aria-label="Comfort Foods background music" />
    <nav className="dish-picker" aria-label="Choose a recipe">
      <span>THREE LITTLE RECIPES</span>
      <button className={dish === 'coffee' ? 'selected' : ''} onClick={() => choose('coffee')}>Pour-over coffee</button>
      <button className={dish === 'fruit' ? 'selected' : ''} onClick={() => choose('fruit')}>Fruit bowl</button>
      <button className={dish === 'toast' ? 'selected' : ''} onClick={() => choose('toast')}>Natto egg toast</button>
    </nav>
    {dish === 'toast' ? <CookingApp scene={scene} /> : <OtherDishApp key={dish} kind={dish} scene={scene} onSelectDish={choose} />}
  </>
}
