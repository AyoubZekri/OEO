/**
 * A new alert's sound: a short two-note chime, made here (no file to load). Browsers let a page play sound only once
 * the user has touched it: the sound is made ready at the first tap or key, then heard with every new alert.
 */
let ctx: AudioContext | null = null;
let last = 0;

const context = () => {
  if (ctx) return ctx;
  const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  ctx = new Ctor();
  return ctx;
};

// Ready at the first touch (the browser's rule)
const unlock = () => {
  const c = context();
  if (c && c.state === 'suspended') c.resume().catch(() => undefined);
};
if (typeof window !== 'undefined') {
  window.addEventListener('pointerdown', unlock, { passive: true });
  window.addEventListener('keydown', unlock);
}

/** One note: a soft bell (quick rise, slow fade) */
const note = (c: AudioContext, freq: number, at: number, length: number, volume: number) => {
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(freq, at);
  gain.gain.setValueAtTime(0.0001, at);
  gain.gain.exponentialRampToValueAtTime(volume, at + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
  osc.connect(gain).connect(c.destination);
  osc.start(at);
  osc.stop(at + length + 0.05);
};

/** The chime (several alerts at once: heard once) */
export const playAlertSound = () => {
  const c = context();
  if (!c || Date.now() - last < 1500) return;
  last = Date.now();
  const play = () => {
    const t = c.currentTime + 0.02;
    note(c, 880, t, 0.35, 0.22);        // A5
    note(c, 1318.5, t + 0.16, 0.55, 0.18); // E6
  };
  if (c.state === 'suspended') c.resume().then(play).catch(() => undefined);
  else play();
};
