// Tiny synthesized sound effects for Gobble Dash: WebAudio oscillators only,
// no audio files, nothing loaded over the network. Created on the first user
// gesture so browsers allow it; silent until then.

export function createAudio() {
  let context = null;
  let muted = false;

  function ensure() {
    if (context === null) {
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        context = new AC();
      } catch {
        context = null;
      }
    }
    if (context !== null && context.state === 'suspended') context.resume();
    return context;
  }

  function blip(freq, dur, type, vol, when = 0, slide = 0) {
    const ctx = ensure();
    if (ctx === null || muted) return;
    const t0 = ctx.currentTime + when;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slide !== 0) osc.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), t0 + dur);
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  return {
    unlock() {
      ensure();
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    get muted() {
      return muted;
    },
    /** A quick gobble: three descending clucks. */
    gobble() {
      blip(520, 0.09, 'square', 0.12, 0, -180);
      blip(460, 0.09, 'square', 0.12, 0.1, -160);
      blip(380, 0.14, 'square', 0.14, 0.2, -140);
    },
    pickup() {
      blip(880, 0.1, 'sine', 0.16, 0, 220);
      blip(1320, 0.12, 'sine', 0.1, 0.07, 0);
    },
    feather() {
      blip(660, 0.08, 'triangle', 0.14, 0, 330);
    },
    hit() {
      blip(140, 0.25, 'sawtooth', 0.22, 0, -60);
    },
    spotted() {
      blip(220, 0.12, 'square', 0.16, 0, 110);
      blip(330, 0.12, 'square', 0.16, 0.12, 110);
    },
    gate() {
      blip(523, 0.12, 'sine', 0.16);
      blip(659, 0.12, 'sine', 0.16, 0.1);
      blip(784, 0.22, 'sine', 0.16, 0.2);
    },
    escaped() {
      [523, 659, 784, 1047].forEach((f, i) => blip(f, 0.18, 'sine', 0.16, i * 0.13));
    },
    caught() {
      [392, 330, 262, 196].forEach((f, i) => blip(f, 0.22, 'sawtooth', 0.12, i * 0.16));
    },
  };
}
