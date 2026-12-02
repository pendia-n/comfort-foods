export function startSizzle() {
  let audio: AudioContext;
  try {
    audio = new AudioContext();
  } catch {
    return () => {};
  }
  const sample = audio.createBuffer(1, audio.sampleRate * 2, audio.sampleRate);
  const channel = sample.getChannelData(0);
  let crackle = 0;
  for (let i = 0; i < channel.length; i++) {
    if (Math.random() < .008) crackle = Math.random() * .75;
    crackle *= .94;
    channel[i] = (Math.random() * 2 - 1) * (.10 + crackle);
  }
  const source = audio.createBufferSource();
  const filter = audio.createBiquadFilter();
  const gain = audio.createGain();
  source.buffer = sample;
  source.loop = true;
  filter.type = 'bandpass';
  filter.frequency.value = 2400;
  filter.Q.value = .6;
  gain.gain.setValueAtTime(0, audio.currentTime);
  gain.gain.linearRampToValueAtTime(.27, audio.currentTime + .2);
  source.connect(filter).connect(gain).connect(audio.destination);
  source.start();
  void audio.resume().catch(() => {});
  return () => {
    gain.gain.cancelAndHoldAtTime(audio.currentTime);
    gain.gain.linearRampToValueAtTime(0, audio.currentTime + .16);
    source.stop(audio.currentTime + .18);
    source.onended = () => { void audio.close().catch(() => {}); };
  };
}
