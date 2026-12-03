let context: AudioContext | undefined
let last = -Infinity

export function kitchenSound(id: string) {
  const cue = /blend|grind/.test(id) ? 'motor'
    : /pour|water|brew|cup|decant/.test(id) ? 'water'
    : /slice|cut|garlic|pepper|tomato/.test(id) ? 'knife'
    : /^egg|crack|yolk/.test(id) ? 'shell'
    : /stir|scramble|heat-phase|rest-phase/.test(id) ? 'stir' : null
  const now = performance.now()
  if (!cue || now - last < 170) return
  last = now

  try {
    context ??= new AudioContext()
    const audio = context
    void audio.resume().catch(() => {})
    const duration = cue === 'water' || cue === 'motor' ? .24 : .13
    const buffer = audio.createBuffer(1, Math.ceil(audio.sampleRate * duration), audio.sampleRate)
    const samples = buffer.getChannelData(0)
    let smoothNoise = 0
    for (let i = 0; i < samples.length; i++) {
      const t = i / audio.sampleRate
      const noise = Math.random() * 2 - 1
      smoothNoise += .11 * (noise - smoothNoise)
      const fizz = noise - smoothNoise
      const tail = Math.min(1, (duration - t) * 55)
      if (cue === 'motor') {
        samples[i] = (.63 * Math.sin(2 * Math.PI * 138 * t) + .27 * Math.sin(2 * Math.PI * 414 * t) + .1 * fizz) * Math.min(1,t * 45) * tail
      } else if (cue === 'water') {
        const bubbles = Math.sin(2 * Math.PI * (420 * t + 6 * Math.sin(19 * t)))
        samples[i] = (.62 * smoothNoise + .13 * bubbles) * (.65 + .35 * Math.sin(95 * t)) * tail
      } else if (cue === 'knife') {
        samples[i] = .45 * fizz * Math.sin(Math.PI * t / duration) + .27 * Math.sin(2 * Math.PI * 2280 * t) * Math.exp(-90 * t)
      } else if (cue === 'shell') {
        samples[i] = fizz * (.8 * Math.exp(-140 * t) + .42 * Math.exp(-160 * Math.abs(t - .037)))
      } else {
        samples[i] = .7 * smoothNoise * Math.sin(Math.PI * t / duration) ** 2
      }
    }
    const source = audio.createBufferSource()
    const gain = audio.createGain()
    source.buffer = buffer
    gain.gain.value = cue === 'motor' ? .07 : .16
    source.connect(gain).connect(audio.destination)
    source.onended = () => { source.disconnect(); gain.disconnect() }
    source.start()
  } catch {
    // Browsers can defer audio until a player gesture.
  }
}
