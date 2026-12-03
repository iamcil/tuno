import type {
  AppSettings,
  KeybindItem,
  KeyboardMode,
  PianoKeyInfo,
  SoundPreset,
  VoicePreset,
} from "../types/piano";

export const APP_NAME = "Tuno";
export const FULL_KEYBOARD_OCTAVES = 4;
export const MIN_OCTAVE_COUNT = 1;
export const MAX_OCTAVE_COUNT = 7;

export function clampOctaveCount(count: number): number {
  if (!Number.isFinite(count)) return FULL_KEYBOARD_OCTAVES;
  return Math.max(MIN_OCTAVE_COUNT, Math.min(MAX_OCTAVE_COUNT, Math.round(count)));
}

export function clampStartOctave(startOctave: number, octaveCount: number): number {
  const safeCount = clampOctaveCount(octaveCount);
  const maxStart = Math.max(1, 8 - safeCount);
  if (!Number.isFinite(startOctave)) return 1;
  return Math.max(1, Math.min(maxStart, Math.round(startOctave)));
}

export const NOTE_NAMES = [
  "C",
  "C#",
  "D",
  "D#",
  "E",
  "F",
  "F#",
  "G",
  "G#",
  "A",
  "A#",
  "B",
] as const;

export const BLACK_PITCH_CLASSES = new Set([1, 3, 6, 8, 10]);

export function midiToNoteName(midi: number): string {
  const pc = ((midi % 12) + 12) % 12;
  const octave = Math.floor(midi / 12) - 1;
  return `${NOTE_NAMES[pc]}${octave}`;
}

export function midiToPitchName(midi: number): string {
  const pc = ((midi % 12) + 12) % 12;
  return NOTE_NAMES[pc];
}

export function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

export function buildKeyboardKeys(
  startOctave: number,
  octaveCount = FULL_KEYBOARD_OCTAVES
): PianoKeyInfo[] {
  const startMidi = (startOctave + 1) * 12;
  const totalSemitones = octaveCount * 12;
  const keys: PianoKeyInfo[] = [];

  for (let i = 0; i < totalSemitones; i++) {
    const midi = startMidi + i;
    const pc = midi % 12;
    const octave = Math.floor(midi / 12) - 1;
    keys.push({
      midi,
      noteName: `${NOTE_NAMES[pc]}${octave}`,
      pitchClass: pc,
      octave,
      isBlack: BLACK_PITCH_CLASSES.has(pc),
      frequency: midiToFreq(midi),
    });
  }

  // Add top C to complete the visual octave end cleanly
  const topMidi = startMidi + totalSemitones;
  const topOctave = Math.floor(topMidi / 12) - 1;
  keys.push({
    midi: topMidi,
    noteName: `C${topOctave}`,
    pitchClass: 0,
    octave: topOctave,
    isBlack: false,
    frequency: midiToFreq(topMidi),
  });

  return keys;
}

export const VOICE_PRESETS: VoicePreset[] = [
  {
    id: "grand",
    name: "Concert Grand",
    subtitle: "Acoustic",
    description:
      "Balanced multi-harmonic grand piano with clear hammer transient and warm decay.",
  },
  {
    id: "upright",
    name: "Felt Upright",
    subtitle: "Intimate",
    description:
      "Softened felt-damper tone with muted upper partials for quiet solo passages.",
  },
  {
    id: "rhodes",
    name: "Electric Tine",
    subtitle: "Electro-Mechanical",
    description:
      "Bell-like tine attack over a warm fundamental sustain with gentle shimmer.",
  },
  {
    id: "harpsichord",
    name: "Harpsichord",
    subtitle: "Plucked",
    description:
      "Crisp plucked string timbre rich in upper overtones and rapid articulation.",
  },
  {
    id: "organ",
    name: "Chamber Organ",
    subtitle: "Sustained",
    description:
      "Continuous harmonic drawbar voicing ideal for sustained chords and counterpoint.",
  },
];

export const BUILT_IN_SOUND_PRESETS: SoundPreset[] = [
  {
    id: "preset_concert_hall",
    name: "Concert Hall Grand",
    builtIn: true,
    tone: {
      voice: "grand",
      brightness: 0.65,
      attack: 0.75,
      decay: 0.68,
      detune: 0.25,
      stereoWidth: 0.65,
      velocity: 0.85,
      reverbMix: 0.32,
      masterVolume: 0.8,
    },
  },
  {
    id: "preset_intimate_felt",
    name: "Intimate Felt Upright",
    builtIn: true,
    tone: {
      voice: "upright",
      brightness: 0.32,
      attack: 0.45,
      decay: 0.55,
      detune: 0.35,
      stereoWidth: 0.35,
      velocity: 0.72,
      reverbMix: 0.22,
      masterVolume: 0.82,
    },
  },
  {
    id: "preset_warm_tine",
    name: "Warm Electric Tine",
    builtIn: true,
    tone: {
      voice: "rhodes",
      brightness: 0.52,
      attack: 0.65,
      decay: 0.78,
      detune: 0.4,
      stereoWidth: 0.75,
      velocity: 0.82,
      reverbMix: 0.38,
      masterVolume: 0.8,
    },
  },
  {
    id: "preset_baroque_plucked",
    name: "Bright Harpsichord",
    builtIn: true,
    tone: {
      voice: "harpsichord",
      brightness: 0.85,
      attack: 0.95,
      decay: 0.38,
      detune: 0.2,
      stereoWidth: 0.5,
      velocity: 0.9,
      reverbMix: 0.2,
      masterVolume: 0.75,
    },
  },
];

/**
 * Maps KeyboardEvent.code -> semitone offset from the active QWERTY base octave.
 * Covers 3 full chromatic octaves + top C (offsets 0..36), and Shift adds +12 semitones
 * to cover the 4th octave (offsets 37..48) on the full 4-octave keyboard.
 */
export const QWERTY_CODE_TO_OFFSET: Record<string, number> = {
  // Octave 0 (0..11)
  KeyZ: 0,
  KeyS: 1,
  KeyX: 2,
  KeyD: 3,
  KeyC: 4,
  KeyV: 5,
  KeyG: 6,
  KeyB: 7,
  KeyH: 8,
  KeyN: 9,
  KeyJ: 10,
  KeyM: 11,
  // Octave 1 (12..23) + lower-hand duplicate aliases
  Comma: 12,
  KeyL: 13,
  Period: 14,
  KeyQ: 12,
  Digit2: 13,
  KeyW: 14,
  Digit3: 15,
  KeyE: 16,
  KeyR: 17,
  Digit5: 18,
  KeyT: 19,
  Digit6: 20,
  KeyY: 21,
  Digit7: 22,
  KeyU: 23,
  // Octave 2 + Top C (24..36)
  KeyI: 24,
  Digit9: 25,
  KeyO: 26,
  Digit0: 27,
  KeyP: 28,
  BracketLeft: 29,
  Minus: 30,
  BracketRight: 31,
  Equal: 32,
  Backslash: 33,
  Semicolon: 34,
  Quote: 35,
  Slash: 36,
};

/** Primary display label for a given semitone offset (0..36) */
export const OFFSET_TO_KEY_LABEL: Record<number, string> = {
  0: "Z",
  1: "S",
  2: "X",
  3: "D",
  4: "C",
  5: "V",
  6: "G",
  7: "B",
  8: "H",
  9: "N",
  10: "J",
  11: "M",
  12: "Q",
  13: "2",
  14: "W",
  15: "3",
  16: "E",
  17: "R",
  18: "5",
  19: "T",
  20: "6",
  21: "Y",
  22: "7",
  23: "U",
  24: "I",
  25: "9",
  26: "O",
  27: "0",
  28: "P",
  29: "[",
  30: "-",
  31: "]",
  32: "=",
  33: "\\",
  34: ";",
  35: "'",
  36: "/",
};

/**
 * VirtualPiano.net / Text-Sheet 61-key (5-octave) mapping.
 * Maps KeyboardEvent.code -> white-key semitone offset (0..60).
 * Holding Shift adds +1 semitone for black keys (where the white key has a sharp).
 */
export const VP_CODE_TO_WHITE_OFFSET: Record<string, number> = {
  // Octave 1 (C..B = 0..11)
  Digit1: 0,
  Digit2: 2,
  Digit3: 4,
  Digit4: 5,
  Digit5: 7,
  Digit6: 9,
  Digit7: 11,
  // Octave 2 (C..B = 12..23)
  Digit8: 12,
  Digit9: 14,
  Digit0: 16,
  KeyQ: 17,
  KeyW: 19,
  KeyE: 21,
  KeyR: 23,
  // Octave 3 (C..B = 24..35)
  KeyT: 24,
  KeyY: 26,
  KeyU: 28,
  KeyI: 29,
  KeyO: 31,
  KeyP: 33,
  KeyA: 35,
  // Octave 4 (C..B = 36..47)
  KeyS: 36,
  KeyD: 38,
  KeyF: 40,
  KeyG: 41,
  KeyH: 43,
  KeyJ: 45,
  KeyK: 47,
  // Octave 5 + Top C (C..C = 48..60)
  KeyL: 48,
  KeyZ: 50,
  KeyX: 52,
  KeyC: 53,
  KeyV: 55,
  KeyB: 57,
  KeyN: 59,
  KeyM: 60,
};

/** White-key offsets in 0..60 that have a black sharp (+1) when Shift is held */
export const VP_SHARPABLE_OFFSETS = new Set<number>([
  0, 2, 5, 7, 9,
  12, 14, 17, 19, 21,
  24, 26, 29, 31, 33,
  36, 38, 41, 43, 45,
  48, 50, 53, 55, 57,
]);

/** Display character for each semitone offset 0..60 in VirtualPiano.net notation */
export const VP_OFFSET_TO_KEY_LABEL: Record<number, string> = {
  0: "1", 1: "!", 2: "2", 3: "@", 4: "3", 5: "4", 6: "$", 7: "5", 8: "%", 9: "6", 10: "^", 11: "7",
  12: "8", 13: "*", 14: "9", 15: "(", 16: "0", 17: "q", 18: "Q", 19: "w", 20: "W", 21: "e", 22: "E", 23: "r",
  24: "t", 25: "T", 26: "y", 27: "Y", 28: "u", 29: "i", 30: "I", 31: "o", 32: "O", 33: "p", 34: "P", 35: "a",
  36: "s", 37: "S", 38: "d", 39: "D", 40: "f", 41: "g", 42: "G", 43: "h", 44: "H", 45: "j", 46: "J", 47: "k",
  48: "l", 49: "L", 50: "z", 51: "Z", 52: "x", 53: "c", 54: "C", 55: "v", 56: "V", 57: "b", 58: "B", 59: "n", 60: "m",
};

export function getKeyLabelForMidi(
  midi: number,
  qwertyOctave: number,
  keyboardMode: KeyboardMode
): string | undefined {
  const baseMidi = (qwertyOctave + 1) * 12;
  const offset = midi - baseMidi;
  if (keyboardMode === "virtualpiano") {
    return VP_OFFSET_TO_KEY_LABEL[offset];
  }
  const direct = OFFSET_TO_KEY_LABEL[offset];
  if (direct) return direct;
  if (offset >= 37 && offset <= 48) {
    const shifted = OFFSET_TO_KEY_LABEL[offset - 12];
    if (shifted) return `⇧${shifted}`;
  }
  return undefined;
}

export const DEFAULT_SETTINGS: AppSettings = {
  voice: "grand",
  masterVolume: 0.8,
  reverbMix: 0.25,
  velocity: 0.85,
  brightness: 0.65,
  attack: 0.75,
  decay: 0.65,
  detune: 0.25,
  stereoWidth: 0.6,
  keyboardMode: "daw",
  keyLabelMode: "both",
  startOctave: 2,
  octaveCount: FULL_KEYBOARD_OCTAVES,
  qwertyOctave: 2,
  metronomeBpm: 100,
  metronomeTimeSig: "4/4",
};

export const KEYBIND_ITEMS: KeybindItem[] = [
  {
    keys: ["Z", "–", "M"],
    description: "Play first octave white and black keys (S D G H J for sharps)",
    category: "Playback",
  },
  {
    keys: ["Q", "–", "U"],
    description: "Play second octave keys (2 3 5 6 7 for sharps)",
    category: "Playback",
  },
  {
    keys: ["I", "–", "/"],
    description: "Play third octave keys through C+3 (9 0 - = ; for sharps)",
    category: "Playback",
  },
  {
    keys: ["Shift", "+", "Key"],
    description: "Transpose held piano key up +1 octave to reach the 4th octave",
    category: "Playback",
  },
  {
    keys: ["Space"],
    description: "Hold sustain (damper) pedal to keep notes ringing after release",
    category: "Playback",
  },
  {
    keys: ["ArrowLeft", "/", "ArrowRight"],
    description: "Shift QWERTY keyboard octave down or up",
    category: "Playback",
  },
  {
    keys: ["Alt", "+", "R"],
    description: "Toggle live performance recording",
    category: "Playback",
  },
  {
    keys: ["Esc"],
    description: "Silence all sounding notes and close active modals",
    category: "Playback",
  },
  {
    keys: ["Alt", "+", "F"],
    description: "Toggle Focus Mode (keyboard-only view)",
    category: "Interface",
  },
  {
    keys: ["Ctrl", "+", "B"],
    description: "Toggle navigation sidebar open or collapsed",
    category: "Navigation",
  },
  {
    keys: ["Alt", "+", "1–6"],
    description: "Switch views (Play, Studio, Chords & Scales, Recordings, Shortcuts, Settings)",
    category: "Navigation",
  },
  {
    keys: ["Ctrl", "+"],
    description: "Zoom interface in (up to 180%)",
    category: "Interface",
  },
  {
    keys: ["Ctrl", "-"],
    description: "Zoom interface out (down to 70%)",
    category: "Interface",
  },
  {
    keys: ["Ctrl", "0"],
    description: "Reset interface zoom to 100%",
    category: "Interface",
  },
];
