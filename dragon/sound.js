// Short synthesized effects. Each cue is mixed once, on demand, then replayed
// as one AudioBufferSource so repeated jumps allocate no synthesis graph.
function render(ctx, cue, index) {
  const hz = ctx.sampleRate;
  const samples = new Float32Array(Math.ceil(hz * 0.6));
  let length = 0;
  let seed = 26117;

  // A fast attack and a soft, fully silent release on every layer.
  function layer(start, duration, level, attack, decay, wave) {
    const offset = Math.round(start * hz);
    const count = Math.round(duration * hz);
    length = Math.max(length, offset + count);
    for (let i = 0; i < count; i++) {
      const t = i / hz;
      const u = i / count;
      const gain = Math.min(1, t / attack, (count - 1 - i) / (hz * 0.006)) * Math.exp(-decay * u);
      samples[offset + i] += wave(u) * gain * level;
    }
  }

  // A bent oscillator with a trace of a second partial for small speakers.
  function tone(from, to, duration, level, start = 0, attack = 0.003, decay = 4) {
    let phase = 0;
    layer(start, duration, level, attack, decay, (u) => {
      phase += ((2 * Math.PI) / hz) * (to + (from - to) * (1 - u) ** 3);
      return Math.sin(phase) + 0.14 * Math.sin(2 * phase);
    });
  }

  // Subtract two low-pass filters to give wind, cloth, and grit distinct textures.
  function air(low, high, duration, level, start = 0, attack = 0.012) {
    let slow = 0,
      fast = 0;
    const a = 1 - Math.exp((-2 * Math.PI * low) / hz);
    const b = 1 - Math.exp((-2 * Math.PI * high) / hz);
    layer(start, duration, level, attack, 3.6, () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) | 0;
      const n = seed / 2147483648;
      slow += (n - slow) * a;
      fast += (n - fast) * b;
      return fast - slow;
    });
  }

  // Inharmonic overtones make the pickup sound like a little piece of glass.
  function glass(f, gain, tail, delay = 0) {
    tone(f * 1.034, f, tail, gain, delay, 0.002, 5);
    tone(f * 2.26, f * 2.24, tail * 0.46, gain * 0.27, delay);
    tone(f * 3.64, f * 3.62, tail * 0.19, gain * 0.14, delay);
  }

  switch (cue) {
    case 'smash':
      for (let i = 0; i < 7; i++) {
        tone(280 + i * 32, 55 + i * 8, 0.085, 0.094, 0.014 * i);
        air(360, 4700, 0.093, 0.24, 0.018 * i, 0.003);
      }
      break;
    case 'jump':
      tone(315, 98, 0.074, 0.125);
      tone(203, 562, 0.175, 0.106, 0.008, 0.012, 2.8);
      air(650, 3100, 0.13, 0.14);
      break;
    case 'stride':
      for (const dt of [0, 0.084]) {
        tone(148, 68, 0.087, 0.06, dt, 0.005, 3);
        air(300, 1650, 0.056, 0.06, dt + 0.006, 0.004);
      }
      break;
    case 'hurt':
      tone(213, 52, 0.21, 0.17);
      air(190, 2000, 0.21, 0.32);
      tone(122, 50, 0.18, 0.124, 0.046);
      break;
    case 'hawk':
      tone(1800, 967, 0.28, 0.066, 0, 0.052, 2.4);
      tone(1835, 990, 0.26, 0.061, 0.018, 0.036, 2.8);
      air(1080, 3500, 0.3, 0.135, 0.02, 0.055);
      break;
    case 'steer':
      air(270, 1780, 0.196, 0.2, 0, 0.026);
      air(960, 4900, 0.132, 0.13, 0.052, 0.009);
      tone(379, 829, 0.165, 0.032, 0.009, 0.014, 3);
      break;
    case 'land':
      tone(177, 69, 0.096, 0.119);
      air(380, 2350, 0.067, 0.19, 0, 0.002);
      air(850, 4100, 0.042, 0.065, 0.028, 0.001);
      break;
    case 'pebble':
      glass([810, 962, 1143][index], 0.107, 0.207);
      tone(460, 261, 0.038, 0.057);
      break;
    case 'chain':
      // Leave space for the attack of the third pebble.
      glass(1720, 0.057, 0.26, 0.046);
      tone(1154, 1142, 0.29, 0.051, 0.034, 0.014, 3.2);
      break;
    case 'star':
      air(1180, 6280, 0.184, 0.123);
      glass(1396, 0.11, 0.34);
      tone(677, 1400, 0.23, 0.068, 0.01, 0.027);
      break;
    case 'shield':
      tone(153, 452, 0.33, 0.152, 0, 0.021, 3.3);
      tone(309, 894, 0.3, 0.055, 0, 0.032, 2.8);
      air(430, 3620, 0.35, 0.14, 0, 0.079);
      break;
    case 'save':
      air(720, 5670, 0.174, 0.24, 0, 0.004);
      tone(410, 112, 0.14, 0.17);
      tone(176, 792, 0.26, 0.1, 0.039, 0.015, 2.9);
      break;
    case 'fall':
      tone(407, 56, 0.44, 0.141, 0, 0.009, 2.8);
      tone(408, 78, 0.28, 0.047);
      air(190, 1300, 0.44, 0.35, 0.018, 0.08);
      break;
    case 'record':
      glass(1060, 0.104, 0.46, 0.074);
      tone(532, 530, 0.46, 0.093, 0.074, 0.008);
      air(960, 4100, 0.28, 0.14, 0, 0.048);
      break;
    case 'start':
      air(430, 2760, 0.25, 0.245, 0, 0.041);
      tone(123, 242, 0.26, 0.097, 0, 0.03);
      break;
    case 'pause':
      tone(585, 301, 0.124, 0.084);
      break;
    case 'resume':
      tone(301, 585, 0.124, 0.084);
      break;
    case 'hover':
      tone(680, 537, 0.045, 0.038);
      break;
    case 'click':
      air(480, 3400, 0.042, 0.083, 0, 0.002);
      tone(550, 227, 0.071, 0.09);
      break;
    default:
      return null;
  }
  const buffer = ctx.createBuffer(1, length, hz);
  buffer.getChannelData(0).set(samples.subarray(0, length));
  return buffer;
}

export class Sound {
  constructor(enabled = false) {
    this.enabled = Boolean(enabled);
    this.buffers = new Map();
    this.voices = new Set();
  }

  // Call on a user gesture. A suspended context can also mean the browser
  // has just returned from the background or an interrupted audio session.
  unlock() {
    if (!this.enabled) return;
    try {
      if (!this.ctx || this.ctx.state === 'closed') {
        const Audio = globalThis.AudioContext || globalThis.webkitAudioContext;
        this.ctx = new Audio({ latencyHint: 'interactive' });
        this.output = this.ctx.createGain();
        this.output.connect(this.ctx.destination);
        this.buffers.clear();
        this.voices.clear();
      }
      if (this.ctx.state !== 'running') this.ctx.resume().catch(() => {});
    } catch {
      this.enabled = false;
    }
  }

  setEnabled(value) {
    this.enabled = Boolean(value);
    if (this.enabled) this.unlock();
    if (!this.output) return;
    const now = this.ctx.currentTime;
    this.output.gain.cancelScheduledValues(now);
    this.output.gain.setTargetAtTime(this.enabled ? 1 : 0, now, 0.003);
    if (!this.enabled) {
      for (const voice of this.voices) voice.stop(now + 0.016);
      this.voices.clear();
    }
  }

  play(name, index = 0) {
    const ctx = this.ctx;
    if (!this.enabled || !ctx || ctx.state === 'closed' || globalThis.document?.hidden) return;
    const variant = name === 'pebble' ? Math.min(2, Math.max(0, index | 0)) : 0;
    const key = name + variant;
    if (!this.buffers.has(key)) {
      const buffer = render(ctx, name, variant);
      if (!buffer) return;
      this.buffers.set(key, buffer);
    }
    // A suspended tab must not accumulate a backlog of cues to play at once.
    if (this.voices.size >= (ctx.state === 'running' ? 8 : 2)) return;
    const voice = ctx.createBufferSource();
    voice.buffer = this.buffers.get(key);
    voice.connect(this.output);
    voice.onended = () => {
      voice.disconnect();
      this.voices.delete(voice);
    };
    this.voices.add(voice);
    voice.start();
  }
}
