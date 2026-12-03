import { useEffect, useMemo, useRef, useState } from "react";
import { Play, Sparkles } from "lucide-react";
import type { KeyLabelMode, KeyboardMode, PianoKeyInfo } from "../types/piano";
import { NOTE_NAMES, midiToNoteName } from "../lib/constants";
import {
  CHORD_QUALITIES,
  SCALE_DEFINITIONS,
  buildChordMidiNotes,
  buildScaleMidiNotes,
} from "../lib/musicTheory";
import { pianoEngine } from "../audio/pianoEngine";
import { PageHeading } from "../components/layout/PageHeading";
import { Button } from "../components/ui/Button";
import { PianoKeyboard } from "../components/piano/PianoKeyboard";

interface TheoryPageProps {
  keys: PianoKeyInfo[];
  labelMode: KeyLabelMode;
  qwertyOctave: number;
  keyboardMode: KeyboardMode;
  globalActiveNotes: Set<number>;
  sustainedNotes: Set<number>;
  onGlobalNoteOn: (midi: number) => void;
  onGlobalNoteOff: (midi: number) => void;
  sidebarCollapsed: boolean;
  onExpandSidebar: () => void;
}

type ExplorerTab = "chords" | "scales";

export function TheoryPage({
  keys,
  labelMode,
  qwertyOctave,
  keyboardMode,
  globalActiveNotes,
  sustainedNotes,
  onGlobalNoteOn,
  onGlobalNoteOff,
  sidebarCollapsed,
  onExpandSidebar,
}: TheoryPageProps) {
  const [tab, setTab] = useState<ExplorerTab>("chords");
  const [rootPc, setRootPc] = useState(0);
  const [selectedChordId, setSelectedChordId] = useState(CHORD_QUALITIES[0].id);
  const [selectedScaleId, setSelectedScaleId] = useState(SCALE_DEFINITIONS[0].id);
  const [auditionNotes, setAuditionNotes] = useState<Set<number>>(new Set());

  const timersRef = useRef<number[]>([]);

  const clearScheduled = () => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
    setAuditionNotes(new Set());
  };

  useEffect(() => {
    return () => {
      timersRef.current.forEach((id) => window.clearTimeout(id));
      pianoEngine.stopAll();
    };
  }, []);

  const selectedChord = useMemo(
    () => CHORD_QUALITIES.find((c) => c.id === selectedChordId) ?? CHORD_QUALITIES[0],
    [selectedChordId]
  );

  const selectedScale = useMemo(
    () => SCALE_DEFINITIONS.find((s) => s.id === selectedScaleId) ?? SCALE_DEFINITIONS[0],
    [selectedScaleId]
  );

  const targetNotes = useMemo(() => {
    const intervals =
      tab === "chords" ? selectedChord.intervals : selectedScale.intervals;
    const minMidi = keys[0]?.midi ?? 36;
    const maxMidi = keys[keys.length - 1]?.midi ?? 84;
    const baseOctave = keys[0]?.octave ?? 2;

    // Prefer octave 4 when all notes fit on the visible keyboard; otherwise fit inside visible range
    const preferred =
      tab === "chords"
        ? buildChordMidiNotes(rootPc, intervals, 4)
        : buildScaleMidiNotes(rootPc, intervals, 4);
    if (
      preferred.every((m) => m >= minMidi && m <= maxMidi)
    ) {
      return preferred;
    }

    const fallbackOctave = baseOctave + 1;
    const candidate =
      tab === "chords"
        ? buildChordMidiNotes(rootPc, intervals, fallbackOctave)
        : buildScaleMidiNotes(rootPc, intervals, fallbackOctave);
    if (candidate.every((m) => m >= minMidi && m <= maxMidi)) {
      return candidate;
    }

    return tab === "chords"
      ? buildChordMidiNotes(rootPc, intervals, baseOctave)
      : buildScaleMidiNotes(rootPc, intervals, baseOctave);
  }, [tab, rootPc, selectedChord, selectedScale, keys]);

  const highlightedSet = useMemo(() => new Set(targetNotes), [targetNotes]);

  const combinedActiveNotes = useMemo(() => {
    if (auditionNotes.size === 0) return globalActiveNotes;
    const merged = new Set(globalActiveNotes);
    auditionNotes.forEach((m) => merged.add(m));
    return merged;
  }, [globalActiveNotes, auditionNotes]);

  const playBlockChord = () => {
    clearScheduled();
    targetNotes.forEach((midi) => {
      pianoEngine.noteOn(midi, 0.85);
    });
    setAuditionNotes(new Set(targetNotes));

    const offId = window.setTimeout(() => {
      targetNotes.forEach((midi) => pianoEngine.noteOff(midi));
      setAuditionNotes(new Set());
    }, 950);
    timersRef.current.push(offId);
  };

  const playSequence = (notes: number[], stepMs: number) => {
    clearScheduled();
    notes.forEach((midi, idx) => {
      const start = idx * stepMs;
      const onId = window.setTimeout(() => {
        pianoEngine.noteOn(midi, 0.82);
        setAuditionNotes((prev) => {
          const next = new Set(prev);
          next.add(midi);
          return next;
        });
      }, start);

      const offId = window.setTimeout(() => {
        pianoEngine.noteOff(midi);
        setAuditionNotes((prev) => {
          const next = new Set(prev);
          next.delete(midi);
          return next;
        });
      }, start + stepMs * 1.1);

      timersRef.current.push(onId, offId);
    });
  };

  const rootName = NOTE_NAMES[rootPc];
  const displayTitle =
    tab === "chords"
      ? `${rootName}${selectedChord.symbol} — ${rootName} ${selectedChord.name}`
      : `${rootName} ${selectedScale.name}`;

  const displayDescription =
    tab === "chords" ? selectedChord.description : selectedScale.description;

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <PageHeading
        title="Chords & Scales"
        sidebarCollapsed={sidebarCollapsed}
        onExpandSidebar={onExpandSidebar}
        actions={
          <div className="flex items-center p-1 bg-subtle ring-1 ring-inset ring-line rounded-[var(--radius-md)]">
            <button
              type="button"
              onClick={() => setTab("chords")}
              className={`px-3.5 py-1.5 text-xs rounded-[var(--radius-md)] transition-colors cursor-pointer ${
                tab === "chords"
                  ? "bg-elevated text-ink-strong font-medium ring-1 ring-inset ring-line"
                  : "text-ink-muted hover:text-ink-strong"
              }`}
            >
              Chords
            </button>
            <button
              type="button"
              onClick={() => setTab("scales")}
              className={`px-3.5 py-1.5 text-xs rounded-[var(--radius-md)] transition-colors cursor-pointer ${
                tab === "scales"
                  ? "bg-elevated text-ink-strong font-medium ring-1 ring-inset ring-line"
                  : "text-ink-muted hover:text-ink-strong"
              }`}
            >
              Scales
            </button>
          </div>
        }
      />

      {/* Root Selector */}
      <section className="space-y-2.5">
        <div className="text-xs font-medium text-ink-muted">Root Note</div>
        <div className="grid grid-cols-6 sm:grid-cols-12 gap-1.5">
          {NOTE_NAMES.map((note, pc) => {
            const active = rootPc === pc;
            return (
              <button
                key={note}
                type="button"
                onClick={() => setRootPc(pc)}
                className={`h-9 text-xs font-mono rounded-[var(--radius-md)] transition-colors cursor-pointer ${
                  active
                    ? "bg-accent text-accent-fg font-semibold"
                    : "bg-surface text-ink-secondary ring-1 ring-inset ring-line hover:bg-hover hover:text-ink-strong"
                }`}
              >
                {note}
              </button>
            );
          })}
        </div>
      </section>

      {/* Interactive Reference Keyboard Card */}
      <section className="bg-surface border border-line rounded-[var(--radius-xl)] overflow-hidden">
        <div className="px-5 py-4 border-b border-line flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="min-w-0">
            <h2 className="font-display text-lg font-semibold tracking-tight text-ink-strong">
              {displayTitle}
            </h2>
            <p className="mt-1 text-xs text-ink-subtle">{displayDescription}</p>
            <div className="mt-2 text-xs font-mono tabular-nums text-ink-muted">
              {targetNotes.map((m) => midiToNoteName(m)).join(" · ")}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {tab === "chords" ? (
              <>
                <Button variant="primary" size="sm" onClick={playBlockChord}>
                  <Play className="w-3.5 h-3.5" strokeWidth={1.75} />
                  <span>Play Chord</span>
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => playSequence(targetNotes, 150)}
                >
                  <Sparkles className="w-3.5 h-3.5" strokeWidth={1.75} />
                  <span>Arpeggiate</span>
                </Button>
              </>
            ) : (
              <>
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => playSequence(targetNotes, 210)}
                >
                  <Play className="w-3.5 h-3.5" strokeWidth={1.75} />
                  <span>Ascending</span>
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => playSequence([...targetNotes].reverse(), 210)}
                >
                  <span>Descending</span>
                </Button>
              </>
            )}
          </div>
        </div>

        <PianoKeyboard
          keys={keys}
          activeNotes={combinedActiveNotes}
          sustainedNotes={sustainedNotes}
          highlightedNotes={highlightedSet}
          qwertyOctave={qwertyOctave}
          keyboardMode={keyboardMode}
          labelMode={labelMode === "off" ? "notes" : labelMode}
          onNoteOn={onGlobalNoteOn}
          onNoteOff={onGlobalNoteOff}
          heightClass="h-48 sm:h-56"
        />
      </section>

      {/* Selection Grid */}
      <section className="space-y-3">
        <div className="text-xs font-medium text-ink-muted">
          {tab === "chords" ? "Chord Qualities" : "Scale & Mode Library"}
        </div>

        {tab === "chords" ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {CHORD_QUALITIES.map((chord) => {
              const active = chord.id === selectedChord.id;
              return (
                <button
                  key={chord.id}
                  type="button"
                  onClick={() => setSelectedChordId(chord.id)}
                  className={`p-4 text-left rounded-[var(--radius-md)] transition-colors cursor-pointer ${
                    active
                      ? "bg-hover-strong ring-1 ring-inset ring-line-strong"
                      : "bg-surface ring-1 ring-inset ring-line hover:bg-hover"
                  }`}
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="font-display text-sm font-semibold text-ink-strong">
                      {rootName}
                      {chord.symbol}
                    </span>
                    <span className="text-2xs font-mono text-ink-subtle">
                      {chord.category}
                    </span>
                  </div>
                  <div className="mt-1 text-xs text-ink-muted">{chord.name}</div>
                </button>
              );
            })}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {SCALE_DEFINITIONS.map((scale) => {
              const active = scale.id === selectedScale.id;
              return (
                <button
                  key={scale.id}
                  type="button"
                  onClick={() => setSelectedScaleId(scale.id)}
                  className={`p-4 text-left rounded-[var(--radius-md)] transition-colors cursor-pointer ${
                    active
                      ? "bg-hover-strong ring-1 ring-inset ring-line-strong"
                      : "bg-surface ring-1 ring-inset ring-line hover:bg-hover"
                  }`}
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="font-display text-sm font-semibold text-ink-strong">
                      {rootName} {scale.name}
                    </span>
                    <span className="text-2xs font-mono text-ink-subtle">
                      {scale.category}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-ink-subtle leading-relaxed">
                    {scale.description}
                  </p>
                </button>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
