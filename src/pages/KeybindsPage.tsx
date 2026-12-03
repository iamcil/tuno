import { KEYBIND_ITEMS } from "../lib/constants";
import { PageHeading } from "../components/layout/PageHeading";

interface KeybindsPageProps {
  sidebarCollapsed: boolean;
  onExpandSidebar: () => void;
}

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

export function KeybindsPage({
  sidebarCollapsed,
  onExpandSidebar,
}: KeybindsPageProps) {
  const categories = ["Playback", "Navigation", "Interface"] as const;

  return (
    <div className="max-w-3xl mx-auto space-y-8">
      <PageHeading
        title="Keybinds"
        subtitle="Full QWERTY keyboard layout across all octaves, Focus Mode, and app shortcuts."
        sidebarCollapsed={sidebarCollapsed}
        onExpandSidebar={onExpandSidebar}
      />

      {/* QWERTY Piano Map */}
      <section className="bg-surface border border-line rounded-[var(--radius-xl)] p-6 space-y-5">
        <div>
          <h2 className="font-display text-base font-semibold text-ink-strong">
            QWERTY Piano Mapping
          </h2>
          <p className="mt-1 text-xs text-ink-subtle">
            Three chromatic octaves plus top C map directly to your keyboard. Hold Shift to jump +1 octave into the 4th octave, or press ArrowLeft / ArrowRight to shift your base octave anywhere.
          </p>
        </div>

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
      </section>

      {/* Categorized Shortcut Tables */}
      {categories.map((cat) => {
        const items = KEYBIND_ITEMS.filter((k) => k.category === cat);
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
