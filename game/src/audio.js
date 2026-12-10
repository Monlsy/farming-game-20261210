// Tiny synthesized sound effects: no audio files, everything is WebAudio oscillators.
let ctx = null;

function audioContext() {
  if (!ctx) {
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
    } catch {
      ctx = null;
    }
  }
  if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
  return ctx;
}

/** Play a short blip: frequency slides from `from` to `to` over `seconds`. */
export function blip(state, from, to, seconds, type, volume) {
  if (state.muted) return;
  const ac = audioContext();
  if (!ac) return;
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = type || 'sine';
  osc.frequency.setValueAtTime(from, ac.currentTime);
  osc.frequency.exponentialRampToValueAtTime(Math.max(20, to), ac.currentTime + seconds);
  gain.gain.setValueAtTime(volume || 0.08, ac.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + seconds);
  osc.connect(gain);
  gain.connect(ac.destination);
  osc.start();
  osc.stop(ac.currentTime + seconds);
}

export const sfx = {
  till(state) { blip(state, 140, 70, 0.12, 'triangle', 0.1); },
  plant(state) { blip(state, 500, 700, 0.1, 'sine', 0.07); },
  water(state) { blip(state, 900, 300, 0.18, 'sine', 0.05); },
  harvest(state) { blip(state, 600, 900, 0.12, 'triangle', 0.09); blip(state, 900, 1200, 0.12, 'sine', 0.06); },
  coin(state) { blip(state, 880, 1320, 0.15, 'square', 0.05); },
  error(state) { blip(state, 220, 160, 0.15, 'sawtooth', 0.05); },
  sleep(state) { blip(state, 440, 220, 0.5, 'sine', 0.06); },
  click(state) { blip(state, 700, 700, 0.05, 'square', 0.04); },
};
