import type { KeyboardMode } from "../types/piano";
import { KEYBIND_ITEMS } from "../lib/constants";
import { PageHeading } from "../components/layout/PageHeading";

const THIRD_OCTAVE_KEYS = [
  { key: "I", note: "C+2", black: false },
  { key: "9", note: "C#+2", black: true },
  { key: "O", note: "D+2", black: false },
  { key: "0", note: "D#+2", black: true },
  { key: "P", note: "E+2", black: false },
  { key: "[", note: "F+2", black: false },
  { key: "-", note: "F#+2", black: true },
  { key: "]", note: "G+2", black: false },
  { key: "=", note: "G#+2", black: true },
  { key: "\\", note: "A+2", black: false },
  { key: ";", note: "A#+2", black: true },
  { key: "'", note: "B+2", black: false },
  { key: "/", note: "C+3", black: false },
];

const SECOND_OCTAVE_KEYS = [
  { key: "Q", note: "C+1", black: false },
  { key: "2", note: "C#+1", black: true },
  { key: "W", note: "D+1", black: false },
  { key: "3", note: "D#+1", black: true },
  { key: "E", note: "E+1", black: false },
  { key: "R", note: "F+1", black: false },
  { key: "5", note: "F#+1", black: true },
  { key: "T", note: "G+1", black: false },
  { key: "6", note: "G#+1", black: true },
  { key: "Y", note: "A+1", black: false },
  { key: "7", note: "A#+1", black: true },
  { key: "U", note: "B+1", black: false },
];

const FIRST_OCTAVE_KEYS = [
  { key: "Z", note: "C", black: false },
  { key: "S", note: "C#", black: true },
  { key: "X", note: "D", black: false },
  { key: "D", note: "D#", black: true },
  { key: "C", note: "E", black: false },
  { key: "V", note: "F", black: false },
  { key: "G", note: "F#", black: true },
  { key: "B", note: "G", black: false },
  { key: "H", note: "G#", black: true },
  { key: "N", note: "A", black: false },
  { key: "J", note: "A#", black: true },
  { key: "M", note: "B", black: false },
];

interface VpKeyItem {
  white: string;
  sharp?: string;
  note: string;
}

const VP_OCTAVE_GROUPS: Array<{ title: string; keys: VpKeyItem[] }> = [
  {
    title: "Octave 1 — Very Low Bass (1 – 7)",
    keys: [
      { white: "1", sharp: "!", note: "C" },
      { white: "2", sharp: "@", note: "D" },
      { white: "3", note: "E" },
      { white: "4", sharp: "$", note: "F" },
      { white: "5", sharp: "%", note: "G" },
      { white: "6", sharp: "^", note: "A" },
      { white: "7", note: "B" },
    ],
  },
  {
    title: "Octave 2 — Low (8 – r)",
    keys: [
      { white: "8", sharp: "*", note: "C+1" },
      { white: "9", sharp: "(", note: "D+1" },
      { white: "0", note: "E+1" },
      { white: "q", sharp: "Q", note: "F+1" },
      { white: "w", sharp: "W", note: "G+1" },
      { white: "e", sharp: "E", note: "A+1" },
      { white: "r", note: "B+1" },
    ],
  },
  {
    title: "Octave 3 — Middle (t – a)",
    keys: [
      { white: "t", sharp: "T", note: "C+2" },
      { white: "y", sharp: "Y", note: "D+2" },
      { white: "u", note: "E+2" },
      { white: "i", sharp: "I", note: "F+2" },
      { white: "o", sharp: "O", note: "G+2" },
      { white: "p", sharp: "P", note: "A+2" },
      { white: "a", note: "B+2" },
    ],
  },
  {
    title: "Octave 4 — High (s – k)",
    keys: [
      { white: "s", sharp: "S", note: "C+3" },
      { white: "d", sharp: "D", note: "D+3" },
      { white: "f", note: "E+3" },
      { white: "g", sharp: "G", note: "F+3" },
      { white: "h", sharp: "H", note: "G+3" },
      { white: "j", sharp: "J", note: "A+3" },
      { white: "k", note: "B+3" },
    ],
  },
  {
    title: "Octave 5 & Top C — Very High (l – m)",
    keys: [
      { white: "l", sharp: "L", note: "C+4" },
      { white: "z", sharp: "Z", note: "D+4" },
      { white: "x", note: "E+4" },
      { white: "c", sharp: "C", note: "F+4" },
      { white: "v", sharp: "V", note: "G+4" },
      { white: "b", sharp: "B", note: "A+4" },
      { white: "n", note: "B+4" },
      { white: "m", note: "C+5" },
    ],
  },
];

const VP_PLAYBACK_ITEMS = [
  {
    keys: ["1", "–", "m"],
    description: "Play 36 continuous white keys across 5 octaves (61-key range)",
  },
  {
    keys: ["Shift", "+", "Key"],
    description: "Play black key sharp (#) above a white key (e.g. ! @ $ Q W T Y)",
  },
  {
    keys: ["Space"],
    description: "Hold sustain (damper) pedal to keep notes ringing after release",
  },
  {
    keys: ["ArrowLeft", "/", "ArrowRight"],
    description: "Shift base octave down or up",
  },
  {
    keys: ["Alt", "+", "R"],
    description: "Toggle live performance recording",
  },
  {
    keys: ["Esc"],
    description: "Silence all sounding notes and close active modals",
  },
];

interface KeybindsPageProps {
  keyboardMode: KeyboardMode;
  onChangeKeyboardMode: (mode: KeyboardMode) => void;
  sidebarCollapsed: boolean;
  onExpandSidebar: () => void;
}

export function KeybindsPage({
  keyboardMode,
  onChangeKeyboardMode,
  sidebarCollapsed,
  onExpandSidebar,
}: KeybindsPageProps) {
  const categories = ["Playback", "Navigation", "Interface"] as const;

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <PageHeading
        title="Shortcuts"
        sidebarCollapsed={sidebarCollapsed}
        onExpandSidebar={onExpandSidebar}
      />

      {/* QWERTY Piano Map */}
      <section className="bg-surface border border-line rounded-[var(--radius-xl)] p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div className="min-w-0">
            <h2 className="font-display text-base font-semibold text-ink-strong">
              QWERTY Piano Mapping
            </h2>
            <p className="mt-1 text-xs text-ink-subtle leading-relaxed">
              {keyboardMode === "virtualpiano"
                ? "Five octaves (61 keys, 1–m) mapped left-to-right like VirtualPiano.net text sheets. Hold Shift with a white key to play its sharp (#)."
                : "Three chromatic octaves plus top C map physically across rows (Z–M, Q–U, I–/). Hold Shift to jump +1 octave into the 4th octave."}
            </p>
          </div>

          <div className="flex items-center p-1 bg-subtle border border-line rounded-[var(--radius-lg)] self-start shrink-0">
            {(
              [
                { value: "daw", label: "DAW / Synth" },
                { value: "virtualpiano", label: "VirtualPiano" },
              ] as Array<{ value: KeyboardMode; label: string }>
            ).map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => onChangeKeyboardMode(opt.value)}
                className={`px-3 py-1.5 text-xs rounded-[var(--radius-md)] transition-colors cursor-pointer whitespace-nowrap ${
                  keyboardMode === opt.value
                    ? "bg-elevated text-ink-strong font-medium border border-line"
                    : "text-ink-muted hover:text-ink-strong border border-transparent"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {keyboardMode === "daw" ? (
          <div className="space-y-4">
            <div>
              <div className="text-2xs font-mono text-ink-subtle mb-2">
                Third Octave & C+3 (I – /)
              </div>
              <div className="flex flex-wrap gap-1.5">
                {THIRD_OCTAVE_KEYS.map((item) => (
                  <div
                    key={item.key}
                    className={`min-w-[2.4rem] px-2 py-1.5 rounded-[var(--radius-md)] border flex flex-col items-center gap-0.5 ${
                      item.black
                        ? "bg-accent text-accent-fg border-transparent"
                        : "bg-subtle text-ink-strong border-line"
                    }`}
                  >
                    <span className="text-2xs font-mono font-semibold">{item.key}</span>
                    <span className="text-[9px] font-mono opacity-75">{item.note}</span>
                  </div>
                ))}
              </div>
            </div>

            <div>
              <div className="text-2xs font-mono text-ink-subtle mb-2">
                Second Octave (Q – U)
              </div>
              <div className="flex flex-wrap gap-1.5">
                {SECOND_OCTAVE_KEYS.map((item) => (
                  <div
                    key={item.key}
                    className={`min-w-[2.4rem] px-2 py-1.5 rounded-[var(--radius-md)] border flex flex-col items-center gap-0.5 ${
                      item.black
                        ? "bg-accent text-accent-fg border-transparent"
                        : "bg-subtle text-ink-strong border-line"
                    }`}
                  >
                    <span className="text-2xs font-mono font-semibold">{item.key}</span>
                    <span className="text-[9px] font-mono opacity-75">{item.note}</span>
                  </div>
                ))}
              </div>
            </div>

            <div>
              <div className="text-2xs font-mono text-ink-subtle mb-2">
                First Octave (Z – M)
              </div>
              <div className="flex flex-wrap gap-1.5">
                {FIRST_OCTAVE_KEYS.map((item) => (
                  <div
                    key={item.key}
                    className={`min-w-[2.4rem] px-2 py-1.5 rounded-[var(--radius-md)] border flex flex-col items-center gap-0.5 ${
                      item.black
                        ? "bg-accent text-accent-fg border-transparent"
                        : "bg-subtle text-ink-strong border-line"
                    }`}
                  >
                    <span className="text-2xs font-mono font-semibold">{item.key}</span>
                    <span className="text-[9px] font-mono opacity-75">{item.note}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            {VP_OCTAVE_GROUPS.map((group) => (
              <div key={group.title}>
                <div className="text-2xs font-mono text-ink-subtle mb-2">
                  {group.title}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {group.keys.map((item) => (
                    <div
                      key={item.white}
                      className="flex items-stretch gap-1"
                    >
                      <div className="min-w-[2.4rem] px-2 py-1.5 rounded-[var(--radius-md)] border bg-subtle text-ink-strong border-line flex flex-col items-center gap-0.5">
                        <span className="text-2xs font-mono font-semibold">
                          {item.white}
                        </span>
                        <span className="text-[9px] font-mono opacity-75">
                          {item.note}
                        </span>
                      </div>
                      {item.sharp && (
                        <div
                          title={`Shift + ${item.white} = ${item.note.replace(/^([A-G])/, "$1#")}`}
                          className="min-w-[2.1rem] px-1.5 py-1.5 rounded-[var(--radius-md)] border border-transparent bg-accent text-accent-fg flex flex-col items-center gap-0.5"
                        >
                          <span className="text-2xs font-mono font-semibold">
                            {item.sharp}
                          </span>
                          <span className="text-[9px] font-mono opacity-75">
                            {item.note.replace(/^([A-G])/, "$1#")}
                          </span>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Mode Comparison */}
      <section className="space-y-3">
        <h2 className="font-display text-base font-semibold text-ink-strong">
          Mode Comparison
        </h2>
        <div className="bg-surface border border-line rounded-[var(--radius-xl)] overflow-hidden">
          <div className="grid grid-cols-3 gap-4 px-5 py-3 border-b border-line bg-subtle-soft text-xs font-medium text-ink-strong">
            <div>Feature</div>
            <div>DAW / Synth</div>
            <div>VirtualPiano</div>
          </div>
          <div className="divide-y divide-line-subtle text-xs">
            <div className="grid grid-cols-3 gap-4 px-5 py-3">
              <div className="text-ink-muted">Range without shifting</div>
              <div className="text-ink-strong font-mono">3 octaves (37 keys)</div>
              <div className="text-ink-strong font-mono">5 octaves (61 keys)</div>
            </div>
            <div className="grid grid-cols-3 gap-4 px-5 py-3">
              <div className="text-ink-muted">Black keys (#)</div>
              <div className="text-ink-secondary">Dedicated keys above white keys</div>
              <div className="text-ink-secondary">Hold Shift + white key</div>
            </div>
            <div className="grid grid-cols-3 gap-4 px-5 py-3">
              <div className="text-ink-muted">Shift key</div>
              <div className="text-ink-secondary">Jumps +1 octave higher</div>
              <div className="text-ink-secondary">Plays sharp (#) black key</div>
            </div>
            <div className="grid grid-cols-3 gap-4 px-5 py-3">
              <div className="text-ink-muted">Best for</div>
              <div className="text-ink-secondary">Chords & real-piano feel</div>
              <div className="text-ink-secondary">Text-sheet songs & wide range</div>
            </div>
          </div>
        </div>
      </section>

      {/* Categorized Shortcut Tables */}
      {categories.map((cat) => {
        const items =
          cat === "Playback" && keyboardMode === "virtualpiano"
            ? VP_PLAYBACK_ITEMS
            : KEYBIND_ITEMS.filter((k) => k.category === cat);
        return (
          <section key={cat} className="space-y-3">
            <h2 className="font-display text-base font-semibold text-ink-strong">
              {cat}
            </h2>
            <div className="bg-surface border border-line rounded-[var(--radius-xl)] divide-y divide-line-subtle">
              {items.map((item, idx) => (
                <div
                  key={idx}
                  className="px-5 py-3.5 flex items-center justify-between gap-4"
                >
                  <span className="text-sm text-ink-secondary">{item.description}</span>
                  <div className="flex items-center gap-1 shrink-0">
                    {item.keys.map((k, kIdx) =>
                      k === "–" || k === "/" || k === "+" ? (
                        <span
                          key={kIdx}
                          className="text-xs font-mono text-ink-faint px-0.5"
                        >
                          {k}
                        </span>
                      ) : (
                        <kbd
                          key={kIdx}
                          className="px-2 py-1 text-2xs font-mono bg-subtle border border-line-strong rounded-[var(--radius-sm)] text-ink-strong whitespace-nowrap"
                        >
                          {k}
                        </kbd>
                      )
                    )}
                  </div>
                </div>
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}
