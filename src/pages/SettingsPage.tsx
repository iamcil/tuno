import { useState } from "react";
import { ChevronDown, ChevronRight, Minus, Moon, Plus, RotateCcw, Sun } from "lucide-react";
import type {
  AppSettings,
  KeyLabelMode,
  KeyboardMode,
  ThemeMode,
  VoiceId,
} from "../types/piano";
import {
  DEFAULT_SETTINGS,
  MAX_OCTAVE_COUNT,
  MIN_OCTAVE_COUNT,
  VOICE_PRESETS,
  clampStartOctave,
} from "../lib/constants";
import { PageHeading } from "../components/layout/PageHeading";
import { Button } from "../components/ui/Button";
import { IconButton } from "../components/ui/IconButton";
import { SelectDropdown, type SelectOption } from "../components/ui/SelectDropdown";
import type { UseWebMidiResult } from "../lib/useWebMidi";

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
  midi: UseWebMidiResult;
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
  midi,
}: SettingsPageProps) {
  const [confirmReset, setConfirmReset] = useState(false);
  const [advancedOpen, setAdvancedOpen] = useState(false);

  const midiDeviceOptions: SelectOption<string>[] = [
    {
      value: "all",
      label: "All MIDI Inputs",
      hint:
        midi.devices.length > 0
          ? `${midi.devices.length} available`
          : "Listen to any connected instrument",
    },
    ...midi.devices.map((d) => ({
      value: d.id,
      label: d.name,
      hint: d.manufacturer || undefined,
    })),
    ...(settings.midiInputId !== "all" &&
    !midi.devices.some((d) => d.id === settings.midiInputId)
      ? [
          {
            value: settings.midiInputId,
            label: "Saved MIDI Device",
            hint: "Not currently connected",
          },
        ]
      : []),
  ];

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <PageHeading
        title="Settings"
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

          <div className="flex items-center p-1 bg-subtle ring-1 ring-inset ring-line rounded-[var(--radius-md)] self-start">
            <button
              type="button"
              onClick={() => onChangeTheme("light")}
              className={`px-3 py-1.5 flex items-center gap-1.5 text-xs rounded-[var(--radius-md)] transition-colors cursor-pointer ${
                theme === "light"
                  ? "bg-elevated text-ink-strong font-medium ring-1 ring-inset ring-line"
                  : "text-ink-muted hover:text-ink-strong"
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
                  ? "bg-elevated text-ink-strong font-medium ring-1 ring-inset ring-line"
                  : "text-ink-muted hover:text-ink-strong"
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

      {/* Sound */}
      <section className="bg-surface border border-line rounded-[var(--radius-xl)] p-6 space-y-5">
        <h2 className="font-display text-base font-semibold text-ink-strong">
          Sound
        </h2>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-line-subtle">
          <div>
            <div className="text-sm font-medium text-ink">Instrument</div>
            <div className="text-xs text-ink-subtle">
              Choose the piano or keyboard sound.
            </div>
          </div>
          <SelectDropdown
            value={settings.voice}
            options={VOICE_OPTIONS}
            onChange={(voice) => onUpdateSettings({ voice })}
            className="w-52"
          />
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-4 border-t border-line-subtle">
          <div>
            <div className="text-sm font-medium text-ink">Master Volume</div>
            <div className="text-xs text-ink-subtle">
              Overall loudness of the piano.
            </div>
          </div>
          <div className="flex items-center gap-3 w-full sm:w-56">
            <input
              type="range"
              min={0}
              max={100}
              value={Math.round(settings.masterVolume * 100)}
              onChange={(e) =>
                onUpdateSettings({ masterVolume: Number(e.target.value) / 100 })
              }
              className="w-full accent-[var(--accent-bg)] cursor-pointer"
            />
            <span className="text-xs font-mono tabular-nums text-ink-subtle w-10 text-right">
              {Math.round(settings.masterVolume * 100)}%
            </span>
          </div>
        </div>

        <div className="pt-4 border-t border-line-subtle">
          <button
            type="button"
            onClick={() => setAdvancedOpen((v) => !v)}
            className="w-full flex items-center justify-between text-sm font-medium text-ink-secondary hover:text-ink-strong transition-colors cursor-pointer"
          >
            <span>Advanced Tone Controls</span>
            {advancedOpen ? (
              <ChevronDown className="w-4 h-4 text-ink-muted" />
            ) : (
              <ChevronRight className="w-4 h-4 text-ink-muted" />
            )}
          </button>

          {advancedOpen && (
            <div className="mt-4 space-y-4">
              {(
                [
                  {
                    key: "brightness",
                    label: "Brightness / Lid",
                    desc: "Controls upper harmonic richness and tone filter.",
                    min: 0,
                  },
                  {
                    key: "attack",
                    label: "Hammer Attack",
                    desc: "Balances soft swells and percussive strikes.",
                    min: 0,
                  },
                  {
                    key: "decay",
                    label: "Decay / Release Tail",
                    desc: "Controls how long notes ring after release.",
                    min: 0,
                  },
                  {
                    key: "detune",
                    label: "Unison Detune",
                    desc: "Subtle pitch warmth across paired strings.",
                    min: 0,
                  },
                  {
                    key: "stereoWidth",
                    label: "Stereo Width",
                    desc: "Spreads bass left and treble right.",
                    min: 0,
                  },
                  {
                    key: "velocity",
                    label: "Touch Velocity",
                    desc: "Default strike strength for clicks and keys.",
                    min: 30,
                  },
                  {
                    key: "reverbMix",
                    label: "Room Reverb",
                    desc: "Acoustic room echo blended into output.",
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
                          onUpdateSettings({
                            [item.key]: Number(e.target.value) / 100,
                          })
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
                  <div className="text-sm font-medium text-ink">
                    Metronome Time Signature
                  </div>
                  <div className="text-xs text-ink-subtle">
                    Determines accented downbeat spacing.
                  </div>
                </div>
                <SelectDropdown
                  value={settings.metronomeTimeSig}
                  options={TIME_SIG_OPTIONS}
                  onChange={(metronomeTimeSig) =>
                    onUpdateSettings({ metronomeTimeSig })
                  }
                  className="w-52"
                />
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Keyboard Layout */}
      <section className="bg-surface border border-line rounded-[var(--radius-xl)] p-6 space-y-5">
        <h2 className="font-display text-base font-semibold text-ink-strong">
          Keyboard Layout
        </h2>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-line-subtle">
          <div className="max-w-md">
            <div className="text-sm font-medium text-ink">Keyboard Mapping Mode</div>
            <div className="text-xs text-ink-subtle mt-0.5">
              {settings.keyboardMode === "virtualpiano"
                ? "5-octave (61-key) left-to-right layout (1–m) matching VirtualPiano.net text sheets. Hold Shift for sharps (#)."
                : "3-octave DAW / Synth layout (Z–M, Q–U, I–/) with dedicated black keys above white keys. Hold Shift to jump +1 octave."}
            </div>
          </div>

          <div className="flex items-center p-1 bg-subtle ring-1 ring-inset ring-line rounded-[var(--radius-md)] self-start shrink-0">
            {(
              [
                { value: "daw", label: "DAW / Synth" },
                { value: "virtualpiano", label: "VirtualPiano" },
              ] as Array<{ value: KeyboardMode; label: string }>
            ).map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => onUpdateSettings({ keyboardMode: opt.value })}
                className={`px-3 py-1.5 text-xs rounded-[var(--radius-md)] transition-colors cursor-pointer whitespace-nowrap ${
                  settings.keyboardMode === opt.value
                    ? "bg-elevated text-ink-strong font-medium ring-1 ring-inset ring-line"
                    : "text-ink-muted hover:text-ink-strong"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-4 border-t border-line-subtle">
          <div>
            <div className="text-sm font-medium text-ink">Octaves Displayed</div>
            <div className="text-xs text-ink-subtle">
              Choose how many octaves are visible on the keyboard at once (1–7).
            </div>
          </div>
          <div className="flex items-center p-1 bg-subtle ring-1 ring-inset ring-line rounded-[var(--radius-md)] self-start">
            {Array.from(
              { length: MAX_OCTAVE_COUNT - MIN_OCTAVE_COUNT + 1 },
              (_, idx) => MIN_OCTAVE_COUNT + idx
            ).map((count) => (
              <button
                key={count}
                type="button"
                onClick={() =>
                  onUpdateSettings({
                    octaveCount: count,
                    startOctave: clampStartOctave(settings.startOctave, count),
                  })
                }
                className={`px-2.5 py-1.5 text-xs font-mono tabular-nums rounded-[var(--radius-md)] transition-colors cursor-pointer whitespace-nowrap ${
                  settings.octaveCount === count
                    ? "bg-elevated text-ink-strong font-medium ring-1 ring-inset ring-line"
                    : "text-ink-muted hover:text-ink-strong"
                }`}
              >
                {count}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-4 border-t border-line-subtle">
          <div>
            <div className="text-sm font-medium text-ink">Keyboard View Octave</div>
            <div className="text-xs text-ink-subtle">
              Lowest C note of the visible {settings.octaveCount}-octave keyboard (C1–C8 range).
            </div>
          </div>
          <div className="flex flex-wrap items-center p-1 bg-subtle ring-1 ring-inset ring-line rounded-[var(--radius-md)] self-start">
            {Array.from(
              { length: Math.max(1, 8 - settings.octaveCount) },
              (_, idx) => idx + 1
            ).map((oct) => {
              const span = settings.octaveCount;
              return (
                <button
                  key={oct}
                  type="button"
                  onClick={() =>
                    onUpdateSettings({ startOctave: oct, qwertyOctave: oct })
                  }
                  className={`px-2.5 py-1.5 text-xs font-mono rounded-[var(--radius-md)] transition-colors cursor-pointer whitespace-nowrap ${
                    settings.startOctave === oct
                      ? "bg-elevated text-ink-strong font-medium ring-1 ring-inset ring-line"
                      : "text-ink-muted hover:text-ink-strong"
                  }`}
                >
                  C{oct}–C{oct + span}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-4 border-t border-line-subtle">
          <div>
            <div className="text-sm font-medium text-ink">Key Labels</div>
            <div className="text-xs text-ink-subtle">
              Choose whether piano keys display note names, QWERTY bindings, or both.
            </div>
          </div>
          <div className="flex items-center p-1 bg-subtle ring-1 ring-inset ring-line rounded-[var(--radius-md)] self-start">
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
                    ? "bg-elevated text-ink-strong font-medium ring-1 ring-inset ring-line"
                    : "text-ink-muted hover:text-ink-strong"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* MIDI Controllers */}
      <section className="bg-surface border border-line rounded-[var(--radius-xl)] p-6 space-y-5">
        <h2 className="font-display text-base font-semibold text-ink-strong">
          MIDI Controllers
        </h2>

        {!midi.supported ? (
          <div className="pt-2 border-t border-line-subtle text-xs text-ink-subtle">
            Web MIDI is unavailable in this browser. Open Tuno in Chrome, Edge, or Firefox with Web MIDI enabled to connect external MIDI keyboards and pedals.
          </div>
        ) : (
          <>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-line-subtle">
              <div>
                <div className="text-sm font-medium text-ink">MIDI Input</div>
                <div className="text-xs text-ink-subtle">
                  Play notes, sustain pedal (CC 64), and velocity from a connected MIDI keyboard across Play and Studio.
                </div>
              </div>

              <div className="flex items-center p-1 bg-subtle ring-1 ring-inset ring-line rounded-[var(--radius-md)] self-start shrink-0">
                {(
                  [
                    { value: true, label: "On" },
                    { value: false, label: "Off" },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.label}
                    type="button"
                    onClick={() => onUpdateSettings({ midiEnabled: opt.value })}
                    className={`appearance-none px-3 py-1.5 text-xs rounded-[var(--radius-md)] transition-colors cursor-pointer ${
                      settings.midiEnabled === opt.value
                        ? "bg-elevated text-ink-strong font-medium ring-1 ring-inset ring-line"
                        : "text-ink-muted hover:text-ink-strong"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {settings.midiEnabled && (
              <>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-4 border-t border-line-subtle">
                  <div>
                    <div className="text-sm font-medium text-ink">
                      Input Device
                    </div>
                    <div className="text-xs text-ink-subtle">
                      {midi.permissionDenied
                        ? "Browser permission is needed to detect connected MIDI instruments."
                        : midi.devices.length === 0
                        ? "Plug in a USB or Bluetooth MIDI keyboard, then click Scan if it does not appear."
                        : `${midi.devices.length} MIDI input${
                            midi.devices.length === 1 ? "" : "s"
                          } detected.`}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {!midi.permissionDenied && (
                      <SelectDropdown
                        value={settings.midiInputId}
                        options={midiDeviceOptions}
                        onChange={(midiInputId) =>
                          onUpdateSettings({ midiInputId })
                        }
                        className="w-52"
                      />
                    )}
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => void midi.requestAccess()}
                    >
                      {midi.permissionDenied ? "Connect MIDI" : "Scan"}
                    </Button>
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-4 border-t border-line-subtle">
                  <div>
                    <div className="text-sm font-medium text-ink">
                      Hardware Velocity
                    </div>
                    <div className="text-xs text-ink-subtle">
                      Use real strike dynamics from your MIDI controller or lock every note to Touch Velocity.
                    </div>
                  </div>

                  <div className="flex items-center p-1 bg-subtle ring-1 ring-inset ring-line rounded-[var(--radius-md)] self-start shrink-0">
                    {(
                      [
                        { value: true, label: "Dynamic" },
                        { value: false, label: "Fixed" },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.label}
                        type="button"
                        onClick={() =>
                          onUpdateSettings({ midiVelocitySensitive: opt.value })
                        }
                        className={`appearance-none px-3 py-1.5 text-xs rounded-[var(--radius-md)] transition-colors cursor-pointer ${
                          settings.midiVelocitySensitive === opt.value
                            ? "bg-elevated text-ink-strong font-medium ring-1 ring-inset ring-line"
                            : "text-ink-muted hover:text-ink-strong"
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              </>
            )}
          </>
        )}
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
