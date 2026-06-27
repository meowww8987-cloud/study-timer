"use client";

// Lightweight Web Audio sound generator — no audio files needed.
// All sounds are synthesized with oscillators.

let ctx: AudioContext | null = null;

function getCtx(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!ctx) {
    try {
      ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
    } catch {
      return null;
    }
  }
  if (ctx.state === "suspended") {
    void ctx.resume();
  }
  return ctx;
}

/** Must be called from a user gesture to unlock audio on most browsers. */
export function unlockAudio() {
  const c = getCtx();
  if (c && c.state === "suspended") void c.resume();
}

interface ToneOpts {
  freq: number;
  duration: number; // seconds
  type?: OscillatorType;
  volume?: number; // 0..1
  startAt?: number; // delay from now in seconds
}

function playTone({ freq, duration, type = "sine", volume = 0.25, startAt = 0 }: ToneOpts) {
  const c = getCtx();
  if (!c) return;
  const t0 = c.currentTime + startAt;
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  gain.gain.setValueAtTime(0, t0);
  gain.gain.linearRampToValueAtTime(volume, t0 + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.001, t0 + duration);
  osc.connect(gain);
  gain.connect(c.destination);
  osc.start(t0);
  osc.stop(t0 + duration + 0.05);
}

function playSequence(tones: ToneOpts[]) {
  for (const t of tones) playTone(t);
}

/** Soft click when a question is marked done. */
export function soundDone() {
  playTone({ freq: 880, duration: 0.12, type: "triangle", volume: 0.3 });
  playTone({ freq: 1320, duration: 0.1, type: "sine", volume: 0.2, startAt: 0.06 });
}

/** Lower tone for skip. */
export function soundSkip() {
  playTone({ freq: 320, duration: 0.14, type: "sawtooth", volume: 0.2 });
}

/** Short double-beep ~1s before a question times out. */
export function soundQuestionWarning() {
  playTone({ freq: 740, duration: 0.1, type: "square", volume: 0.22 });
  playTone({ freq: 740, duration: 0.1, type: "square", volume: 0.22, startAt: 0.18 });
}

/** Urgent triple beep when a question actually times out. */
export function soundQuestionTimeout() {
  playTone({ freq: 660, duration: 0.12, type: "square", volume: 0.25 });
  playTone({ freq: 660, duration: 0.12, type: "square", volume: 0.25, startAt: 0.16 });
  playTone({ freq: 880, duration: 0.18, type: "square", volume: 0.25, startAt: 0.32 });
}

/** Rising alarm when overall practice time is running out (last 30s). */
export function soundPracticeWarning() {
  playSequence([
    { freq: 523, duration: 0.15, type: "sine", volume: 0.28 },
    { freq: 659, duration: 0.15, type: "sine", volume: 0.28, startAt: 0.16 },
    { freq: 784, duration: 0.3, type: "sine", volume: 0.3, startAt: 0.32 },
  ]);
}

/** Triumphant finish chime when practice completes. */
export function soundComplete() {
  playSequence([
    { freq: 523, duration: 0.16, type: "triangle", volume: 0.3 },
    { freq: 659, duration: 0.16, type: "triangle", volume: 0.3, startAt: 0.14 },
    { freq: 784, duration: 0.16, type: "triangle", volume: 0.3, startAt: 0.28 },
    { freq: 1046, duration: 0.4, type: "triangle", volume: 0.32, startAt: 0.42 },
  ]);
}

/** Extra-time added confirmation. */
export function soundExtraTime() {
  playTone({ freq: 990, duration: 0.1, type: "sine", volume: 0.22 });
  playTone({ freq: 1320, duration: 0.1, type: "sine", volume: 0.22, startAt: 0.08 });
}

/** Ascending triad — focus mode begins (energizing ramp-up, G→B→D). */
export function soundFocusStart() {
  playSequence([
    { freq: 392, duration: 0.14, type: "triangle", volume: 0.26 },
    { freq: 523, duration: 0.14, type: "triangle", volume: 0.26, startAt: 0.12 },
    { freq: 659, duration: 0.24, type: "triangle", volume: 0.28, startAt: 0.24 },
  ]);
}

/** Descending triad — break begins (winding down, D→B→G). */
export function soundBreakStart() {
  playSequence([
    { freq: 659, duration: 0.16, type: "sine", volume: 0.24 },
    { freq: 523, duration: 0.16, type: "sine", volume: 0.24, startAt: 0.14 },
    { freq: 392, duration: 0.28, type: "sine", volume: 0.22, startAt: 0.28 },
  ]);
}
