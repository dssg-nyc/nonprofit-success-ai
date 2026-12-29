/**
 * Journey sounds (#90), synthesized with the Web Audio API: no audio files to load.
 * On by default with a mute toggle, remembered per browser. Browsers only allow sound
 * after the person has interacted with the page, so a milestone noticed on page load
 * may play silently; quest checks always follow a click.
 */

const PREF_KEY = 'dssg.journeySound.v1';

export function soundEnabled(): boolean {
  try {
    return window.localStorage.getItem(PREF_KEY) !== 'off';
  } catch {
    return true;
  }
}

export function setSoundEnabled(on: boolean) {
  try {
    window.localStorage.setItem(PREF_KEY, on ? 'on' : 'off');
  } catch {
    // Storage blocked: the choice lasts for this visit only.
  }
}

let ctx: AudioContext | null = null;

function audio(): AudioContext | null {
  if (typeof window === 'undefined' || !('AudioContext' in window)) return null;
  ctx ??= new AudioContext();
  if (ctx.state === 'suspended') void ctx.resume().catch(() => undefined);
  return ctx;
}

function tone(ac: AudioContext, freq: number, start: number, length: number, gain = 0.12, type: OscillatorType = 'sine') {
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  amp.gain.setValueAtTime(0, start);
  amp.gain.linearRampToValueAtTime(gain, start + 0.015);
  amp.gain.exponentialRampToValueAtTime(0.0001, start + length);
  osc.connect(amp).connect(ac.destination);
  osc.start(start);
  osc.stop(start + length + 0.05);
}

export type JourneySound = 'quest' | 'questsDone' | 'milestone' | 'finale';

const PATTERNS: Record<JourneySound, [freq: number, at: number, length: number][]> = {
  // A bright two-note "ding".
  quest: [[880, 0, 0.18], [1318.5, 0.08, 0.3]],
  // A rising three-note run when a step's quests are all done.
  questsDone: [[659.3, 0, 0.2], [880, 0.09, 0.2], [1318.5, 0.18, 0.45]],
  // A short fanfare for a stage DSSG completed.
  milestone: [[523.3, 0, 0.25], [659.3, 0.12, 0.25], [784, 0.24, 0.25], [1046.5, 0.36, 0.6]],
  // The journey's end: the fanfare, then a held chord.
  finale: [[523.3, 0, 0.25], [659.3, 0.12, 0.25], [784, 0.24, 0.25], [1046.5, 0.36, 0.5], [784, 0.62, 1.2], [1046.5, 0.62, 1.2], [1318.5, 0.62, 1.2]],
};

/**
 * Each map theme has its own sound pack (#91): the subway plays 8-bit square-wave chimes
 * (its quest sound is a two-note door chime), the space voyage plays soft sine tones (its
 * quest sound is a sonar ping). The page sets the pack when the theme changes.
 */
export type SoundPack = 'subway' | 'space';

let pack: SoundPack = 'subway';

export function setSoundPack(next: SoundPack) {
  pack = next;
}

const PACK_QUEST: Record<SoundPack, [freq: number, at: number, length: number][]> = {
  subway: [[659.3, 0, 0.2], [523.3, 0.16, 0.34]],
  space: [[1568, 0, 0.9], [1568, 0.32, 0.5]],
};

export function playSound(kind: JourneySound) {
  if (!soundEnabled()) return;
  const ac = audio();
  if (!ac) return;
  const t0 = ac.currentTime + 0.02;
  const notes = kind === 'quest' ? PACK_QUEST[pack] : PATTERNS[kind];
  // Square waves are much louder than sines at the same gain.
  const type: OscillatorType = pack === 'subway' ? 'square' : 'sine';
  const gain = pack === 'subway' ? 0.045 : kind === 'quest' ? 0.09 : 0.12;
  const stretch = pack === 'space' ? 1.4 : 1;
  for (const [freq, at, length] of notes) tone(ac, freq, t0 + at, length * stretch, gain, type);
}

/** Small answers to a hover or a press (#124). A pentatonic scale, so any order sounds in tune. */
const TOUCH_NOTES = [523.3, 587.3, 659.3, 784, 880, 1046.5];

export function playTouch(kind: 'hover' | 'press', step = 0) {
  // Browsers keep audio off until the first click; asking earlier only logs a warning.
  if (!soundEnabled() || !navigator.userActivation?.hasBeenActive) return;
  const ac = audio();
  if (!ac) return;
  const note = TOUCH_NOTES[Math.abs(step) % TOUCH_NOTES.length];
  const type: OscillatorType = pack === 'subway' ? 'square' : 'sine';
  const gain = pack === 'subway' ? 0.01 : 0.03;
  if (kind === 'hover') return tone(ac, note, ac.currentTime, 0.07, gain, type);
  tone(ac, note / 2, ac.currentTime, 0.09, gain * 2, type);
  tone(ac, note, ac.currentTime + 0.04, 0.12, gain * 1.6, type);
}
