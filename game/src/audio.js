// Synthesized sound: cast whoosh, splashes, bite plip, reel clicks,
// catch chime and a soft ambient pad. No audio files, WebAudio only.

let ctx = null;
let master = null;
let ambientStarted = false;

export function ensureAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain();
    master.gain.value = 0.5;
    master.connect(ctx.destination);
    startAmbient();
  } catch (e) { ctx = null; }
}

function tone(freq, dur, type, gain, slideTo) {
  if (!ctx) return;
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type || 'sine';
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t + dur);
  g.gain.setValueAtTime(gain || 0.15, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g); g.connect(master);
  osc.start(t); osc.stop(t + dur + 0.02);
}

function noiseBurst(dur, gain, filterFreq) {
  if (!ctx) return;
  const t = ctx.currentTime;
  const len = Math.floor(ctx.sampleRate * dur);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource(); src.buffer = buf;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass'; filter.frequency.value = filterFreq || 900; filter.Q.value = 0.8;
  const g = ctx.createGain(); g.gain.value = gain || 0.2;
  src.connect(filter); filter.connect(g); g.connect(master);
  src.start(t);
}

export function sfxCast() { noiseBurst(0.35, 0.12, 1400); tone(500, 0.3, 'sine', 0.04, 900); }
export function sfxSplash(big) { noiseBurst(big ? 0.5 : 0.28, big ? 0.3 : 0.16, 700); tone(220, 0.25, 'sine', 0.08, 90); }
export function sfxNibble() { tone(880, 0.09, 'sine', 0.1, 660); }
export function sfxBite() { tone(1320, 0.16, 'triangle', 0.2, 880); noiseBurst(0.2, 0.18, 1100); }
export function sfxHook(perfect) {
  tone(perfect ? 1560 : 1040, 0.2, 'triangle', 0.2);
  if (perfect) setTimeout(() => tone(2090, 0.25, 'triangle', 0.18), 90);
  sfxSplash(true);
}
export function sfxReelClick() { tone(2400, 0.03, 'square', 0.025); }
export function sfxSnap() { noiseBurst(0.15, 0.25, 2600); tone(300, 0.4, 'sawtooth', 0.08, 70); }
export function sfxCoin() { tone(1560, 0.12, 'triangle', 0.14); setTimeout(() => tone(2090, 0.18, 'triangle', 0.14), 80); }
export function sfxCatch(legendary) {
  const notes = legendary ? [523, 659, 784, 1046, 1318, 1568] : [523, 659, 784, 1046];
  notes.forEach((n, i) => setTimeout(() => tone(n, 0.35, 'triangle', 0.16), i * 110));
}
export function sfxQuest() { [784, 988, 1175].forEach((n, i) => setTimeout(() => tone(n, 0.3, 'sine', 0.15), i * 120)); }

function startAmbient() {
  if (!ctx || ambientStarted) return;
  ambientStarted = true;
  // Soft lake pad: two slow detuned triangles through a lowpass.
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass'; filter.frequency.value = 520;
  const g = ctx.createGain(); g.gain.value = 0.035;
  filter.connect(g); g.connect(master);
  [196, 294, 392].forEach((f, i) => {
    const osc = ctx.createOscillator();
    osc.type = 'triangle'; osc.frequency.value = f;
    const lfo = ctx.createOscillator(); lfo.frequency.value = 0.05 + i * 0.037;
    const lfoGain = ctx.createGain(); lfoGain.gain.value = 3;
    lfo.connect(lfoGain); lfoGain.connect(osc.frequency);
    osc.connect(filter); osc.start(); lfo.start();
  });
  // Occasional distant bird chirp.
  const chirp = () => {
    if (!ctx) return;
    const base = 2200 + Math.random() * 900;
    tone(base, 0.12, 'sine', 0.03, base * 1.3);
    setTimeout(() => tone(base * 1.15, 0.1, 'sine', 0.025, base), 150);
    setTimeout(chirp, 5000 + Math.random() * 9000);
  };
  setTimeout(chirp, 2500);
}
