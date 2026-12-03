import { useEffect, useMemo, useRef } from "react";
import type { KeyLabelMode, PianoKeyInfo } from "../../types/piano";
import { OFFSET_TO_KEY_LABEL } from "../../lib/constants";

interface PianoKeyboardProps {
  keys: PianoKeyInfo[];
  activeNotes: Set<number>;
  sustainedNotes?: Set<number>;
  highlightedNotes?: Set<number>;
  targetNotes?: Set<number>;
  qwertyOctave: number;
  labelMode: KeyLabelMode;
  onNoteOn: (midi: number) => void;
  onNoteOff: (midi: number) => void;
  heightClass?: string;
}

const BLACK_CENTERS: Record<number, number> = {
  1: 0.93, // C#
  3: 2.07, // D#
  6: 3.92, // F#
  8: 5.0, // G#
  10: 6.08, // A#
};

export function PianoKeyboard({
  keys,
  activeNotes,
  sustainedNotes,
  highlightedNotes,
  targetNotes,
  qwertyOctave,
  labelMode,
  onNoteOn,
  onNoteOff,
  heightClass = "h-56 sm:h-64",
}: PianoKeyboardProps) {
  const pointerNotesRef = useRef<Map<number, number>>(new Map());
  const onNoteOffRef = useRef(onNoteOff);
  onNoteOffRef.current = onNoteOff;

  useEffect(() => {
    const releasePointer = (e: PointerEvent) => {
      const heldMidi = pointerNotesRef.current.get(e.pointerId);
      if (heldMidi !== undefined) {
        pointerNotesRef.current.delete(e.pointerId);
        onNoteOffRef.current(heldMidi);
      }
    };

    window.addEventListener("pointerup", releasePointer);
    window.addEventListener("pointercancel", releasePointer);
    return () => {
      window.removeEventListener("pointerup", releasePointer);
      window.removeEventListener("pointercancel", releasePointer);
    };
  }, []);

  const whiteKeys = useMemo(() => keys.filter((k) => !k.isBlack), [keys]);
  const blackKeys = useMemo(() => keys.filter((k) => k.isBlack), [keys]);

  const whiteIndexByMidi = useMemo(() => {
    const map = new Map<number, number>();
    whiteKeys.forEach((k, idx) => map.set(k.midi, idx));
    return map;
  }, [whiteKeys]);

  const qwertyBaseMidi = (qwertyOctave + 1) * 12;

  const getKeyBindingLabel = (midi: number): string | undefined => {
    const offset = midi - qwertyBaseMidi;
    const direct = OFFSET_TO_KEY_LABEL[offset];
    if (direct) return direct;
    // Shift + upper octave keys cover offsets 37..48 on the 4-octave keyboard
    if (offset >= 37 && offset <= 48) {
      const shiftedBase = OFFSET_TO_KEY_LABEL[offset - 12];
      if (shiftedBase) return `⇧${shiftedBase}`;
    }
    return undefined;
  };

  const handlePointerDown = (midi: number, e: React.PointerEvent) => {
    e.preventDefault();
    const prev = pointerNotesRef.current.get(e.pointerId);
    if (prev !== undefined && prev !== midi) {
      onNoteOff(prev);
    }
    pointerNotesRef.current.set(e.pointerId, midi);
    onNoteOn(midi);
  };

  const handlePointerEnter = (midi: number, e: React.PointerEvent) => {
    if (e.buttons !== 1) return;
    const prev = pointerNotesRef.current.get(e.pointerId);
    if (prev === midi) return;
    if (prev !== undefined) {
      onNoteOff(prev);
    }
    pointerNotesRef.current.set(e.pointerId, midi);
    onNoteOn(midi);
  };

  const totalWhite = whiteKeys.length;
  const showNotes = labelMode === "both" || labelMode === "notes";
  const showKeys = labelMode === "both" || labelMode === "keys";

  return (
    <div
      className={`relative w-full ${heightClass} select-none touch-none bg-surface overflow-hidden`}
      role="group"
      aria-label="Interactive piano keyboard"
    >
      {/* White Keys Row */}
      <div className="flex w-full h-full">
        {whiteKeys.map((key) => {
          const isActive = activeNotes.has(key.midi);
          const isSustained = sustainedNotes?.has(key.midi) ?? false;
          const isHighlighted = highlightedNotes?.has(key.midi) ?? false;
          const isTarget = targetNotes?.has(key.midi) ?? false;
          const keyLabel = getKeyBindingLabel(key.midi);
          const isMiddleC = key.midi === 60;

          return (
            <button
              key={key.midi}
              type="button"
              onPointerDown={(e) => handlePointerDown(key.midi, e)}
              onPointerEnter={(e) => handlePointerEnter(key.midi, e)}
              aria-label={`Piano key ${key.noteName}`}
              aria-pressed={isActive}
              style={{
                transform: isActive ? "translateY(2px)" : "translateY(0px)",
              }}
              className={`relative flex-1 min-w-0 h-full flex flex-col items-center justify-end pb-2.5 border-r border-[#d4d4d4] dark:border-[#404040] last:border-r-0 transition-[transform,background-color] duration-75 cursor-pointer focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-line-focus ${
                isActive
                  ? "bg-[var(--piano-white-active)] text-[var(--piano-white-active-fg)]"
                  : isTarget
                  ? "bg-[#d4d4d4] text-[#171717]"
                  : isHighlighted
                  ? "bg-[#e5e5e5] text-[#171717]"
                  : "bg-[var(--piano-white-bg)] text-[#737373] hover:bg-[var(--piano-white-hover)]"
              }`}
            >
              {(isTarget || isHighlighted || isSustained) && (
                <span
                  aria-hidden="true"
                  className={`mb-1.5 w-1.5 h-1.5 rounded-full transition-transform ${
                    isActive
                      ? "bg-[var(--piano-white-active-fg)]"
                      : isTarget
                      ? "bg-[#171717] scale-110"
                      : isHighlighted
                      ? "bg-[#525252]"
                      : "border border-[#525252]"
                  }`}
                />
              )}

              <div className="w-full flex flex-col items-center justify-end gap-1 pointer-events-none px-0.5">
                {showKeys && (
                  <div className="h-[20px] flex items-center justify-center">
                    {keyLabel && (
                      <kbd
                        className={`min-w-[20px] h-[18px] px-1 inline-flex items-center justify-center text-[9px] font-mono leading-none rounded-[var(--radius-xs)] border ${
                          isActive
                            ? "border-white/30 bg-white/15 text-white"
                            : "border-[#d4d4d4] bg-[#fafafa] text-[#525252]"
                        }`}
                      >
                        {keyLabel}
                      </kbd>
                    )}
                  </div>
                )}

                {showNotes && (
                  <span
                    className={`h-[14px] flex items-center justify-center text-[10px] font-mono tabular-nums leading-none tracking-tighter ${
                      isMiddleC ? "font-semibold" : "font-normal"
                    } ${
                      isActive
                        ? "text-[var(--piano-white-active-fg)]"
                        : isMiddleC || isTarget || isHighlighted
                        ? "text-[#171717]"
                        : "text-[#737373]"
                    }`}
                  >
                    {key.noteName}
                  </span>
                )}
              </div>
            </button>
          );
        })}
      </div>

      {/* Black Keys Layer */}
      {blackKeys.map((key) => {
        const octaveStartMidi = key.midi - key.pitchClass;
        const cWhiteIndex = whiteIndexByMidi.get(octaveStartMidi);
        if (cWhiteIndex === undefined) return null;

        const centerWhite = cWhiteIndex + (BLACK_CENTERS[key.pitchClass] ?? 0.5);
        const leftPct = (centerWhite / totalWhite) * 100;
        const widthPct = (0.58 / totalWhite) * 100;

        const isActive = activeNotes.has(key.midi);
        const isSustained = sustainedNotes?.has(key.midi) ?? false;
        const isHighlighted = highlightedNotes?.has(key.midi) ?? false;
        const isTarget = targetNotes?.has(key.midi) ?? false;
        const keyLabel = getKeyBindingLabel(key.midi);

        return (
          <button
            key={key.midi}
            type="button"
            style={{
              left: `${leftPct}%`,
              width: `${widthPct}%`,
              transform: isActive
                ? "translate(-50%, 2px)"
                : "translate(-50%, 0px)",
            }}
            onPointerDown={(e) => handlePointerDown(key.midi, e)}
            onPointerEnter={(e) => handlePointerEnter(key.midi, e)}
            aria-label={`Piano key ${key.noteName}`}
            aria-pressed={isActive}
            className={`absolute top-0 h-[61%] z-10 flex flex-col items-center justify-end pb-2 rounded-b-[var(--radius-md)] border transition-[transform,background-color] duration-75 cursor-pointer overflow-hidden focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-line-focus ${
              isActive
                ? "bg-[var(--piano-black-active)] text-[var(--piano-black-active-fg)] border-line-focus"
                : isTarget
                ? "bg-[#525252] text-white border-[#171717] dark:border-white"
                : isHighlighted
                ? "bg-[#3f3f3f] text-white border-[#525252]"
                : "bg-[var(--piano-black-bg)] text-[var(--piano-black-fg)] border-[#262626] hover:bg-[var(--piano-black-hover)]"
            }`}
          >
            {(isTarget || isHighlighted || isSustained) && (
              <span
                aria-hidden="true"
                className={`mb-1 w-1.5 h-1.5 rounded-full ${
                  isActive
                    ? "bg-[var(--piano-black-active-fg)]"
                    : isTarget
                    ? "bg-white dark:bg-[#0a0a0a]"
                    : "bg-white/75"
                }`}
              />
            )}

            <div className="w-full flex flex-col items-center justify-end gap-0.5 pointer-events-none">
              {showKeys && (
                <div className="h-[18px] flex items-center justify-center">
                  {keyLabel && (
                    <kbd
                      className={`min-w-[16px] h-[16px] px-0.5 inline-flex items-center justify-center text-[8px] font-mono leading-none rounded-[var(--radius-xs)] border ${
                        isActive
                          ? "border-current/30 opacity-95"
                          : "border-white/15 bg-white/5 text-[#d4d4d4]"
                      }`}
                    >
                      {keyLabel}
                    </kbd>
                  )}
                </div>
              )}
              {showNotes && (
                <span className="h-[12px] flex items-center justify-center text-[8px] font-mono tabular-nums leading-none tracking-tighter opacity-85">
                  {key.noteName}
                </span>
              )}
            </div>
          </button>
        );
      })}
    </div>
  );
}
