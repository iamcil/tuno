import { useEffect, useMemo, useRef, useState } from "react";
import type { SnapDivision, StudioNote } from "../../types/piano";
import { BLACK_PITCH_CLASSES, midiToNoteName } from "../../lib/constants";

export const PIANO_ROLL_MIN_MIDI = 36; // C2
export const PIANO_ROLL_MAX_MIDI = 96; // C7
const ROW_HEIGHT = 18;

const PITCH_ROWS: number[] = Array.from(
  { length: PIANO_ROLL_MAX_MIDI - PIANO_ROLL_MIN_MIDI + 1 },
  (_, idx) => PIANO_ROLL_MAX_MIDI - idx
);

interface PianoRollProps {
  notes: StudioNote[];
  liveNotes?: Array<{
    id: string;
    midi: number;
    startBeat: number;
    durationBeats: number;
  }>;
  playingMidis?: Set<number>;
  isPlaying?: boolean;
  followPlayhead?: boolean;
  totalBars: number;
  beatsPerBar: number;
  snap: SnapDivision;
  tool: "draw" | "erase";
  playheadBeat: number;
  loopEnabled: boolean;
  loopStartBar: number;
  loopEndBar: number;
  selectedNoteId: string | null;
  onSelectNote: (id: string | null) => void;
  onBeginInteraction?: () => void;
  onAddNote: (note: Omit<StudioNote, "id">) => string;
  onUpdateNote: (id: string, patch: Partial<StudioNote>) => void;
  onDeleteNote: (id: string) => void;
  onAuditionStart: (midi: number) => void;
  onAuditionStop: (midi: number) => void;
  onSeekBeat: (beat: number) => void;
  pxPerBeat?: number;
  velocity: number;
}

type DragState =
  | {
      kind: "create";
      noteId: string;
      anchorBeat: number;
      midi: number;
    }
  | {
      kind: "move";
      noteId: string;
      pointerOffsetBeats: number;
      lastMidi: number;
    }
  | {
      kind: "resize";
      noteId: string;
      startBeat: number;
    };

function snapValue(beat: number, snap: SnapDivision): number {
  if (snap <= 0) return Math.max(0, Math.round(beat * 16) / 16);
  return Math.max(0, Math.round(beat / snap) * snap);
}

function snapFloor(beat: number, snap: SnapDivision): number {
  if (snap <= 0) return Math.max(0, Math.round(beat * 16) / 16);
  return Math.max(0, Math.floor(beat / snap) * snap);
}

export function PianoRoll({
  notes,
  liveNotes = [],
  playingMidis,
  isPlaying = false,
  followPlayhead = true,
  totalBars,
  beatsPerBar,
  snap,
  tool,
  playheadBeat,
  loopEnabled,
  loopStartBar,
  loopEndBar,
  selectedNoteId,
  onSelectNote,
  onBeginInteraction,
  onAddNote,
  onUpdateNote,
  onDeleteNote,
  onAuditionStart,
  onAuditionStop,
  onSeekBeat,
  pxPerBeat = 56,
  velocity,
}: PianoRollProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const gridRef = useRef<HTMLDivElement>(null);
  const rulerRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<DragState | null>(null);
  const scrubbingRulerRef = useRef(false);
  const auditionMidiRef = useRef<number | null>(null);
  const [hoveredMidi, setHoveredMidi] = useState<number | null>(null);

  const totalBeats = totalBars * beatsPerBar;
  const gridWidth = totalBeats * pxPerBeat;
  const gridHeight = PITCH_ROWS.length * ROW_HEIGHT;

  // Center around C4 (MIDI 60) on initial mount
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const c4Index = PIANO_ROLL_MAX_MIDI - 60;
    const targetTop = Math.max(0, c4Index * ROW_HEIGHT - el.clientHeight / 2);
    el.scrollTop = targetTop;
  }, []);

  // Follow playhead horizontally during playback
  useEffect(() => {
    if (!isPlaying || !followPlayhead) return;
    const el = scrollRef.current;
    if (!el) return;
    const gutterWidth = 56;
    const usableWidth = Math.max(120, el.clientWidth - gutterWidth);
    const playheadX = playheadBeat * pxPerBeat;
    const visibleStart = el.scrollLeft;
    const visibleEnd = el.scrollLeft + usableWidth;

    if (playheadX > visibleEnd - 48) {
      el.scrollLeft = Math.max(0, playheadX - usableWidth * 0.2);
    } else if (playheadX < visibleStart) {
      el.scrollLeft = Math.max(0, playheadX - 32);
    }
  }, [isPlaying, followPlayhead, playheadBeat, pxPerBeat]);

  // Latest callbacks refs for global drag handlers
  const callbacksRef = useRef({
    onUpdateNote,
    onAuditionStart,
    onAuditionStop,
    onSeekBeat,
    snap,
    totalBeats,
    pxPerBeat,
  });
  callbacksRef.current = {
    onUpdateNote,
    onAuditionStart,
    onAuditionStop,
    onSeekBeat,
    snap,
    totalBeats,
    pxPerBeat,
  };

  useEffect(() => {
    const stopAudition = () => {
      if (auditionMidiRef.current !== null) {
        callbacksRef.current.onAuditionStop(auditionMidiRef.current);
        auditionMidiRef.current = null;
      }
    };

    const handlePointerMove = (e: PointerEvent) => {
      if (scrubbingRulerRef.current && rulerRef.current) {
        const rect = rulerRef.current.getBoundingClientRect();
        const x = Math.max(0, Math.min(rect.width, e.clientX - rect.left));
        const { snap: curSnap, totalBeats: curTotal, pxPerBeat: curPx } =
          callbacksRef.current;
        const beat = snapFloor(x / curPx, curSnap || 0.25);
        callbacksRef.current.onSeekBeat(Math.min(curTotal, beat));
        return;
      }

      const drag = dragRef.current;
      const grid = gridRef.current;
      if (!drag || !grid) return;

      const rect = grid.getBoundingClientRect();
      const x = Math.max(0, Math.min(rect.width, e.clientX - rect.left));
      const y = Math.max(0, Math.min(rect.height - 1, e.clientY - rect.top));
      const { snap: curSnap, totalBeats: curTotal, pxPerBeat: curPx } =
        callbacksRef.current;

      const rawBeat = x / curPx;
      const rowIdx = Math.max(
        0,
        Math.min(PITCH_ROWS.length - 1, Math.floor(y / ROW_HEIGHT))
      );
      const midi = PITCH_ROWS[rowIdx];

      if (drag.kind === "create") {
        const minLen = curSnap > 0 ? curSnap : 0.25;
        const endBeat = Math.min(
          curTotal,
          Math.max(drag.anchorBeat + minLen, snapValue(rawBeat, curSnap))
        );
        const dur = Math.max(minLen, endBeat - drag.anchorBeat);
        callbacksRef.current.onUpdateNote(drag.noteId, {
          durationBeats: dur,
        });
      } else if (drag.kind === "move") {
        const nextStart = Math.min(
          Math.max(0, snapValue(rawBeat - drag.pointerOffsetBeats, curSnap)),
          Math.max(0, curTotal - 0.125)
        );
        if (midi !== drag.lastMidi) {
          stopAudition();
          auditionMidiRef.current = midi;
          callbacksRef.current.onAuditionStart(midi);
          drag.lastMidi = midi;
        }
        callbacksRef.current.onUpdateNote(drag.noteId, {
          startBeat: nextStart,
          midi,
        });
      } else if (drag.kind === "resize") {
        const minLen = curSnap > 0 ? curSnap : 0.125;
        const snappedEnd = Math.min(
          curTotal,
          Math.max(drag.startBeat + minLen, snapValue(rawBeat, curSnap))
        );
        callbacksRef.current.onUpdateNote(drag.noteId, {
          durationBeats: Math.max(minLen, snappedEnd - drag.startBeat),
        });
      }
    };

    const handlePointerUp = () => {
      scrubbingRulerRef.current = false;
      if (dragRef.current) {
        dragRef.current = null;
      }
      stopAudition();
    };

    window.addEventListener("pointermove", handlePointerMove);
    window.addEventListener("pointerup", handlePointerUp);
    window.addEventListener("pointercancel", handlePointerUp);
    return () => {
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerup", handlePointerUp);
      window.removeEventListener("pointercancel", handlePointerUp);
      stopAudition();
    };
  }, []);

  const subdivisionsPerBeat = useMemo(() => {
    if (snap === 0.25) return 4;
    if (snap === 0.5) return 2;
    return 1;
  }, [snap]);

  const handleGridPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 || !gridRef.current) return;
    if (tool === "erase") {
      onSelectNote(null);
      return;
    }

    onBeginInteraction?.();

    const rect = gridRef.current.getBoundingClientRect();
    const x = Math.max(0, Math.min(rect.width, e.clientX - rect.left));
    const y = Math.max(0, Math.min(rect.height - 1, e.clientY - rect.top));

    const rawBeat = x / pxPerBeat;
    const startBeat = Math.min(totalBeats - 0.25, snapFloor(rawBeat, snap));
    const rowIdx = Math.max(
      0,
      Math.min(PITCH_ROWS.length - 1, Math.floor(y / ROW_HEIGHT))
    );
    const midi = PITCH_ROWS[rowIdx];
    const defaultDuration = snap > 0 ? Math.max(0.5, snap) : 0.5;

    const newId = onAddNote({
      midi,
      startBeat,
      durationBeats: Math.min(defaultDuration, totalBeats - startBeat),
      velocity,
    });
    onSelectNote(newId);

    auditionMidiRef.current = midi;
    onAuditionStart(midi);

    dragRef.current = {
      kind: "create",
      noteId: newId,
      anchorBeat: startBeat,
      midi,
    };
  };

  const handleNotePointerDown = (
    e: React.PointerEvent,
    note: StudioNote,
    isResizeHandle: boolean
  ) => {
    e.stopPropagation();
    if (e.button === 2) {
      e.preventDefault();
      onBeginInteraction?.();
      onDeleteNote(note.id);
      return;
    }
    if (e.button !== 0) return;

    if (tool === "erase") {
      onBeginInteraction?.();
      onDeleteNote(note.id);
      return;
    }

    onBeginInteraction?.();
    onSelectNote(note.id);
    auditionMidiRef.current = note.midi;
    onAuditionStart(note.midi);

    if (isResizeHandle) {
      dragRef.current = {
        kind: "resize",
        noteId: note.id,
        startBeat: note.startBeat,
      };
      return;
    }

    const rect = gridRef.current?.getBoundingClientRect();
    const x = rect ? e.clientX - rect.left : note.startBeat * pxPerBeat;
    const pointerBeat = x / pxPerBeat;

    dragRef.current = {
      kind: "move",
      noteId: note.id,
      pointerOffsetBeats: Math.max(0, pointerBeat - note.startBeat),
      lastMidi: note.midi,
    };
  };

  const handleRulerPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    scrubbingRulerRef.current = true;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = Math.max(0, Math.min(rect.width, e.clientX - rect.left));
    const beat = snapFloor(x / pxPerBeat, snap || 0.25);
    onSeekBeat(Math.min(totalBeats, beat));
  };

  const playheadLeft = Math.max(0, Math.min(gridWidth, playheadBeat * pxPerBeat));
  const loopStartPx = loopStartBar * beatsPerBar * pxPerBeat;
  const loopWidthPx = (loopEndBar - loopStartBar) * beatsPerBar * pxPerBeat;

  return (
    <div
      ref={scrollRef}
      className="flex-1 min-h-0 overflow-auto relative bg-canvas select-none"
    >
      <div
        className="relative flex flex-col"
        style={{ width: `${gridWidth + 56}px` }}
      >
        {/* Sticky Ruler Row */}
        <div className="sticky top-0 z-30 flex h-6 bg-subtle border-b border-line">
          <div className="sticky left-0 z-40 w-14 shrink-0 bg-subtle border-r border-line flex items-center justify-center text-[10px] font-mono tabular-nums text-ink-subtle">
            {hoveredMidi !== null ? midiToNoteName(hoveredMidi) : "Pitch"}
          </div>

          <div
            ref={rulerRef}
            onPointerDown={handleRulerPointerDown}
            className="relative h-full cursor-pointer"
            style={{ width: `${gridWidth}px` }}
            title="Click or drag to move playhead"
          >
            {loopEnabled && (
              <div
                style={{ left: `${loopStartPx}px`, width: `${loopWidthPx}px` }}
                className="absolute inset-y-0 bg-accent/12 border-b-2 border-ink-strong pointer-events-none"
              />
            )}

            {Array.from({ length: totalBars }).map((_, barIdx) => (
              <div
                key={barIdx}
                style={{
                  left: `${barIdx * beatsPerBar * pxPerBeat}px`,
                  width: `${beatsPerBar * pxPerBeat}px`,
                }}
                className="absolute inset-y-0 border-l border-line-strong px-1.5 flex items-center text-[10px] font-mono tabular-nums text-ink-muted pointer-events-none"
              >
                {barIdx + 1}
              </div>
            ))}

            <div
              style={{ transform: `translateX(${playheadLeft}px)` }}
              className="absolute top-0 bottom-0 left-0 w-0.5 bg-ink-strong pointer-events-none"
            />
          </div>
        </div>

        {/* Pitch Gutter + Interactive Note Grid */}
        <div className="flex relative" style={{ height: `${gridHeight}px` }}>
          {/* Sticky Piano Key Gutter */}
          <div className="sticky left-0 z-20 w-14 shrink-0 border-r border-line bg-surface">
            {PITCH_ROWS.map((midi) => {
              const pc = midi % 12;
              const isBlack = BLACK_PITCH_CLASSES.has(pc);
              const isC = pc === 0;
              const isHovered = hoveredMidi === midi;
              const isSounding = playingMidis?.has(midi) ?? false;
              return (
                <button
                  key={midi}
                  type="button"
                  onPointerDown={() => {
                    auditionMidiRef.current = midi;
                    onAuditionStart(midi);
                  }}
                  onPointerUp={() => {
                    onAuditionStop(midi);
                    auditionMidiRef.current = null;
                  }}
                  onPointerLeave={() => {
                    if (auditionMidiRef.current === midi) {
                      onAuditionStop(midi);
                      auditionMidiRef.current = null;
                    }
                  }}
                  style={{ height: `${ROW_HEIGHT}px` }}
                  className={`w-full px-1.5 flex items-center justify-between text-[10px] font-mono tabular-nums border-b cursor-pointer transition-colors ${
                    isC ? "border-line" : "border-line-subtle"
                  } ${
                    isSounding
                      ? isBlack
                        ? "bg-[#525252] text-white font-semibold"
                        : "bg-accent text-accent-fg font-semibold"
                      : isBlack
                      ? "bg-[#171717] text-[#a3a3a3] hover:bg-[#262626]"
                      : isHovered
                      ? "bg-hover-strong text-ink-strong"
                      : "bg-surface text-ink-subtle hover:bg-hover"
                  }`}
                >
                  <span
                    className={
                      isSounding
                        ? "font-semibold"
                        : isC
                        ? "font-semibold text-ink-strong"
                        : ""
                    }
                  >
                    {isC || isHovered || isSounding ? midiToNoteName(midi) : ""}
                  </span>
                  {isBlack && (
                    <span className="text-[9px] opacity-60">
                      {midiToNoteName(midi).replace(/\d+$/, "")}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Note Grid Canvas */}
          <div
            ref={gridRef}
            onPointerDown={handleGridPointerDown}
            onPointerMove={(e) => {
              if (!gridRef.current) return;
              const rect = gridRef.current.getBoundingClientRect();
              const y = Math.max(0, Math.min(rect.height - 1, e.clientY - rect.top));
              const rowIdx = Math.max(
                0,
                Math.min(PITCH_ROWS.length - 1, Math.floor(y / ROW_HEIGHT))
              );
              setHoveredMidi(PITCH_ROWS[rowIdx]);
            }}
            onPointerLeave={() => setHoveredMidi(null)}
            onContextMenu={(e) => e.preventDefault()}
            className={`relative ${
              tool === "erase" ? "cursor-not-allowed" : "cursor-crosshair"
            }`}
            style={{ width: `${gridWidth}px`, height: `${gridHeight}px` }}
          >
            {/* Horizontal Pitch Rows */}
            {PITCH_ROWS.map((midi, rowIdx) => {
              const pc = midi % 12;
              const isBlack = BLACK_PITCH_CLASSES.has(pc);
              const isC = pc === 0;
              const isSounding = playingMidis?.has(midi) ?? false;
              return (
                <div
                  key={midi}
                  style={{
                    top: `${rowIdx * ROW_HEIGHT}px`,
                    height: `${ROW_HEIGHT}px`,
                  }}
                  className={`absolute left-0 right-0 border-b pointer-events-none ${
                    isC ? "border-line" : "border-line-subtle"
                  } ${
                    isSounding
                      ? "bg-accent/[0.06]"
                      : isBlack
                      ? "bg-subtle-soft"
                      : "bg-canvas"
                  }`}
                />
              );
            })}

            {/* Vertical Bar & Beat Grid Lines */}
            {Array.from({ length: totalBeats }).map((_, beatIdx) => {
              const isBar = beatIdx % beatsPerBar === 0;
              return (
                <div
                  key={beatIdx}
                  style={{
                    left: `${beatIdx * pxPerBeat}px`,
                    width: `${pxPerBeat}px`,
                  }}
                  className={`absolute top-0 bottom-0 border-l pointer-events-none ${
                    isBar ? "border-line-strong" : "border-line"
                  }`}
                >
                  {subdivisionsPerBeat > 1 &&
                    Array.from({ length: subdivisionsPerBeat - 1 }).map(
                      (_, subIdx) => (
                        <div
                          key={subIdx}
                          style={{
                            left: `${
                              ((subIdx + 1) / subdivisionsPerBeat) * pxPerBeat
                            }px`,
                          }}
                          className="absolute top-0 bottom-0 border-l border-line-subtle opacity-50"
                        />
                      )
                    )}
                </div>
              );
            })}

            {/* Dim outside Loop Range when Loop is Active */}
            {loopEnabled && (
              <>
                {loopStartPx > 0 && (
                  <div
                    style={{ left: 0, width: `${loopStartPx}px` }}
                    className="absolute top-0 bottom-0 bg-ink-strong/[0.04] pointer-events-none"
                  />
                )}
                {loopStartPx + loopWidthPx < gridWidth && (
                  <div
                    style={{
                      left: `${loopStartPx + loopWidthPx}px`,
                      right: 0,
                    }}
                    className="absolute top-0 bottom-0 bg-ink-strong/[0.04] pointer-events-none"
                  />
                )}
              </>
            )}

            {/* Committed Notes */}
            {notes.map((note) => {
              if (
                note.midi < PIANO_ROLL_MIN_MIDI ||
                note.midi > PIANO_ROLL_MAX_MIDI
              ) {
                return null;
              }
              const rowIdx = PIANO_ROLL_MAX_MIDI - note.midi;
              const left = note.startBeat * pxPerBeat;
              const width = Math.max(8, note.durationBeats * pxPerBeat);
              const isSelected = selectedNoteId === note.id;
              const isNotePlaying =
                isPlaying &&
                playheadBeat >= note.startBeat &&
                playheadBeat < note.startBeat + note.durationBeats;
              const velNorm = Math.max(0.15, Math.min(1, note.velocity));

              return (
                <div
                  key={note.id}
                  onPointerDown={(e) => handleNotePointerDown(e, note, false)}
                  onDoubleClick={(e) => {
                    e.stopPropagation();
                    onBeginInteraction?.();
                    onDeleteNote(note.id);
                  }}
                  style={{
                    top: `${rowIdx * ROW_HEIGHT + 1}px`,
                    left: `${left}px`,
                    width: `${width}px`,
                    height: `${ROW_HEIGHT - 2}px`,
                    opacity: isNotePlaying || isSelected ? 1 : 0.65 + velNorm * 0.35,
                  }}
                  className={`absolute z-10 rounded-[var(--radius-xs)] bg-accent text-accent-fg border flex items-center justify-between px-1 overflow-hidden transition-shadow ${
                    tool === "erase"
                      ? "cursor-pointer hover:opacity-75"
                      : "cursor-grab active:cursor-grabbing"
                  } ${
                    isSelected
                      ? "border-line-focus ring-2 ring-line-focus ring-offset-1 ring-offset-canvas"
                      : isNotePlaying
                      ? "border-accent-fg ring-1 ring-ink-strong"
                      : "border-accent-hover"
                  }`}
                >
                  {/* Velocity level indicator along bottom edge */}
                  <span
                    aria-hidden="true"
                    style={{ width: `${Math.round(velNorm * 100)}%` }}
                    className="absolute left-0 bottom-0 h-[2px] bg-accent-fg/65 pointer-events-none"
                  />

                  {width >= 26 && (
                    <span className="text-[9px] font-mono leading-none truncate pointer-events-none">
                      {midiToNoteName(note.midi)}
                    </span>
                  )}

                  {tool === "draw" && (
                    <div
                      onPointerDown={(e) => handleNotePointerDown(e, note, true)}
                      title="Drag to resize length"
                      className="w-1.5 h-full shrink-0 cursor-ew-resize ml-auto opacity-60 hover:opacity-100"
                    />
                  )}
                </div>
              );
            })}

            {/* Live Recording Notes Preview */}
            {liveNotes.map((ln) => {
              if (
                ln.midi < PIANO_ROLL_MIN_MIDI ||
                ln.midi > PIANO_ROLL_MAX_MIDI
              ) {
                return null;
              }
              const rowIdx = PIANO_ROLL_MAX_MIDI - ln.midi;
              const left = ln.startBeat * pxPerBeat;
              const width = Math.max(6, ln.durationBeats * pxPerBeat);

              return (
                <div
                  key={ln.id}
                  style={{
                    top: `${rowIdx * ROW_HEIGHT + 1}px`,
                    left: `${left}px`,
                    width: `${width}px`,
                    height: `${ROW_HEIGHT - 2}px`,
                  }}
                  className="absolute z-10 rounded-[var(--radius-xs)] bg-danger-icon/85 text-white border border-danger-border flex items-center px-1 overflow-hidden pointer-events-none"
                >
                  {width >= 26 && (
                    <span className="text-[9px] font-mono leading-none truncate">
                      {midiToNoteName(ln.midi)}
                    </span>
                  )}
                </div>
              );
            })}

            {/* Playhead Needle */}
            <div
              style={{ transform: `translateX(${playheadLeft}px)` }}
              className="absolute top-0 bottom-0 left-0 w-0.5 bg-ink-strong z-20 pointer-events-none"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
