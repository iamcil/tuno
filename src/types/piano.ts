export type VoiceId =
  | "grand"
  | "upright"
  | "rhodes"
  | "wurlitzer"
  | "clavinet"
  | "celesta"
  | "harpsichord"
  | "organ"
  | "pipe_organ"
  | "nylon_guitar"
  | "steel_guitar"
  | "clean_electric_guitar"
  | "concert_harp"
  | "violin_ensemble"
  | "upright_bass"
  | "synth_bass"
  | "vibraphone"
  | "marimba"
  | "brass_horn"
  | "synth_lead"
  | "synth_pad";

export type KeyLabelMode = "both" | "notes" | "keys" | "off";

export type NavPage =
  | "play"
  | "studio"
  | "theory"
  | "recordings"
  | "keybinds"
  | "settings";

export type ThemeMode = "light" | "dark";

export type KeyboardMode = "daw" | "virtualpiano";

export type SnapDivision = 1 | 0.5 | 0.25 | 0;

export interface StudioNote {
  id: string;
  midi: number;
  startBeat: number;
  durationBeats: number;
  velocity: number;
}

export interface StudioTrack {
  id: string;
  name: string;
  voice: VoiceId;
  volume: number; // 0..1
  mute: boolean;
  solo: boolean;
  notes: StudioNote[];
}

export interface StudioProject {
  id: string;
  title: string;
  bpm: number;
  beatsPerBar: number;
  totalBars: number;
  loopEnabled: boolean;
  loopStartBar: number; // 0-based inclusive
  loopEndBar: number; // 0-based exclusive
  tracks: StudioTrack[];
  updatedAt: string;
}

export interface VoicePreset {
  id: VoiceId;
  name: string;
  subtitle: string;
  category: string;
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
  category?: string;
  forVoice?: VoiceId;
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
  keyboardMode: KeyboardMode;
  keyLabelMode: KeyLabelMode;
  startOctave: number; // 1 to 7 (clamped to 8 - octaveCount)
  octaveCount: number; // 1 to 7 octaves displayed at a time
  qwertyOctave: number; // 1 to 5
  metronomeBpm: number;
  metronomeTimeSig: "4/4" | "3/4" | "6/8";
  midiEnabled: boolean;
  midiInputId: string; // "all" or specific MIDIInput.id
  midiVelocitySensitive: boolean;
}

export interface MidiDeviceInfo {
  id: string;
  name: string;
  manufacturer: string;
}

export interface KeybindItem {
  keys: string[];
  description: string;
  category: "Playback" | "Navigation" | "Interface";
}
