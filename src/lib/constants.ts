import type {
  AppSettings,
  KeybindItem,
  KeyboardMode,
  PianoKeyInfo,
  SoundPreset,
  ToneSettings,
  VoiceId,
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
  // Acoustic & Electric Pianos
  {
    id: "grand",
    name: "Concert Grand",
    subtitle: "Acoustic Piano",
    category: "Pianos & Keys",
    description:
      "Balanced multi-harmonic grand piano with clear hammer transient and warm decay.",
  },
  {
    id: "upright",
    name: "Felt Upright",
    subtitle: "Intimate Piano",
    category: "Pianos & Keys",
    description:
      "Softened felt-damper tone with muted upper partials for quiet solo passages.",
  },
  {
    id: "rhodes",
    name: "Electric Tine",
    subtitle: "Bell EP",
    category: "Pianos & Keys",
    description:
      "Bell-like tine attack over a warm fundamental sustain with gentle shimmer.",
  },
  {
    id: "wurlitzer",
    name: "Wurlitzer Reed",
    subtitle: "Vintage EP",
    category: "Pianos & Keys",
    description:
      "Warm, punchy electric reed piano with expressive midrange bark.",
  },
  {
    id: "clavinet",
    name: "Clavinet",
    subtitle: "Funk Plucked",
    category: "Pianos & Keys",
    description:
      "Percussive, snappy plucked string voice built for rhythmic riffs.",
  },
  {
    id: "harpsichord",
    name: "Harpsichord",
    subtitle: "Baroque Plucked",
    category: "Pianos & Keys",
    description:
      "Crisp plucked string timbre rich in upper overtones and rapid articulation.",
  },
  {
    id: "organ",
    name: "Chamber Organ",
    subtitle: "Drawbar Organ",
    category: "Pianos & Keys",
    description:
      "Continuous harmonic drawbar voicing ideal for sustained chords and counterpoint.",
  },
  {
    id: "pipe_organ",
    name: "Pipe Organ",
    subtitle: "Cathedral Organ",
    category: "Pianos & Keys",
    description:
      "Full cathedral pipe ranks with sub-octave depth and shimmering mixtures.",
  },

  // Guitars & Plucked
  {
    id: "nylon_guitar",
    name: "Nylon Acoustic Guitar",
    subtitle: "Classical Plucked",
    category: "Guitars & Plucked",
    description:
      "Warm finger-plucked classical nylon guitar with rounded body resonance.",
  },
  {
    id: "steel_guitar",
    name: "Steel Acoustic Guitar",
    subtitle: "Bright Folk",
    category: "Guitars & Plucked",
    description:
      "Crisp steel-string acoustic guitar with shimmering harmonics and clear pick attack.",
  },
  {
    id: "clean_electric_guitar",
    name: "Clean Electric Guitar",
    subtitle: "Jazz Hollowbody",
    category: "Guitars & Plucked",
    description:
      "Smooth clean electric guitar with warm hollowbody midrange and sustain.",
  },
  {
    id: "concert_harp",
    name: "Concert Harp",
    subtitle: "Orchestral Harp",
    category: "Guitars & Plucked",
    description:
      "Luminous plucked orchestral harp with pure fundamental and singing overtones.",
  },

  // Strings & Bass
  {
    id: "violin_ensemble",
    name: "String Ensemble",
    subtitle: "Bowed Strings",
    category: "Strings & Bass",
    description:
      "Lush bowed orchestral string section with expressive bloom and chorus warmth.",
  },
  {
    id: "upright_bass",
    name: "Upright Acoustic Bass",
    subtitle: "Pizzicato Double Bass",
    category: "Strings & Bass",
    description:
      "Deep woody finger-plucked acoustic bass with warm low-end weight.",
  },
  {
    id: "synth_bass",
    name: "Analog Synth Bass",
    subtitle: "Sub Saw Bass",
    category: "Strings & Bass",
    description:
      "Punchy resonant analog bass with brisk filter sweep and sub-octave body.",
  },

  // Mallets, Brass & Synth
  {
    id: "vibraphone",
    name: "Vibraphone",
    subtitle: "Metallic Mallet",
    category: "Mallets, Brass & Synth",
    description:
      "Singing metallic mallet bars with gentle shimmer and crystalline overtones.",
  },
  {
    id: "marimba",
    name: "Concert Marimba",
    subtitle: "Wooden Mallet",
    category: "Mallets, Brass & Synth",
    description:
      "Warm rosewood bar percussion with soft wooden knock and natural decay.",
  },
  {
    id: "celesta",
    name: "Celesta",
    subtitle: "Bell Chime",
    category: "Mallets, Brass & Synth",
    description:
      "Delicate felt-struck steel plates with glistening bell-like upper partials.",
  },
  {
    id: "brass_horn",
    name: "Warm Brass",
    subtitle: "French Horn",
    category: "Mallets, Brass & Synth",
    description:
      "Sustained warm brass horn section with smooth embouchure filter swell.",
  },
  {
    id: "synth_lead",
    name: "Analog Synth Lead",
    subtitle: "Poly / Mono Lead",
    category: "Mallets, Brass & Synth",
    description:
      "Bright detuned saw and square synth lead with crisp articulation.",
  },
  {
    id: "synth_pad",
    name: "Warm Synth Pad",
    subtitle: "Analog Pad",
    category: "Mallets, Brass & Synth",
    description:
      "Detuned analog pad with slow attack bloom and lush stereo sustain.",
  },
];

function createStylePreset(
  id: string,
  name: string,
  category: string,
  forVoice: VoiceId | undefined,
  shaping: Omit<ToneSettings, "voice">
): SoundPreset {
  return {
    id,
    name,
    category,
    forVoice,
    builtIn: true,
    tone: {
      voice: forVoice ?? "grand",
      ...shaping,
    },
  };
}

export const BUILT_IN_SOUND_PRESETS: SoundPreset[] = [
  // Concert Grand
  createStylePreset("grand_studio_clean", "Studio Clean", "Instrument Styles", "grand", {
    brightness: 0.65,
    attack: 0.75,
    decay: 0.65,
    detune: 0.25,
    stereoWidth: 0.6,
    velocity: 0.85,
    reverbMix: 0.25,
    masterVolume: 0.8,
  }),
  createStylePreset("grand_concert_hall", "Concert Hall", "Instrument Styles", "grand", {
    brightness: 0.68,
    attack: 0.76,
    decay: 0.74,
    detune: 0.26,
    stereoWidth: 0.76,
    velocity: 0.85,
    reverbMix: 0.48,
    masterVolume: 0.8,
  }),
  createStylePreset("grand_romantic_nocturne", "Romantic Nocturne", "Instrument Styles", "grand", {
    brightness: 0.44,
    attack: 0.5,
    decay: 0.86,
    detune: 0.3,
    stereoWidth: 0.7,
    velocity: 0.72,
    reverbMix: 0.52,
    masterVolume: 0.8,
  }),
  createStylePreset("grand_jazz_club", "Jazz Club", "Instrument Styles", "grand", {
    brightness: 0.74,
    attack: 0.86,
    decay: 0.52,
    detune: 0.28,
    stereoWidth: 0.48,
    velocity: 0.88,
    reverbMix: 0.18,
    masterVolume: 0.82,
  }),
  createStylePreset("grand_pop_bright", "Pop Bright", "Instrument Styles", "grand", {
    brightness: 0.84,
    attack: 0.9,
    decay: 0.64,
    detune: 0.22,
    stereoWidth: 0.8,
    velocity: 0.92,
    reverbMix: 0.28,
    masterVolume: 0.82,
  }),

  // Felt Upright
  createStylePreset("upright_intimate_felt", "Intimate Felt", "Instrument Styles", "upright", {
    brightness: 0.34,
    attack: 0.45,
    decay: 0.56,
    detune: 0.32,
    stereoWidth: 0.38,
    velocity: 0.72,
    reverbMix: 0.2,
    masterVolume: 0.82,
  }),
  createStylePreset("upright_parlor_warm", "Parlor Upright", "Instrument Styles", "upright", {
    brightness: 0.5,
    attack: 0.62,
    decay: 0.62,
    detune: 0.4,
    stereoWidth: 0.46,
    velocity: 0.8,
    reverbMix: 0.26,
    masterVolume: 0.82,
  }),
  createStylePreset("upright_midnight_study", "Midnight Study", "Instrument Styles", "upright", {
    brightness: 0.24,
    attack: 0.36,
    decay: 0.7,
    detune: 0.46,
    stereoWidth: 0.52,
    velocity: 0.68,
    reverbMix: 0.38,
    masterVolume: 0.82,
  }),

  // Electric Tine (Rhodes)
  createStylePreset("rhodes_neosoul", "Neo-Soul Warmth", "Instrument Styles", "rhodes", {
    brightness: 0.46,
    attack: 0.56,
    decay: 0.84,
    detune: 0.56,
    stereoWidth: 0.86,
    velocity: 0.78,
    reverbMix: 0.42,
    masterVolume: 0.82,
  }),
  createStylePreset("rhodes_bell_tine", "Crisp Bell Tine", "Instrument Styles", "rhodes", {
    brightness: 0.72,
    attack: 0.78,
    decay: 0.72,
    detune: 0.38,
    stereoWidth: 0.72,
    velocity: 0.86,
    reverbMix: 0.28,
    masterVolume: 0.8,
  }),
  createStylePreset("rhodes_midnight_ep", "Midnight Rhodes", "Instrument Styles", "rhodes", {
    brightness: 0.3,
    attack: 0.42,
    decay: 0.68,
    detune: 0.68,
    stereoWidth: 0.5,
    velocity: 0.72,
    reverbMix: 0.32,
    masterVolume: 0.82,
  }),

  // Wurlitzer Reed
  createStylePreset("wurli_vintage_lounge", "Vintage Lounge", "Instrument Styles", "wurlitzer", {
    brightness: 0.52,
    attack: 0.66,
    decay: 0.68,
    detune: 0.42,
    stereoWidth: 0.64,
    velocity: 0.82,
    reverbMix: 0.28,
    masterVolume: 0.82,
  }),
  createStylePreset("wurli_soul_bark", "Soul Bark", "Instrument Styles", "wurlitzer", {
    brightness: 0.74,
    attack: 0.86,
    decay: 0.56,
    detune: 0.28,
    stereoWidth: 0.54,
    velocity: 0.92,
    reverbMix: 0.16,
    masterVolume: 0.82,
  }),

  // Clavinet
  createStylePreset("clav_funk_bite", "Funk Bite", "Instrument Styles", "clavinet", {
    brightness: 0.84,
    attack: 0.94,
    decay: 0.36,
    detune: 0.18,
    stereoWidth: 0.5,
    velocity: 0.92,
    reverbMix: 0.1,
    masterVolume: 0.8,
  }),
  createStylePreset("clav_wah_muted", "Muted Groove", "Instrument Styles", "clavinet", {
    brightness: 0.48,
    attack: 0.86,
    decay: 0.28,
    detune: 0.24,
    stereoWidth: 0.42,
    velocity: 0.86,
    reverbMix: 0.14,
    masterVolume: 0.82,
  }),

  // Harpsichord
  createStylePreset("harpsi_baroque_crisp", "Baroque Crisp", "Instrument Styles", "harpsichord", {
    brightness: 0.85,
    attack: 0.94,
    decay: 0.4,
    detune: 0.2,
    stereoWidth: 0.5,
    velocity: 0.88,
    reverbMix: 0.24,
    masterVolume: 0.76,
  }),
  createStylePreset("harpsi_chamber_court", "Chamber Court", "Instrument Styles", "harpsichord", {
    brightness: 0.68,
    attack: 0.84,
    decay: 0.54,
    detune: 0.26,
    stereoWidth: 0.62,
    velocity: 0.82,
    reverbMix: 0.4,
    masterVolume: 0.78,
  }),

  // Chamber Organ
  createStylePreset("organ_gospel_drawbar", "Drawbar Warmth", "Instrument Styles", "organ", {
    brightness: 0.62,
    attack: 0.8,
    decay: 0.7,
    detune: 0.42,
    stereoWidth: 0.68,
    velocity: 0.82,
    reverbMix: 0.36,
    masterVolume: 0.78,
  }),
  createStylePreset("organ_jazz_perc", "Jazz B-Tone", "Instrument Styles", "organ", {
    brightness: 0.76,
    attack: 0.9,
    decay: 0.45,
    detune: 0.5,
    stereoWidth: 0.74,
    velocity: 0.86,
    reverbMix: 0.24,
    masterVolume: 0.78,
  }),

  // Pipe Organ
  createStylePreset("pipe_cathedral_grand", "Cathedral Principal", "Instrument Styles", "pipe_organ", {
    brightness: 0.56,
    attack: 0.46,
    decay: 0.92,
    detune: 0.48,
    stereoWidth: 0.9,
    velocity: 0.82,
    reverbMix: 0.72,
    masterVolume: 0.76,
  }),
  createStylePreset("pipe_chapel_flute", "Chapel Flute", "Instrument Styles", "pipe_organ", {
    brightness: 0.36,
    attack: 0.38,
    decay: 0.8,
    detune: 0.3,
    stereoWidth: 0.72,
    velocity: 0.76,
    reverbMix: 0.54,
    masterVolume: 0.78,
  }),

  // Nylon Acoustic Guitar
  createStylePreset("nylon_classical_concert", "Classical Fingerpick", "Instrument Styles", "nylon_guitar", {
    brightness: 0.52,
    attack: 0.68,
    decay: 0.66,
    detune: 0.22,
    stereoWidth: 0.54,
    velocity: 0.82,
    reverbMix: 0.3,
    masterVolume: 0.84,
  }),
  createStylePreset("nylon_bossa_warm", "Bossa Lounge", "Instrument Styles", "nylon_guitar", {
    brightness: 0.4,
    attack: 0.58,
    decay: 0.52,
    detune: 0.28,
    stereoWidth: 0.42,
    velocity: 0.76,
    reverbMix: 0.22,
    masterVolume: 0.84,
  }),
  createStylePreset("nylon_spanish_hall", "Spanish Recital", "Instrument Styles", "nylon_guitar", {
    brightness: 0.64,
    attack: 0.76,
    decay: 0.74,
    detune: 0.24,
    stereoWidth: 0.68,
    velocity: 0.86,
    reverbMix: 0.44,
    masterVolume: 0.82,
  }),

  // Steel Acoustic Guitar
  createStylePreset("steel_folk_fingerstyle", "Fingerstyle Folk", "Instrument Styles", "steel_guitar", {
    brightness: 0.68,
    attack: 0.78,
    decay: 0.68,
    detune: 0.24,
    stereoWidth: 0.58,
    velocity: 0.84,
    reverbMix: 0.26,
    masterVolume: 0.82,
  }),
  createStylePreset("steel_twelve_shimmer", "12-String Chorus", "Instrument Styles", "steel_guitar", {
    brightness: 0.78,
    attack: 0.72,
    decay: 0.76,
    detune: 0.7,
    stereoWidth: 0.86,
    velocity: 0.84,
    reverbMix: 0.38,
    masterVolume: 0.8,
  }),
  createStylePreset("steel_bright_pick", "Studio Strum", "Instrument Styles", "steel_guitar", {
    brightness: 0.84,
    attack: 0.9,
    decay: 0.54,
    detune: 0.2,
    stereoWidth: 0.66,
    velocity: 0.9,
    reverbMix: 0.18,
    masterVolume: 0.82,
  }),

  // Clean Electric Guitar
  createStylePreset("elec_jazz_hollowbody", "Jazz Hollowbody", "Instrument Styles", "clean_electric_guitar", {
    brightness: 0.44,
    attack: 0.68,
    decay: 0.7,
    detune: 0.24,
    stereoWidth: 0.48,
    velocity: 0.82,
    reverbMix: 0.28,
    masterVolume: 0.84,
  }),
  createStylePreset("elec_ambient_clean", "Ambient Chorus Clean", "Instrument Styles", "clean_electric_guitar", {
    brightness: 0.62,
    attack: 0.56,
    decay: 0.86,
    detune: 0.6,
    stereoWidth: 0.88,
    velocity: 0.78,
    reverbMix: 0.58,
    masterVolume: 0.82,
  }),
  createStylePreset("elec_funk_clean", "Tight Funk Clean", "Instrument Styles", "clean_electric_guitar", {
    brightness: 0.78,
    attack: 0.92,
    decay: 0.4,
    detune: 0.16,
    stereoWidth: 0.44,
    velocity: 0.9,
    reverbMix: 0.12,
    masterVolume: 0.84,
  }),

  // Concert Harp
  createStylePreset("harp_orchestral_gliss", "Orchestral Recital", "Instrument Styles", "concert_harp", {
    brightness: 0.6,
    attack: 0.66,
    decay: 0.82,
    detune: 0.22,
    stereoWidth: 0.76,
    velocity: 0.8,
    reverbMix: 0.46,
    masterVolume: 0.82,
  }),
  createStylePreset("harp_ethereal_mist", "Ethereal Mist", "Instrument Styles", "concert_harp", {
    brightness: 0.5,
    attack: 0.48,
    decay: 0.92,
    detune: 0.44,
    stereoWidth: 0.92,
    velocity: 0.74,
    reverbMix: 0.68,
    masterVolume: 0.82,
  }),

  // String Ensemble
  createStylePreset("strings_chamber_legato", "Chamber Legato", "Instrument Styles", "violin_ensemble", {
    brightness: 0.54,
    attack: 0.42,
    decay: 0.82,
    detune: 0.48,
    stereoWidth: 0.84,
    velocity: 0.78,
    reverbMix: 0.48,
    masterVolume: 0.78,
  }),
  createStylePreset("strings_cinematic_adagio", "Cinematic Adagio", "Instrument Styles", "violin_ensemble", {
    brightness: 0.46,
    attack: 0.2,
    decay: 0.94,
    detune: 0.58,
    stereoWidth: 0.94,
    velocity: 0.76,
    reverbMix: 0.68,
    masterVolume: 0.78,
  }),
  createStylePreset("strings_spiccato_bright", "Studio Marcato", "Instrument Styles", "violin_ensemble", {
    brightness: 0.76,
    attack: 0.8,
    decay: 0.56,
    detune: 0.36,
    stereoWidth: 0.72,
    velocity: 0.88,
    reverbMix: 0.32,
    masterVolume: 0.78,
  }),

  // Upright Acoustic Bass
  createStylePreset("bass_jazz_walking", "Jazz Walking Wood", "Instrument Styles", "upright_bass", {
    brightness: 0.48,
    attack: 0.74,
    decay: 0.52,
    detune: 0.16,
    stereoWidth: 0.22,
    velocity: 0.88,
    reverbMix: 0.12,
    masterVolume: 0.88,
  }),
  createStylePreset("bass_sub_deep", "Warm Deep Pluck", "Instrument Styles", "upright_bass", {
    brightness: 0.28,
    attack: 0.56,
    decay: 0.68,
    detune: 0.12,
    stereoWidth: 0.16,
    velocity: 0.84,
    reverbMix: 0.08,
    masterVolume: 0.9,
  }),

  // Analog Synth Bass
  createStylePreset("sbass_punchy_sub", "Punchy Sub Bass", "Instrument Styles", "synth_bass", {
    brightness: 0.58,
    attack: 0.9,
    decay: 0.46,
    detune: 0.28,
    stereoWidth: 0.24,
    velocity: 0.9,
    reverbMix: 0.06,
    masterVolume: 0.84,
  }),
  createStylePreset("sbass_acid_bite", "Resonant Drive", "Instrument Styles", "synth_bass", {
    brightness: 0.84,
    attack: 0.94,
    decay: 0.38,
    detune: 0.4,
    stereoWidth: 0.32,
    velocity: 0.94,
    reverbMix: 0.08,
    masterVolume: 0.82,
  }),

  // Vibraphone
  createStylePreset("vibes_cool_jazz", "Cool Jazz Vibes", "Instrument Styles", "vibraphone", {
    brightness: 0.58,
    attack: 0.72,
    decay: 0.78,
    detune: 0.34,
    stereoWidth: 0.74,
    velocity: 0.8,
    reverbMix: 0.4,
    masterVolume: 0.82,
  }),
  createStylePreset("vibes_ambient_ring", "Ambient Glass", "Instrument Styles", "vibraphone", {
    brightness: 0.68,
    attack: 0.52,
    decay: 0.94,
    detune: 0.52,
    stereoWidth: 0.9,
    velocity: 0.74,
    reverbMix: 0.64,
    masterVolume: 0.82,
  }),

  // Concert Marimba
  createStylePreset("marimba_rosewood", "Warm Rosewood", "Instrument Styles", "marimba", {
    brightness: 0.52,
    attack: 0.82,
    decay: 0.5,
    detune: 0.16,
    stereoWidth: 0.58,
    velocity: 0.86,
    reverbMix: 0.24,
    masterVolume: 0.86,
  }),
  createStylePreset("marimba_bright_mallet", "Crisp Solo Mallet", "Instrument Styles", "marimba", {
    brightness: 0.74,
    attack: 0.92,
    decay: 0.42,
    detune: 0.14,
    stereoWidth: 0.64,
    velocity: 0.9,
    reverbMix: 0.2,
    masterVolume: 0.86,
  }),

  // Celesta
  createStylePreset("celesta_music_box", "Music Box Chime", "Instrument Styles", "celesta", {
    brightness: 0.72,
    attack: 0.84,
    decay: 0.68,
    detune: 0.22,
    stereoWidth: 0.7,
    velocity: 0.8,
    reverbMix: 0.42,
    masterVolume: 0.82,
  }),
  createStylePreset("celesta_starlight", "Starlight Celesta", "Instrument Styles", "celesta", {
    brightness: 0.82,
    attack: 0.68,
    decay: 0.88,
    detune: 0.46,
    stereoWidth: 0.9,
    velocity: 0.76,
    reverbMix: 0.66,
    masterVolume: 0.8,
  }),

  // Warm Brass
  createStylePreset("brass_french_horn", "Orchestral Horn", "Instrument Styles", "brass_horn", {
    brightness: 0.52,
    attack: 0.58,
    decay: 0.72,
    detune: 0.34,
    stereoWidth: 0.7,
    velocity: 0.82,
    reverbMix: 0.46,
    masterVolume: 0.8,
  }),
  createStylePreset("brass_fanfare_bright", "Bold Fanfare", "Instrument Styles", "brass_horn", {
    brightness: 0.8,
    attack: 0.86,
    decay: 0.62,
    detune: 0.42,
    stereoWidth: 0.78,
    velocity: 0.92,
    reverbMix: 0.38,
    masterVolume: 0.8,
  }),

  // Analog Synth Lead
  createStylePreset("slead_classic_mono", "Classic Synth Lead", "Instrument Styles", "synth_lead", {
    brightness: 0.76,
    attack: 0.88,
    decay: 0.56,
    detune: 0.46,
    stereoWidth: 0.66,
    velocity: 0.88,
    reverbMix: 0.28,
    masterVolume: 0.78,
  }),
  createStylePreset("slead_retro_glide", "Retro Wide Lead", "Instrument Styles", "synth_lead", {
    brightness: 0.62,
    attack: 0.68,
    decay: 0.74,
    detune: 0.68,
    stereoWidth: 0.88,
    velocity: 0.84,
    reverbMix: 0.46,
    masterVolume: 0.78,
  }),

  // Warm Synth Pad
  createStylePreset("pad_warm_analog", "Warm Analog Swell", "Instrument Styles", "synth_pad", {
    brightness: 0.46,
    attack: 0.3,
    decay: 0.9,
    detune: 0.62,
    stereoWidth: 0.92,
    velocity: 0.78,
    reverbMix: 0.64,
    masterVolume: 0.78,
  }),
  createStylePreset("pad_aurora_wide", "Aurora Lush", "Instrument Styles", "synth_pad", {
    brightness: 0.66,
    attack: 0.22,
    decay: 0.96,
    detune: 0.78,
    stereoWidth: 0.96,
    velocity: 0.76,
    reverbMix: 0.78,
    masterVolume: 0.76,
  }),

  // Universal Styles (compatible with any instrument)
  createStylePreset("universal_lofi_tape", "Lo-Fi Tape", "Universal Styles", undefined, {
    brightness: 0.2,
    attack: 0.36,
    decay: 0.42,
    detune: 0.78,
    stereoWidth: 0.25,
    velocity: 0.68,
    reverbMix: 0.16,
    masterVolume: 0.84,
  }),
  createStylePreset("universal_dry_punchy", "Dry & Punchy", "Universal Styles", undefined, {
    brightness: 0.76,
    attack: 0.94,
    decay: 0.36,
    detune: 0.14,
    stereoWidth: 0.52,
    velocity: 0.92,
    reverbMix: 0.06,
    masterVolume: 0.84,
  }),
  createStylePreset("universal_dream_shimmer", "Dream Shimmer", "Universal Styles", undefined, {
    brightness: 0.7,
    attack: 0.28,
    decay: 0.92,
    detune: 0.66,
    stereoWidth: 0.94,
    velocity: 0.76,
    reverbMix: 0.74,
    masterVolume: 0.8,
  }),
  createStylePreset("universal_cathedral", "Cathedral Reverb", "Universal Styles", undefined, {
    brightness: 0.5,
    attack: 0.4,
    decay: 0.9,
    detune: 0.44,
    stereoWidth: 0.92,
    velocity: 0.8,
    reverbMix: 0.84,
    masterVolume: 0.78,
  }),
];

export function getDefaultStyleForVoice(voice: VoiceId): SoundPreset {
  return (
    BUILT_IN_SOUND_PRESETS.find((p) => p.forVoice === voice) ??
    BUILT_IN_SOUND_PRESETS[0]
  );
}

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
  midiEnabled: true,
  midiInputId: "all",
  midiVelocitySensitive: true,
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
