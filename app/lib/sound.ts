/**
 * sound.ts — tiny WebAudio SFX. No audio files: everything is synthesised,
 * so there is nothing extra to download. Muted until the user opts in
 * (browsers block audio before a gesture anyway); choice persists.
 *
 * Port note: `enabled` is read lazily instead of at module scope — the module
 * is part of the server bundle and localStorage does not exist there.
 */
const KEY = "superio:sound";

type Blip = "tick" | "swipe" | "open";

let ctx: AudioContext | null = null;
let enabled: boolean | null = null;

function read(): boolean {
  if (enabled === null) {
    enabled = typeof window !== "undefined" && window.localStorage.getItem(KEY) === "on";
  }
  return enabled;
}

function ensureCtx(): AudioContext {
  if (!ctx) {
    const Ctor =
      window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    ctx = new Ctor();
  }
  if (ctx.state === "suspended") void ctx.resume();
  return ctx;
}

const CFG: Record<Blip, { f0: number; f1: number; dur: number; peak: number; cut: number; wave: OscillatorType }> = {
  tick: { f0: 720, f1: 380, dur: 0.09, peak: 0.05, cut: 2600, wave: "triangle" },
  swipe: { f0: 240, f1: 900, dur: 0.22, peak: 0.045, cut: 1800, wave: "sawtooth" },
  open: { f0: 380, f1: 620, dur: 0.16, peak: 0.04, cut: 2200, wave: "sine" },
};

/** Short filtered blip. */
export function play(type: Blip = "tick") {
  if (typeof window === "undefined" || !read()) return;
  const ac = ensureCtx();
  const now = ac.currentTime;
  const cfg = CFG[type];

  const osc = ac.createOscillator();
  const gain = ac.createGain();
  const filter = ac.createBiquadFilter();
  filter.type = "lowpass";

  osc.type = cfg.wave;
  osc.frequency.setValueAtTime(cfg.f0, now);
  osc.frequency.exponentialRampToValueAtTime(cfg.f1, now + cfg.dur);
  filter.frequency.value = cfg.cut;

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(cfg.peak, now + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + cfg.dur);

  osc.connect(filter).connect(gain).connect(ac.destination);
  osc.start(now);
  osc.stop(now + cfg.dur + 0.02);
}

export function isEnabled() {
  return read();
}

export function setEnabled(v: boolean) {
  enabled = v;
  window.localStorage.setItem(KEY, v ? "on" : "off");
  if (v) {
    ensureCtx();
    play("open");
  }
}
