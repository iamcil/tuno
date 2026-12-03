export type VoiceId = "grand" | "upright" | "rhodes" | "harpsichord" | "organ";

export type KeyLabelMode = "both" | "notes" | "keys" | "off";

export type NavPage = "play" | "theory" | "recordings" | "keybinds" | "settings";

export type ThemeMode = "light" | "dark";

export interface VoicePreset {
  id: VoiceId;
  name: string;
  subtitle: string;
  description: string;
}

export interface ToneSettings {
  voice: VoiceId;
  masterVolume: number; // 0 to 1
  reverbMix: number; // 0 to 1
  velocity: number; // 0.3 to 1
  brightness: number; // 0 to 1
  attack: number; // 0 to 1
  decay: number; // 0 to 1
  detune: number; // 0 to 1
  stereoWidth: number; // 0 to 1
}

export interface SoundPreset {
  id: string;
  name: string;
  builtIn?: boolean;
  tone: ToneSettings;
}

export interface PianoKeyInfo {
  midi: number;
  noteName: string;
  pitchClass: number;
  octave: number;
  isBlack: boolean;
  frequency: number;
}

export interface RecordedEvent {
  type: "noteon" | "noteoff" | "sustain";
  timeMs: number;
  midi?: number;
  velocity?: number;
  sustain?: boolean;
}

export interface Recording {
  id: string;
  title: string;
  createdAt: string;
  durationMs: number;
  voice: VoiceId;
  noteCount: number;
  events: RecordedEvent[];
}

export interface ChordQuality {
  id: string;
  name: string;
  symbol: string;
  intervals: number[];
  category: "Triad" | "Seventh" | "Suspended" | "Extended";
  description: string;
}

export interface ScaleDefinition {
  id: string;
  name: string;
  intervals: number[];
  category: "Diatonic" | "Pentatonic" | "Blues & Jazz" | "Symmetric";
  description: string;
}

export interface AppSettings extends ToneSettings {
  keyLabelMode: KeyLabelMode;
  startOctave: number; // 1 to 4 (full 4-octave range)
  qwertyOctave: number; // 1 to 5
  metronomeBpm: number;
  metronomeTimeSig: "4/4" | "3/4" | "6/8";
}

export interface KeybindItem {
  keys: string[];
  description: string;
  category: "Playback" | "Navigation" | "Interface";
}
