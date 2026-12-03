import type { ChordQuality, ScaleDefinition } from "../types/piano";
import { NOTE_NAMES } from "./constants";

export const CHORD_QUALITIES: ChordQuality[] = [
  {
    id: "maj",
    name: "Major",
    symbol: "",
    intervals: [0, 4, 7],
    category: "Triad",
    description: "Bright, stable triad built on a major third and perfect fifth.",
  },
  {
    id: "min",
    name: "Minor",
    symbol: "m",
    intervals: [0, 3, 7],
    category: "Triad",
    description: "Reflective triad formed by lowering the third by one semitone.",
  },
  {
    id: "dim",
    name: "Diminished",
    symbol: "dim",
    intervals: [0, 3, 6],
    category: "Triad",
    description: "Tense, symmetrical triad stacking two minor thirds.",
  },
  {
    id: "aug",
    name: "Augmented",
    symbol: "aug",
    intervals: [0, 4, 8],
    category: "Triad",
    description: "Open, unresolved triad stacking two major thirds.",
  },
  {
    id: "maj7",
    name: "Major 7th",
    symbol: "maj7",
    intervals: [0, 4, 7, 11],
    category: "Seventh",
    description: "Lush four-note harmony pairing a major triad with a major seventh.",
  },
  {
    id: "min7",
    name: "Minor 7th",
    symbol: "m7",
    intervals: [0, 3, 7, 10],
    category: "Seventh",
    description: "Warm, mellow four-note chord common in jazz and neo-classical voicings.",
  },
  {
    id: "dom7",
    name: "Dominant 7th",
    symbol: "7",
    intervals: [0, 4, 7, 10],
    category: "Seventh",
    description: "Contains an inner tritone that pulls naturally toward resolution.",
  },
  {
    id: "m7b5",
    name: "Half-Diminished",
    symbol: "m7b5",
    intervals: [0, 3, 6, 10],
    category: "Seventh",
    description: "Diminished triad topped with a minor seventh; essential in minor ii-V progressions.",
  },
  {
    id: "sus2",
    name: "Suspended 2nd",
    symbol: "sus2",
    intervals: [0, 2, 7],
    category: "Suspended",
    description: "Replaces the third with a major second for an open, airy resonance.",
  },
  {
    id: "sus4",
    name: "Suspended 4th",
    symbol: "sus4",
    intervals: [0, 5, 7],
    category: "Suspended",
    description: "Replaces the third with a perfect fourth, creating gentle forward tension.",
  },
  {
    id: "add9",
    name: "Add 9",
    symbol: "add9",
    intervals: [0, 4, 7, 14],
    category: "Extended",
    description: "Major triad colored with a ninth above the root without a seventh.",
  },
  {
    id: "min9",
    name: "Minor 9th",
    symbol: "m9",
    intervals: [0, 3, 7, 10, 14],
    category: "Extended",
    description: "Rich minor seventh extended with a luminous ninth interval.",
  },
];

export const SCALE_DEFINITIONS: ScaleDefinition[] = [
  {
    id: "major",
    name: "Major (Ionian)",
    intervals: [0, 2, 4, 5, 7, 9, 11],
    category: "Diatonic",
    description: "The foundational seven-note diatonic scale with whole and half steps: W-W-H-W-W-W-H.",
  },
  {
    id: "natural-minor",
    name: "Natural Minor (Aeolian)",
    intervals: [0, 2, 3, 5, 7, 8, 10],
    category: "Diatonic",
    description: "Relative minor mode featuring a lowered third, sixth, and seventh.",
  },
  {
    id: "harmonic-minor",
    name: "Harmonic Minor",
    intervals: [0, 2, 3, 5, 7, 8, 11],
    category: "Diatonic",
    description: "Natural minor with a raised leading tone, creating a dramatic augmented second.",
  },
  {
    id: "dorian",
    name: "Dorian Mode",
    intervals: [0, 2, 3, 5, 7, 9, 10],
    category: "Diatonic",
    description: "Minor mode with a raised natural sixth, widely used in modal jazz and folk.",
  },
  {
    id: "lydian",
    name: "Lydian Mode",
    intervals: [0, 2, 4, 6, 7, 9, 11],
    category: "Diatonic",
    description: "Major mode with a raised fourth degree, giving an expansive, luminous color.",
  },
  {
    id: "mixolydian",
    name: "Mixolydian Mode",
    intervals: [0, 2, 4, 5, 7, 9, 10],
    category: "Diatonic",
    description: "Major mode with a flattened seventh; characteristic of dominant vamps.",
  },
  {
    id: "maj-pentatonic",
    name: "Major Pentatonic",
    intervals: [0, 2, 4, 7, 9],
    category: "Pentatonic",
    description: "Five-note scale omitting semitone tensions for effortless melodic phrasing.",
  },
  {
    id: "min-pentatonic",
    name: "Minor Pentatonic",
    intervals: [0, 3, 5, 7, 10],
    category: "Pentatonic",
    description: "Expressive five-note minor scale foundational across blues and modern piano.",
  },
  {
    id: "blues",
    name: "Blues Scale",
    intervals: [0, 3, 5, 6, 7, 10],
    category: "Blues & Jazz",
    description: "Minor pentatonic enriched with the chromatic flat-five blue note.",
  },
  {
    id: "whole-tone",
    name: "Whole Tone",
    intervals: [0, 2, 4, 6, 8, 10],
    category: "Symmetric",
    description: "Six-note symmetrical scale of pure whole steps associated with Impressionism.",
  },
];

const CHORD_PATTERNS: Array<{ name: string; symbol: string; pcs: number[] }> = [
  { name: "Major", symbol: "", pcs: [0, 4, 7] },
  { name: "Minor", symbol: "m", pcs: [0, 3, 7] },
  { name: "Diminished", symbol: "dim", pcs: [0, 3, 6] },
  { name: "Augmented", symbol: "aug", pcs: [0, 4, 8] },
  { name: "Sus2", symbol: "sus2", pcs: [0, 2, 7] },
  { name: "Sus4", symbol: "sus4", pcs: [0, 5, 7] },
  { name: "Major 7", symbol: "maj7", pcs: [0, 4, 7, 11] },
  { name: "Minor 7", symbol: "m7", pcs: [0, 3, 7, 10] },
  { name: "Dominant 7", symbol: "7", pcs: [0, 4, 7, 10] },
  { name: "Half-Dim 7", symbol: "m7b5", pcs: [0, 3, 6, 10] },
  { name: "Diminished 7", symbol: "dim7", pcs: [0, 3, 6, 9] },
  { name: "Minor Maj7", symbol: "m(maj7)", pcs: [0, 3, 7, 11] },
  { name: "Major 6", symbol: "6", pcs: [0, 4, 7, 9] },
  { name: "Minor 6", symbol: "m6", pcs: [0, 3, 7, 9] },
  { name: "Add 9", symbol: "add9", pcs: [0, 2, 4, 7] },
  { name: "Minor Add 9", symbol: "m(add9)", pcs: [0, 2, 3, 7] },
  { name: "Dominant 9", symbol: "9", pcs: [0, 2, 4, 7, 10] },
  { name: "Major 9", symbol: "maj9", pcs: [0, 2, 4, 7, 11] },
  { name: "Minor 9", symbol: "m9", pcs: [0, 2, 3, 7, 10] },
  { name: "Power 5th", symbol: "5", pcs: [0, 7] },
];

export interface DetectedChord {
  symbol: string;
  fullName: string;
  root: string;
  bass: string;
  isInversion: boolean;
}

export function detectChord(activeMidis: number[]): DetectedChord | null {
  if (activeMidis.length < 2) return null;

  const sorted = [...activeMidis].sort((a, b) => a - b);
  const bassPc = ((sorted[0] % 12) + 12) % 12;
  const uniquePcs = Array.from(new Set(sorted.map((m) => ((m % 12) + 12) % 12)));

  if (uniquePcs.length < 2) {
    const note = NOTE_NAMES[bassPc];
    return {
      symbol: `${note}8`,
      fullName: `${note} Octave`,
      root: note,
      bass: note,
      isInversion: false,
    };
  }

  // Test each unique pitch class as potential root, preferring bass note first
  const candidates = [bassPc, ...uniquePcs.filter((pc) => pc !== bassPc)];

  for (const rootPc of candidates) {
    const normalized = uniquePcs
      .map((pc) => (pc - rootPc + 12) % 12)
      .sort((a, b) => a - b);

    for (const pattern of CHORD_PATTERNS) {
      if (
        pattern.pcs.length === normalized.length &&
        pattern.pcs.every((val, idx) => val === normalized[idx])
      ) {
        const rootName = NOTE_NAMES[rootPc];
        const bassName = NOTE_NAMES[bassPc];
        const isInversion = rootPc !== bassPc;
        const symbol = isInversion
          ? `${rootName}${pattern.symbol}/${bassName}`
          : `${rootName}${pattern.symbol}`;
        const fullName = isInversion
          ? `${rootName} ${pattern.name} (over ${bassName})`
          : `${rootName} ${pattern.name}`;
        return {
          symbol,
          fullName,
          root: rootName,
          bass: bassName,
          isInversion,
        };
      }
    }
  }

  return null;
}

export function buildChordMidiNotes(rootPc: number, intervals: number[], octave = 4): number[] {
  const rootMidi = (octave + 1) * 12 + rootPc;
  return intervals.map((interval) => rootMidi + interval);
}

export function buildScaleMidiNotes(rootPc: number, intervals: number[], octave = 4): number[] {
  const rootMidi = (octave + 1) * 12 + rootPc;
  return [...intervals.map((interval) => rootMidi + interval), rootMidi + 12];
}
