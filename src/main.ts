import './styles/main.css'
import { createElement, StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { CookingScene } from './game/cooking/scene'
import { LiveKitchen } from './ui/live-kitchen'
import './styles/comfort.css'

const canvas = document.querySelector<HTMLCanvasElement>('#game')
const mount = document.querySelector<HTMLElement>('#ui')
if (!canvas || !mount) throw new Error('Toastworks could not find its canvas or React mount point.')

const scene = new CookingScene(canvas)
createRoot(mount).render(createElement(StrictMode, null, createElement(LiveKitchen, { scene })))

window.addEventListener('beforeunload', () => scene.dispose(), { once: true })
