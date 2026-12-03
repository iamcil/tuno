import { useState } from "react";
import { Minus, Moon, Plus, RotateCcw, Sun } from "lucide-react";
import type {
  AppSettings,
  KeyLabelMode,
  ThemeMode,
  VoiceId,
} from "../types/piano";
import { DEFAULT_SETTINGS, VOICE_PRESETS } from "../lib/constants";
import { PageHeading } from "../components/layout/PageHeading";
import { Button } from "../components/ui/Button";
import { IconButton } from "../components/ui/IconButton";
import { SelectDropdown, type SelectOption } from "../components/ui/SelectDropdown";

interface SettingsPageProps {
  theme: ThemeMode;
  onChangeTheme: (theme: ThemeMode) => void;
  zoom: number;
  onChangeZoom: (zoom: number) => void;
  settings: AppSettings;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onResetAll: () => void;
  sidebarCollapsed: boolean;
  onExpandSidebar: () => void;
}

const VOICE_OPTIONS: SelectOption<VoiceId>[] = VOICE_PRESETS.map((v) => ({
  value: v.id,
  label: v.name,
  hint: v.subtitle,
}));

const TIME_SIG_OPTIONS: SelectOption<AppSettings["metronomeTimeSig"]>[] = [
  { value: "4/4", label: "4 / 4 Common Time" },
  { value: "3/4", label: "3 / 4 Waltz Time" },
  { value: "6/8", label: "6 / 8 Compound Duple" },
];

export function SettingsPage({
  theme,
  onChangeTheme,
  zoom,
  onChangeZoom,
  settings,
  onUpdateSettings,
  onResetAll,
  sidebarCollapsed,
  onExpandSidebar,
}: SettingsPageProps) {
  const [confirmReset, setConfirmReset] = useState(false);

  return (
    <div className="max-w-3xl mx-auto space-y-8">
      <PageHeading
        title="Settings"
        subtitle="Configure appearance, audio synthesis tone, and keyboard layout defaults."
        sidebarCollapsed={sidebarCollapsed}
        onExpandSidebar={onExpandSidebar}
      />

      {/* Appearance */}
      <section className="bg-surface border border-line rounded-[var(--radius-xl)] p-6 space-y-5">
        <h2 className="font-display text-base font-semibold text-ink-strong">
          Appearance
        </h2>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-line-subtle">
          <div>
            <div className="text-sm font-medium text-ink">Theme</div>
            <div className="text-xs text-ink-subtle">
              Switch between clean paper Light Mode and matte ink Dark Mode.
            </div>
          </div>

          <div className="flex items-center p-1 bg-subtle border border-line rounded-[var(--radius-lg)] self-start">
            <button
              type="button"
              onClick={() => onChangeTheme("light")}
              className={`px-3 py-1.5 flex items-center gap-1.5 text-xs rounded-[var(--radius-md)] transition-colors cursor-pointer ${
                theme === "light"
                  ? "bg-elevated text-ink-strong font-medium border border-line"
                  : "text-ink-muted hover:text-ink-strong border border-transparent"
              }`}
            >
              <Sun className="w-3.5 h-3.5" strokeWidth={1.75} />
              <span>Light</span>
            </button>
            <button
              type="button"
              onClick={() => onChangeTheme("dark")}
              className={`px-3 py-1.5 flex items-center gap-1.5 text-xs rounded-[var(--radius-md)] transition-colors cursor-pointer ${
                theme === "dark"
                  ? "bg-elevated text-ink-strong font-medium border border-line"
                  : "text-ink-muted hover:text-ink-strong border border-transparent"
              }`}
            >
              <Moon className="w-3.5 h-3.5" strokeWidth={1.75} />
              <span>Dark</span>
            </button>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-4 border-t border-line-subtle">
          <div>
            <div className="text-sm font-medium text-ink">Interface Zoom</div>
            <div className="text-xs text-ink-subtle">
              Scale the entire workspace (Ctrl + / Ctrl - / Ctrl 0).
            </div>
          </div>

          <div className="flex items-center gap-2">
            <IconButton
              variant="outline"
              size="sm"
              label="Zoom out"
              disabled={zoom <= 0.7}
              onClick={() =>
                onChangeZoom(Math.max(0.7, Math.round((zoom - 0.1) * 10) / 10))
              }
            >
              <Minus className="w-3.5 h-3.5" strokeWidth={1.75} />
            </IconButton>

            <span className="text-xs font-mono tabular-nums text-ink-strong min-w-[3.5rem] text-center">
              {Math.round(zoom * 100)}%
            </span>

            <IconButton
              variant="outline"
              size="sm"
              label="Zoom in"
              disabled={zoom >= 1.8}
              onClick={() =>
                onChangeZoom(Math.min(1.8, Math.round((zoom + 0.1) * 10) / 10))
              }
            >
              <Plus className="w-3.5 h-3.5" strokeWidth={1.75} />
            </IconButton>

            {zoom !== 1 && (
              <Button variant="outline" size="xs" onClick={() => onChangeZoom(1)}>
                Reset
              </Button>
            )}
          </div>
        </div>
      </section>

      {/* Audio Engine & Sound Shaping */}
      <section className="bg-surface border border-line rounded-[var(--radius-xl)] p-6 space-y-5">
        <h2 className="font-display text-base font-semibold text-ink-strong">
          Audio Engine & Tone
        </h2>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-line-subtle">
          <div>
            <div className="text-sm font-medium text-ink">Instrument Voice</div>
            <div className="text-xs text-ink-subtle">
              Polyphonic synthesizer timbre used for live playing and previews.
            </div>
          </div>
          <SelectDropdown
            value={settings.voice}
            options={VOICE_OPTIONS}
            onChange={(voice) => onUpdateSettings({ voice })}
            className="w-52"
          />
        </div>

        {(
          [
            {
              key: "brightness",
              label: "Brightness / Lid",
              desc: "Controls upper harmonic richness and lowpass filter cutoff.",
              min: 0,
            },
            {
              key: "attack",
              label: "Hammer Attack",
              desc: "Balances between soft pad swells and percussive hammer strike.",
              min: 0,
            },
            {
              key: "decay",
              label: "Decay / Release Tail",
              desc: "Controls how long strings ring and fade after release.",
              min: 0,
            },
            {
              key: "detune",
              label: "Unison Detune",
              desc: "Subtle pitch spread across paired strings for chorus warmth.",
              min: 0,
            },
            {
              key: "stereoWidth",
              label: "Stereo Width",
              desc: "Pans bass notes left and treble notes right across the soundstage.",
              min: 0,
            },
            {
              key: "velocity",
              label: "Touch Velocity",
              desc: "Default strike intensity for mouse and QWERTY key input.",
              min: 30,
            },
            {
              key: "reverbMix",
              label: "Room Reverb Mix",
              desc: "Algorithmic acoustic hall resonance blended into the output bus.",
              min: 0,
            },
            {
              key: "masterVolume",
              label: "Master Volume",
              desc: "Overall output level before the master limiter.",
              min: 0,
            },
          ] as const
        ).map((item) => {
          const valPct = Math.round(settings[item.key] * 100);
          return (
            <div
              key={item.key}
              className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-4 border-t border-line-subtle"
            >
              <div>
                <div className="text-sm font-medium text-ink">{item.label}</div>
                <div className="text-xs text-ink-subtle">{item.desc}</div>
              </div>
              <div className="flex items-center gap-3 w-full sm:w-56">
                <input
                  type="range"
                  min={item.min}
                  max={100}
                  value={valPct}
                  onChange={(e) =>
                    onUpdateSettings({ [item.key]: Number(e.target.value) / 100 })
                  }
                  className="w-full accent-[var(--accent-bg)] cursor-pointer"
                />
                <span className="text-xs font-mono tabular-nums text-ink-subtle w-10 text-right">
                  {valPct}%
                </span>
              </div>
            </div>
          );
        })}

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-4 border-t border-line-subtle">
          <div>
            <div className="text-sm font-medium text-ink">Metronome Time Signature</div>
            <div className="text-xs text-ink-subtle">
              Determines accented downbeat spacing in Studio.
            </div>
          </div>
          <SelectDropdown
            value={settings.metronomeTimeSig}
            options={TIME_SIG_OPTIONS}
            onChange={(metronomeTimeSig) => onUpdateSettings({ metronomeTimeSig })}
            className="w-52"
          />
        </div>
      </section>

      {/* Keyboard Layout */}
      <section className="bg-surface border border-line rounded-[var(--radius-xl)] p-6 space-y-5">
        <h2 className="font-display text-base font-semibold text-ink-strong">
          Keyboard Layout
        </h2>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-line-subtle">
          <div>
            <div className="text-sm font-medium text-ink">Keyboard View Octave</div>
            <div className="text-xs text-ink-subtle">
              Lowest C note of the full 4-octave keyboard (shift up or down anytime).
            </div>
          </div>
          <div className="flex items-center p-1 bg-subtle border border-line rounded-[var(--radius-lg)] self-start">
            {[1, 2, 3, 4].map((oct) => (
              <button
                key={oct}
                type="button"
                onClick={() =>
                  onUpdateSettings({ startOctave: oct, qwertyOctave: oct })
                }
                className={`px-2.5 py-1.5 text-xs font-mono rounded-[var(--radius-md)] transition-colors cursor-pointer ${
                  settings.startOctave === oct
                    ? "bg-elevated text-ink-strong font-medium border border-line"
                    : "text-ink-muted hover:text-ink-strong border border-transparent"
                }`}
              >
                C{oct}–C{oct + 4}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-4 border-t border-line-subtle">
          <div>
            <div className="text-sm font-medium text-ink">Key Labels</div>
            <div className="text-xs text-ink-subtle">
              Choose whether piano keys display note names, QWERTY bindings, or both.
            </div>
          </div>
          <div className="flex items-center p-1 bg-subtle border border-line rounded-[var(--radius-lg)] self-start">
            {(
              [
                { value: "both", label: "Both" },
                { value: "notes", label: "Notes" },
                { value: "keys", label: "Keys" },
                { value: "off", label: "Off" },
              ] as Array<{ value: KeyLabelMode; label: string }>
            ).map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => onUpdateSettings({ keyLabelMode: opt.value })}
                className={`px-2.5 py-1.5 text-xs rounded-[var(--radius-md)] transition-colors cursor-pointer ${
                  settings.keyLabelMode === opt.value
                    ? "bg-elevated text-ink-strong font-medium border border-line"
                    : "text-ink-muted hover:text-ink-strong border border-transparent"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Reset Preferences */}
      <section className="bg-danger-soft border border-danger-border rounded-[var(--radius-xl)] p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-sm font-semibold text-danger-text">
            Reset Preferences
          </h2>
          <p className="mt-1 text-xs text-danger-muted">
            Restore audio settings, zoom level ({Math.round(DEFAULT_SETTINGS.masterVolume * 100)}% vol), and keyboard layout to defaults. Saved recordings and custom presets are kept.
          </p>
        </div>

        {!confirmReset ? (
          <Button
            variant="danger"
            size="sm"
            onClick={() => setConfirmReset(true)}
          >
            <RotateCcw className="w-3.5 h-3.5" strokeWidth={1.75} />
            <span>Reset Defaults</span>
          </Button>
        ) : (
          <div className="flex items-center gap-2 shrink-0">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setConfirmReset(false)}
            >
              Cancel
            </Button>
            <Button
              variant="danger"
              size="sm"
              onClick={() => {
                onResetAll();
                setConfirmReset(false);
              }}
            >
              Confirm Reset
            </Button>
          </div>
        )}
      </section>
    </div>
  );
}
