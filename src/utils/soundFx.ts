// Lightweight Web Audio API sound effects for tactile football game feedback.
// Strictly triggered on user actions; gracefully no-ops if muted or unsupported.

let audioCtx: AudioContext | null = null;
let muted = false;

try {
  muted = localStorage.getItem('ucl_sound_muted') === '1';
} catch {
  muted = false;
}

function getContext(): AudioContext | null {
  if (muted || typeof window === 'undefined') return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) {
    audioCtx = new Ctx();
  }
  if (audioCtx.state === 'suspended') {
    void audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function playTone(
  freq: number,
  durationSec: number,
  type: OscillatorType = 'sine',
  gainPeak = 0.06,
  delaySec = 0
) {
  try {
    const ctx = getContext();
    if (!ctx) return;
    const now = ctx.currentTime + delaySec;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(gainPeak, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + durationSec + 0.02);
  } catch {
    // Ignore Web Audio errors in headless/restricted environments
  }
}

export function isSoundMuted(): boolean {
  return muted;
}

export function toggleSoundMuted(): boolean {
  muted = !muted;
  try {
    localStorage.setItem('ucl_sound_muted', muted ? '1' : '0');
  } catch {
    // Ignore storage errors
  }
  if (!muted) {
    playTap();
  }
  return muted;
}

export function playTap() {
  playTone(520, 0.055, 'triangle', 0.045);
}

export function playDrawBall() {
  playTone(440, 0.08, 'sine', 0.05, 0);
  playTone(554.37, 0.1, 'sine', 0.055, 0.07);
  playTone(659.25, 0.16, 'triangle', 0.06, 0.14);
}

export function playWhistle() {
  playTone(2150, 0.14, 'sine', 0.035, 0);
  playTone(2320, 0.2, 'sine', 0.035, 0.15);
}

export function playGoalChime() {
  playTone(523.25, 0.14, 'triangle', 0.07, 0);
  playTone(659.25, 0.14, 'triangle', 0.07, 0.1);
  playTone(783.99, 0.18, 'triangle', 0.075, 0.2);
  playTone(1046.5, 0.34, 'triangle', 0.08, 0.3);
}

export function playVictoryFanfare() {
  playTone(523.25, 0.16, 'triangle', 0.065, 0);
  playTone(659.25, 0.16, 'triangle', 0.065, 0.12);
  playTone(783.99, 0.16, 'triangle', 0.07, 0.24);
  playTone(1046.5, 0.45, 'triangle', 0.085, 0.36);
}
