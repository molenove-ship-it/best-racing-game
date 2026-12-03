// Tiny synthesized sound effects (WebAudio oscillators, no audio files and
// no network). The context is created on the first user gesture, so browsers
// never autoplay sound; in a headless screenshot run it simply never starts.
export function createAudio() {
  let ctx = null;

  function ensure() {
    if (ctx) return ctx;
    try {
      const AC = window.AudioContext ?? window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    } catch {
      return null;
    }
    return ctx;
  }

  function beep(freq, ms, type = 'sine', gain = 0.12, when = 0) {
    const ac = ensure();
    if (!ac) return;
    try {
      const osc = ac.createOscillator();
      const g = ac.createGain();
      osc.type = type;
      osc.frequency.value = freq;
      const t = ac.currentTime + when;
      g.gain.setValueAtTime(gain, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + ms / 1000);
      osc.connect(g).connect(ac.destination);
      osc.start(t);
      osc.stop(t + ms / 1000);
    } catch {
      // Sound is garnish: never let it break the game.
    }
  }

  return {
    /** Call from any gesture handler so later beeps are allowed to play. */
    unlock() {
      const ac = ensure();
      if (ac && ac.state === 'suspended') ac.resume().catch(() => {});
    },
    countBeep() {
      beep(440, 120, 'square', 0.08);
    },
    goBeep() {
      beep(880, 260, 'square', 0.1);
    },
    lapBeep() {
      beep(660, 100, 'sine', 0.1);
      beep(990, 160, 'sine', 0.1, 0.1);
    },
    finishFanfare() {
      [523, 659, 784, 1047].forEach((f, i) => beep(f, 220, 'triangle', 0.12, i * 0.14));
    },
  };
}
