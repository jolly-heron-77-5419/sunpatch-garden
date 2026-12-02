// Sunpatch Garden — sounds, synthesized with WebAudio. No audio files, no
// network: every blip is an oscillator or a puff of filtered noise.

/** Create the sound board. Call `unlock()` from a user gesture once. */
export function createAudio() {
  let ctx = null;
  let muted = false;

  function ensure() {
    if (!ctx) {
      try {
        const AC = window.AudioContext ?? window.webkitAudioContext;
        ctx = new AC();
      } catch {
        ctx = null;
      }
    }
    if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  }

  /** A short tone: frequency glide from `from` to `to` over `dur` seconds. */
  function tone(from, to, dur, type, gainValue, when = 0) {
    const ac = ensure();
    if (!ac || muted) return;
    const t0 = ac.currentTime + when;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(from, t0);
    osc.frequency.exponentialRampToValueAtTime(Math.max(1, to), t0 + dur);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(gainValue, t0 + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain).connect(ac.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  /** A puff of filtered noise, for water and rustling leaves. */
  function noise(dur, freq, gainValue, when = 0) {
    const ac = ensure();
    if (!ac || muted) return;
    const t0 = ac.currentTime + when;
    const len = Math.max(1, Math.floor(ac.sampleRate * dur));
    const buffer = ac.createBuffer(1, len, ac.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ac.createBufferSource();
    src.buffer = buffer;
    const filter = ac.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = freq;
    const gain = ac.createGain();
    gain.gain.setValueAtTime(gainValue, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter).connect(gain).connect(ac.destination);
    src.start(t0);
  }

  return {
    /** Call from any click/keydown so the browser lets audio play. */
    unlock() {
      ensure();
    },
    isMuted() {
      return muted;
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    /** A seed drops into the soil. */
    plant() {
      tone(320, 140, 0.12, 'sine', 0.16);
      noise(0.08, 900, 0.08);
    },
    /** Water splashing from the can. */
    water() {
      noise(0.28, 1400, 0.14);
      noise(0.2, 2400, 0.07, 0.08);
    },
    /** Harvest chime: a little rising arpeggio. */
    harvest() {
      tone(660, 660, 0.1, 'triangle', 0.14);
      tone(830, 830, 0.1, 'triangle', 0.14, 0.07);
      tone(990, 990, 0.16, 'triangle', 0.14, 0.14);
    },
    /** A coin lands in the purse. */
    coin() {
      tone(1180, 1560, 0.09, 'sine', 0.1);
    },
    /** A weed pops out of the ground. */
    weed() {
      tone(220, 420, 0.09, 'square', 0.06);
      noise(0.06, 700, 0.06);
    },
    /** A soft click for buttons and seed cards. */
    click() {
      tone(700, 700, 0.05, 'sine', 0.08);
    },
    /** The little melody when a new season arrives. */
    season() {
      tone(523, 523, 0.12, 'triangle', 0.12);
      tone(659, 659, 0.12, 'triangle', 0.12, 0.11);
      tone(784, 784, 0.2, 'triangle', 0.12, 0.22);
    },
    /** A sad little droop when a plant wilts. */
    wilt() {
      tone(300, 140, 0.3, 'sine', 0.1);
    },
    /** The end-of-year fanfare: three warm notes. */
    fanfare() {
      tone(392, 392, 0.16, 'triangle', 0.13);
      tone(523, 523, 0.16, 'triangle', 0.13, 0.14);
      tone(659, 659, 0.3, 'triangle', 0.13, 0.28);
    },
  };
}
