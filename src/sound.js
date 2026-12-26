// Every sound is synthesised here, so there are no audio files or licences.
let ctx, master, noise, slideGain;
let muted = false;

export function unlockAudio() {
  if (!ctx) {
    ctx = new AudioContext();
    master = new GainNode(ctx, { gain: muted ? 0 : 0.8 });
    master.connect(new DynamicsCompressorNode(ctx, { threshold: -14, ratio: 5 })).connect(ctx.destination);
    noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    slideGain = new GainNode(ctx, { gain: 0 });
    const slide = new AudioBufferSourceNode(ctx, { buffer: noise, loop: true });
    slide.connect(new BiquadFilterNode(ctx, { type: 'bandpass', frequency: 900, Q: 0.8 })).connect(slideGain).connect(master);
    slide.start();
  }
  if (ctx.state === 'suspended' && !document.hidden) ctx.resume();
}
export function setMuted(value) {
  muted = value;
  if (ctx) master.gain.setTargetAtTime(muted ? 0 : 0.8, ctx.currentTime, 0.02);
}
document.addEventListener('visibilitychange', () => {
  if (ctx) document.hidden ? ctx.suspend() : ctx.resume();
});

function envelope(at, peak, length, attack = 0.002) {
  const gain = new GainNode(ctx, { gain: 0 });
  gain.gain.setValueAtTime(0, at);
  gain.gain.linearRampToValueAtTime(peak, at + attack);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
  gain.connect(master);
  return gain;
}
function hiss(delay, peak, length, frequency, Q = 1.2, attack) {
  const at = ctx.currentTime + delay;
  const source = new AudioBufferSourceNode(ctx, { buffer: noise });
  source.connect(new BiquadFilterNode(ctx, { type: 'bandpass', frequency, Q })).connect(envelope(at, peak, length, attack));
  source.start(at, Math.random() * 1.5, length + 0.05);
}
function tone(delay, peak, length, from, to = from, type = 'sine', attack) {
  const at = ctx.currentTime + delay;
  const osc = new OscillatorNode(ctx, { type, frequency: from });
  osc.frequency.setValueAtTime(from, at);
  osc.frequency.exponentialRampToValueAtTime(to, at + length);
  osc.connect(envelope(at, peak, length, attack));
  osc.start(at);
  osc.stop(at + length + 0.05);
}
// The class reacting: a few slightly different voices sliding through a vowel.
function voices(from, to, length, peak) {
  for (let i = 0; i < 6; i++) {
    const at = ctx.currentTime + Math.random() * 0.08, pitch = 0.85 + Math.random() * 0.5;
    const osc = new OscillatorNode(ctx, { type: 'sawtooth', frequency: from * pitch });
    osc.frequency.setValueAtTime(from * pitch, at);
    osc.frequency.linearRampToValueAtTime(to * pitch, at + length);
    const gain = envelope(at, peak, length, 0.12);
    for (const frequency of [420, 900]) osc.connect(new BiquadFilterNode(ctx, { type: 'bandpass', frequency, Q: 5 })).connect(gain);
    osc.start(at);
    osc.stop(at + length + 0.05);
  }
}

const sounds = {
  clack(strength) {
    hiss(0, 0.5 + strength, 0.05, 2200 + strength * 1500, 1.5);
    tone(0, 0.35 + strength * 0.4, 0.06, 1100 + strength * 500, 500, 'triangle');
    tone(0, strength * 0.5, 0.12, 190, 80);
  },
  flick() { hiss(0, 0.5, 0.09, 1500, 0.7); },
  floor() { for (const [t, v] of [[0, 0.6], [0.11, 0.35], [0.18, 0.2], [0.22, 0.12]]) { hiss(t, v, 0.04, 3000, 2); tone(t, v * 0.5, 0.05, 900, 600, 'triangle'); } },
  chalk() { hiss(0, 0.34, 0.035, 2600, 2); hiss(0.03, 0.12, 0.1, 5200, 3, 0.03); },
  listen() { tone(0, 0.22, 0.35, 520, 390, 'triangle', 0.02); },
  caught() { hiss(0, 1.4, 0.09, 1300, 0.6); tone(0, 0.9, 0.18, 240, 90); tone(0.22, 0.25, 0.5, 170, 110, 'sawtooth', 0.03); },
  bell(length = 1.1) { for (let t = 0; t < length; t += 0.055) { tone(t, 0.16, 0.22, 2093, 2080); tone(t, 0.1, 0.16, 3310, 3300); tone(t, 0.06, 0.1, 5120, 5100); } },
  cheer() { voices(230, 330, 0.9, 0.3); },
  groan() { voices(250, 150, 0.9, 0.3); },
  tap() { hiss(0, 0.25, 0.03, 3200, 2); },
};
export function play(name, ...args) {
  if (ctx?.state === 'running' && !muted) sounds[name](...args);
}
export function slide(amount) {
  if (ctx) slideGain.gain.setTargetAtTime(Math.min(0.35, amount), ctx.currentTime, 0.03);
}
