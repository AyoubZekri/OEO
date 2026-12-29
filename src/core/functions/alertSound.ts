/**
 * A new alert's sound: a loud, harsh alarm that repeats, meant not to be missed, made here (the phone's notifications
 * play the same one: android res/raw/oeo_alert.wav). Browsers let a page play sound only once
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

// Four quick beeps on two notes, repeated (the same numbers as the wav's)
const NOTES = [2093, 2637, 2093, 2637];
const ON = 0.085;
const GAP = 0.045;
const PAUSE = 0.25;
const ROUNDS = 4;
const ROUND = NOTES.length * (ON + GAP) + PAUSE;

/** One beep: two square waves that clash (the harsh edge), full at once */
const note = (c: AudioContext, freq: number, at: number) => {
  const gain = c.createGain();
  gain.gain.setValueAtTime(0, at);
  gain.gain.linearRampToValueAtTime(0.48, at + 0.003);
  gain.gain.setValueAtTime(0.48, at + ON - 0.005);
  gain.gain.linearRampToValueAtTime(0, at + ON);
  gain.connect(c.destination);
  [freq, freq * 1.06].forEach(f => {
    const osc = c.createOscillator();
    osc.type = 'square';
    osc.frequency.setValueAtTime(f, at);
    osc.connect(gain);
    osc.start(at);
    osc.stop(at + ON);
  });
};

/** The alarm (several alerts at once, or while it sounds: heard once) */
export const playAlertSound = () => {
  const c = context();
  if (!c || Date.now() - last < ROUND * ROUNDS * 1000) return;
  last = Date.now();
  const play = () => {
    const t = c.currentTime + 0.02;
    for (let r = 0; r < ROUNDS; r++) NOTES.forEach((f, i) => note(c, f, t + r * ROUND + i * (ON + GAP)));
  };
  if (c.state === 'suspended') c.resume().then(play).catch(() => undefined);
  else play();
};
