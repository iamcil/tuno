import { useEffect, useMemo, useRef, useState } from "react";
import {
  ChevronDown,
  ChevronRight,
  Circle,
  Clock,
  Maximize2,
  Minus,
  PanelLeftOpen,
  Plus,
  RotateCcw,
  Save,
  SlidersHorizontal,
  Square,
  Trash2,
  VolumeX,
} from "lucide-react";
import type {
  AppSettings,
  KeyLabelMode,
  PianoKeyInfo,
  RecordedEvent,
  SoundPreset,
  VoiceId,
} from "../types/piano";
import {
  DEFAULT_SETTINGS,
  MAX_OCTAVE_COUNT,
  MIN_OCTAVE_COUNT,
  VOICE_PRESETS,
  clampStartOctave,
  midiToNoteName,
} from "../lib/constants";
import { detectChord } from "../lib/musicTheory";
import { pianoEngine } from "../audio/pianoEngine";
import { Button } from "../components/ui/Button";
import { IconButton } from "../components/ui/IconButton";
import { Modal } from "../components/ui/Modal";
import { SelectDropdown, type SelectOption } from "../components/ui/SelectDropdown";
import { PianoKeyboard } from "../components/piano/PianoKeyboard";

interface PlayPageProps {
  keys: PianoKeyInfo[];
  settings: AppSettings;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  presets: SoundPreset[];
  onApplyPreset: (preset: SoundPreset) => void;
  onSavePreset: (name: string) => void;
  onDeletePreset: (id: string) => void;
  activeNotes: Set<number>;
  sustainedNotes: Set<number>;
  sustainDown: boolean;
  onToggleSustain: () => void;
  onNoteOn: (midi: number) => void;
  onNoteOff: (midi: number) => void;
  onPanicStop: () => void;
  isRecording: boolean;
  recordingElapsedMs: number;
  recordedEvents: RecordedEvent[];
  onToggleRecording: () => void;
  onSaveRecording: (title: string) => void;
  onDiscardRecording: () => void;
  sidebarCollapsed: boolean;
  onExpandSidebar: () => void;
  onEnterFocusMode: () => void;
}

const VOICE_OPTIONS: SelectOption<VoiceId>[] = VOICE_PRESETS.map((v) => ({
  value: v.id,
  label: v.name,
  hint: v.subtitle,
}));

const LABEL_MODE_OPTIONS: Array<{ value: KeyLabelMode; label: string }> = [
  { value: "both", label: "Both" },
  { value: "notes", label: "Notes" },
  { value: "keys", label: "Keys" },
  { value: "off", label: "Off" },
];

function formatTimer(ms: number): string {
  const totalTenths = Math.floor(ms / 100);
  const tenths = totalTenths % 10;
  const totalSeconds = Math.floor(totalTenths / 10);
  const seconds = totalSeconds % 60;
  const minutes = Math.floor(totalSeconds / 60);
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(
    2,
    "0"
  )}.${tenths}`;
}

interface ToneSliderProps {
  id: string;
  label: string;
  valuePct: number;
  onChange: (pct: number) => void;
}

function ToneSlider({ id, label, valuePct, onChange }: ToneSliderProps) {
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between gap-2">
        <label htmlFor={id} className="text-xs text-ink-muted">
          {label}
        </label>
        <span className="text-2xs font-mono tabular-nums text-ink-subtle">
          {valuePct}%
        </span>
      </div>
      <input
        id={id}
        type="range"
        min={0}
        max={100}
        value={valuePct}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full accent-[var(--accent-bg)] cursor-pointer"
      />
    </div>
  );
}

function toneMatchesPreset(settings: AppSettings, preset: SoundPreset): boolean {
  const t = preset.tone;
  return (
    settings.voice === t.voice &&
    Math.abs(settings.brightness - t.brightness) < 0.015 &&
    Math.abs(settings.attack - t.attack) < 0.015 &&
    Math.abs(settings.decay - t.decay) < 0.015 &&
    Math.abs(settings.detune - t.detune) < 0.015 &&
    Math.abs(settings.stereoWidth - t.stereoWidth) < 0.015 &&
    Math.abs(settings.velocity - t.velocity) < 0.015 &&
    Math.abs(settings.reverbMix - t.reverbMix) < 0.015 &&
    Math.abs(settings.masterVolume - t.masterVolume) < 0.015
  );
}

export function PlayPage({
  keys,
  settings,
  onUpdateSettings,
  presets,
  onApplyPreset,
  onSavePreset,
  onDeletePreset,
  activeNotes,
  sustainedNotes,
  sustainDown,
  onToggleSustain,
  onNoteOn,
  onNoteOff,
  onPanicStop,
  isRecording,
  recordingElapsedMs,
  recordedEvents,
  onToggleRecording,
  onSaveRecording,
  onDiscardRecording,
  sidebarCollapsed,
  onExpandSidebar,
  onEnterFocusMode,
}: PlayPageProps) {
  const [metronomeOn, setMetronomeOn] = useState(false);
  const [currentBeatIdx, setCurrentBeatIdx] = useState(0);
  const [metronomeMenuOpen, setMetronomeMenuOpen] = useState(false);
  const [optionsMenuOpen, setOptionsMenuOpen] = useState(false);
  const [toneOpen, setToneOpen] = useState(false);

  const [saveModalOpen, setSaveModalOpen] = useState(false);
  const [takeTitle, setTakeTitle] = useState("");
  const [presetModalOpen, setPresetModalOpen] = useState(false);
  const [presetName, setPresetName] = useState("");

  const metronomeMenuRef = useRef<HTMLDivElement>(null);
  const optionsMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!metronomeMenuOpen && !optionsMenuOpen) return;
    const handleOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        metronomeMenuOpen &&
        metronomeMenuRef.current &&
        !metronomeMenuRef.current.contains(target)
      ) {
        setMetronomeMenuOpen(false);
      }
      if (
        optionsMenuOpen &&
        optionsMenuRef.current &&
        !optionsMenuRef.current.contains(target)
      ) {
        setOptionsMenuOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setMetronomeMenuOpen(false);
        setOptionsMenuOpen(false);
      }
    };
    window.addEventListener("mousedown", handleOutside);
    window.addEventListener("keydown", handleEsc);
    return () => {
      window.removeEventListener("mousedown", handleOutside);
      window.removeEventListener("keydown", handleEsc);
    };
  }, [metronomeMenuOpen, optionsMenuOpen]);

  useEffect(() => {
    if (!metronomeOn) {
      setCurrentBeatIdx(0);
      return;
    }

    const beatsPerMeasure =
      settings.metronomeTimeSig === "3/4"
        ? 3
        : settings.metronomeTimeSig === "6/8"
        ? 6
        : 4;

    let beat = 0;
    pianoEngine.playMetronomeClick(true);
    setCurrentBeatIdx(0);

    const intervalMs = (60 / settings.metronomeBpm) * 1000;
    const timer = window.setInterval(() => {
      beat = (beat + 1) % beatsPerMeasure;
      setCurrentBeatIdx(beat);
      pianoEngine.playMetronomeClick(beat === 0);
    }, intervalMs);

    return () => window.clearInterval(timer);
  }, [metronomeOn, settings.metronomeBpm, settings.metronomeTimeSig]);

  const sortedActiveMidis = useMemo(
    () => Array.from(activeNotes).sort((a, b) => a - b),
    [activeNotes]
  );

  const detectedChord = useMemo(
    () => detectChord(sortedActiveMidis),
    [sortedActiveMidis]
  );

  const matchingPreset = useMemo(
    () => presets.find((p) => toneMatchesPreset(settings, p)) ?? null,
    [presets, settings]
  );

  const presetOptions = useMemo<SelectOption<string>[]>(() => {
    const base: SelectOption<string>[] = presets.map((p) => ({
      value: p.id,
      label: p.name,
      hint: p.builtIn ? "Built-in" : "Saved",
    }));
    if (!matchingPreset) {
      base.unshift({
        value: "__custom__",
        label: "Custom Tone",
        hint: "Adjusted",
      });
    }
    return base;
  }, [presets, matchingPreset]);

  const beatsCount =
    settings.metronomeTimeSig === "3/4"
      ? 3
      : settings.metronomeTimeSig === "6/8"
      ? 6
      : 4;

  const hasUnsavedRecording = !isRecording && recordedEvents.length > 0;

  const openSaveModal = () => {
    const now = new Date();
    const label = `Take ${now.toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
    })}`;
    setTakeTitle(label);
    setSaveModalOpen(true);
  };

  const handleConfirmSave = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveRecording(takeTitle.trim() || "Untitled Take");
    setSaveModalOpen(false);
  };

  const handleConfirmPresetSave = (e: React.FormEvent) => {
    e.preventDefault();
    onSavePreset(presetName.trim() || "Custom Preset");
    setPresetModalOpen(false);
    setPresetName("");
  };

  const resetSoundShaping = () => {
    onUpdateSettings({
      voice: DEFAULT_SETTINGS.voice,
      masterVolume: DEFAULT_SETTINGS.masterVolume,
      reverbMix: DEFAULT_SETTINGS.reverbMix,
      velocity: DEFAULT_SETTINGS.velocity,
      brightness: DEFAULT_SETTINGS.brightness,
      attack: DEFAULT_SETTINGS.attack,
      decay: DEFAULT_SETTINGS.decay,
      detune: DEFAULT_SETTINGS.detune,
      stereoWidth: DEFAULT_SETTINGS.stereoWidth,
    });
  };

  const isVirtualPiano = settings.keyboardMode === "virtualpiano";
  const octaveSpan = settings.octaveCount;
  const maxStartOctave = Math.max(1, 8 - octaveSpan);
  const maxTypingOctave = isVirtualPiano ? 3 : 5;

  return (
    <div className="max-w-6xl mx-auto h-full flex flex-col justify-center">
      {/* Main Piano Instrument Card */}
      <section className="bg-surface border border-line rounded-[var(--radius-xl)]">
        {/* Clean Minimal Toolbar */}
        <div className="px-4 sm:px-5 py-3 border-b border-line flex flex-wrap items-center justify-between gap-3">
          {/* Left: Optional Sidebar Expand + Instrument + Sustain + Quiet Live Note Display */}
          <div className="flex flex-wrap items-center gap-2.5 min-w-0">
            {sidebarCollapsed && (
              <IconButton
                variant="outline"
                size="md"
                label="Show navigation sidebar (Ctrl+B)"
                onClick={onExpandSidebar}
                className="hidden md:inline-flex shrink-0"
              >
                <PanelLeftOpen className="w-4 h-4" strokeWidth={1.75} />
              </IconButton>
            )}

            <SelectDropdown
              value={settings.voice}
              options={VOICE_OPTIONS}
              onChange={(voice) => onUpdateSettings({ voice })}
              label="Instrument voice"
              className="w-44"
            />

            <button
              type="button"
              onClick={onToggleSustain}
              aria-pressed={sustainDown}
              title="Hold notes after key release (Space)"
              className={`h-9 px-3 flex items-center text-xs font-medium rounded-[var(--radius-lg)] border transition-colors cursor-pointer whitespace-nowrap ${
                sustainDown
                  ? "bg-accent text-accent-fg border-transparent"
                  : "bg-surface text-ink-secondary border-line hover:bg-hover hover:text-ink-strong"
              }`}
            >
              Sustain
            </button>

            <div className="hidden lg:flex items-center gap-2 pl-1 text-xs text-ink-subtle min-w-0">
              {sortedActiveMidis.length > 0 ? (
                <>
                  <span className="font-mono tabular-nums text-ink-strong truncate max-w-[12rem]">
                    {sortedActiveMidis.map((m) => midiToNoteName(m)).join(" · ")}
                  </span>
                  {detectedChord && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="font-display font-semibold text-ink-strong whitespace-nowrap">
                        {detectedChord.symbol}
                      </span>
                    </>
                  )}
                </>
              ) : (
                <span className="text-ink-faint whitespace-nowrap">
                  {isVirtualPiano
                    ? "Click keys or type 1–m to play"
                    : "Click keys or press Z–/ to play"}
                </span>
              )}
            </div>
          </div>

          {/* Right: Octaves, Metronome, Options, Record */}
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {/* Quick Visible Octaves Stepper */}
            <div
              className="flex items-center h-9 bg-subtle border border-line rounded-[var(--radius-lg)] px-1 gap-0.5"
              title="Number of octaves displayed at a time"
            >
              <IconButton
                variant="ghost"
                size="xs"
                label="Show fewer octaves"
                disabled={octaveSpan <= MIN_OCTAVE_COUNT}
                onClick={() => {
                  const nextCount = Math.max(MIN_OCTAVE_COUNT, octaveSpan - 1);
                  onUpdateSettings({
                    octaveCount: nextCount,
                    startOctave: clampStartOctave(settings.startOctave, nextCount),
                  });
                }}
              >
                <Minus className="w-3 h-3" strokeWidth={2} />
              </IconButton>
              <span className="text-xs font-mono tabular-nums text-ink-strong min-w-[3.25rem] text-center whitespace-nowrap">
                {octaveSpan} Oct
              </span>
              <IconButton
                variant="ghost"
                size="xs"
                label="Show more octaves"
                disabled={octaveSpan >= MAX_OCTAVE_COUNT}
                onClick={() => {
                  const nextCount = Math.min(MAX_OCTAVE_COUNT, octaveSpan + 1);
                  onUpdateSettings({
                    octaveCount: nextCount,
                    startOctave: clampStartOctave(settings.startOctave, nextCount),
                  });
                }}
              >
                <Plus className="w-3 h-3" strokeWidth={2} />
              </IconButton>
            </div>

            {/* Metronome Dropdown Menu */}
            <div ref={metronomeMenuRef} className="relative">
              <button
                type="button"
                onClick={() => {
                  setMetronomeMenuOpen((v) => !v);
                  setOptionsMenuOpen(false);
                }}
                aria-expanded={metronomeMenuOpen}
                className={`h-9 px-3 flex items-center gap-2 text-xs font-medium rounded-[var(--radius-lg)] border transition-colors cursor-pointer whitespace-nowrap ${
                  metronomeOn
                    ? "bg-accent text-accent-fg border-transparent"
                    : "bg-surface text-ink-secondary border-line hover:bg-hover hover:text-ink-strong"
                }`}
              >
                <Clock className="w-3.5 h-3.5" strokeWidth={1.75} />
                <span className="font-mono tabular-nums">
                  {metronomeOn ? `${settings.metronomeBpm} BPM` : "Metronome"}
                </span>
              </button>

              {metronomeMenuOpen && (
                <div className="absolute right-0 mt-2 w-64 z-40 p-4 bg-surface-glass backdrop-blur-md border border-line rounded-[var(--radius-xl)] space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-ink-strong">
                      Metronome
                    </span>
                    <Button
                      variant={metronomeOn ? "primary" : "outline"}
                      size="xs"
                      onClick={() => setMetronomeOn((v) => !v)}
                    >
                      {metronomeOn ? "On" : "Off"}
                    </Button>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-line-subtle">
                    <span className="text-xs text-ink-muted">Tempo</span>
                    <div className="flex items-center gap-1.5">
                      <IconButton
                        variant="outline"
                        size="xs"
                        label="Decrease BPM"
                        onClick={() =>
                          onUpdateSettings({
                            metronomeBpm: Math.max(40, settings.metronomeBpm - 4),
                          })
                        }
                      >
                        <Minus className="w-3 h-3" strokeWidth={2} />
                      </IconButton>
                      <span className="text-xs font-mono tabular-nums text-ink-strong min-w-[3.5rem] text-center">
                        {settings.metronomeBpm} BPM
                      </span>
                      <IconButton
                        variant="outline"
                        size="xs"
                        label="Increase BPM"
                        onClick={() =>
                          onUpdateSettings({
                            metronomeBpm: Math.min(220, settings.metronomeBpm + 4),
                          })
                        }
                      >
                        <Plus className="w-3 h-3" strokeWidth={2} />
                      </IconButton>
                    </div>
                  </div>

                  {metronomeOn && (
                    <div
                      className="flex items-center justify-center gap-1.5 pt-1"
                      aria-hidden="true"
                    >
                      {Array.from({ length: beatsCount }).map((_, idx) => (
                        <span
                          key={idx}
                          className={`w-2 h-2 rounded-[var(--radius-xs)] transition-colors ${
                            idx === currentBeatIdx ? "bg-ink-strong" : "bg-line-strong"
                          }`}
                        />
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Piano & Sound Options Dropdown Menu */}
            <div ref={optionsMenuRef} className="relative">
              <button
                type="button"
                onClick={() => {
                  setOptionsMenuOpen((v) => !v);
                  setMetronomeMenuOpen(false);
                }}
                aria-expanded={optionsMenuOpen}
                className="h-9 px-3 flex items-center gap-2 text-xs font-medium bg-surface text-ink-secondary border border-line rounded-[var(--radius-lg)] hover:bg-hover hover:text-ink-strong transition-colors cursor-pointer whitespace-nowrap"
              >
                <SlidersHorizontal className="w-3.5 h-3.5" strokeWidth={1.75} />
                <span>Options</span>
              </button>

              {optionsMenuOpen && (
                <div className="absolute right-0 mt-2 w-80 max-w-[calc(100vw-2rem)] max-h-[75vh] overflow-y-auto z-40 p-4 bg-surface-glass backdrop-blur-md border border-line rounded-[var(--radius-xl)] space-y-4">
                  {/* Keyboard Mode */}
                  <div className="space-y-1.5">
                    <div className="text-xs font-medium text-ink-strong">
                      Keyboard Mode
                    </div>
                    <div className="grid grid-cols-2 gap-1 p-1 bg-subtle border border-line rounded-[var(--radius-lg)]">
                      {(
                        [
                          { value: "daw", label: "DAW / Synth" },
                          { value: "virtualpiano", label: "VirtualPiano" },
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => {
                            onPanicStop();
                            onUpdateSettings({ keyboardMode: opt.value });
                          }}
                          className={`py-1 text-xs rounded-[var(--radius-md)] transition-colors cursor-pointer whitespace-nowrap ${
                            settings.keyboardMode === opt.value
                              ? "bg-elevated text-ink-strong font-medium border border-line"
                              : "text-ink-muted hover:text-ink-strong border border-transparent"
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Key Labels */}
                  <div className="space-y-1.5 pt-3 border-t border-line-subtle">
                    <div className="text-xs font-medium text-ink-strong">
                      Key Labels
                    </div>
                    <div className="grid grid-cols-4 gap-1 p-1 bg-subtle border border-line rounded-[var(--radius-lg)]">
                      {LABEL_MODE_OPTIONS.map((opt) => (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => onUpdateSettings({ keyLabelMode: opt.value })}
                          className={`py-1 text-xs rounded-[var(--radius-md)] transition-colors cursor-pointer ${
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

                  {/* Octave Controls */}
                  <div className="space-y-2.5 pt-3 border-t border-line-subtle">
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-medium text-ink-strong">
                          Octaves Shown
                        </span>
                        <span className="text-2xs font-mono tabular-nums text-ink-subtle">
                          {octaveSpan} {octaveSpan === 1 ? "octave" : "octaves"}
                        </span>
                      </div>
                      <div className="grid grid-cols-7 gap-1 p-1 bg-subtle border border-line rounded-[var(--radius-lg)]">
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
                                startOctave: clampStartOctave(
                                  settings.startOctave,
                                  count
                                ),
                              })
                            }
                            className={`py-1 text-xs font-mono tabular-nums rounded-[var(--radius-md)] transition-colors cursor-pointer ${
                              octaveSpan === count
                                ? "bg-elevated text-ink-strong font-medium border border-line"
                                : "text-ink-muted hover:text-ink-strong border border-transparent"
                            }`}
                          >
                            {count}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-1">
                      <span className="text-xs text-ink-muted">Piano Range</span>
                      <div className="flex items-center gap-1">
                        <IconButton
                          variant="outline"
                          size="xs"
                          label="Shift visible keyboard down one octave"
                          disabled={settings.startOctave <= 1}
                          onClick={() => {
                            const next = Math.max(1, settings.startOctave - 1);
                            onUpdateSettings({ startOctave: next, qwertyOctave: next });
                          }}
                        >
                          <Minus className="w-3 h-3" strokeWidth={2} />
                        </IconButton>
                        <span className="text-xs font-mono tabular-nums text-ink-strong min-w-[3.75rem] text-center">
                          C{settings.startOctave}–C{settings.startOctave + octaveSpan}
                        </span>
                        <IconButton
                          variant="outline"
                          size="xs"
                          label="Shift visible keyboard up one octave"
                          disabled={settings.startOctave >= maxStartOctave}
                          onClick={() => {
                            const next = Math.min(maxStartOctave, settings.startOctave + 1);
                            onUpdateSettings({ startOctave: next, qwertyOctave: next });
                          }}
                        >
                          <Plus className="w-3 h-3" strokeWidth={2} />
                        </IconButton>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs text-ink-muted">Typing Octave</span>
                      <div className="flex items-center gap-1">
                        <IconButton
                          variant="outline"
                          size="xs"
                          label="Lower keyboard octave"
                          disabled={settings.qwertyOctave <= 1}
                          onClick={() =>
                            onUpdateSettings({
                              qwertyOctave: Math.max(1, settings.qwertyOctave - 1),
                            })
                          }
                        >
                          <Minus className="w-3 h-3" strokeWidth={2} />
                        </IconButton>
                        <span className="text-xs font-mono tabular-nums text-ink-strong min-w-[3.75rem] text-center">
                          C{settings.qwertyOctave}
                        </span>
                        <IconButton
                          variant="outline"
                          size="xs"
                          label="Raise keyboard octave"
                          disabled={settings.qwertyOctave >= maxTypingOctave}
                          onClick={() =>
                            onUpdateSettings({
                              qwertyOctave: Math.min(maxTypingOctave, settings.qwertyOctave + 1),
                            })
                          }
                        >
                          <Plus className="w-3 h-3" strokeWidth={2} />
                        </IconButton>
                      </div>
                    </div>
                  </div>

                  {/* Sound Presets */}
                  <div className="space-y-2 pt-3 border-t border-line-subtle">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-medium text-ink-strong">
                        Sound Preset
                      </span>
                      <div className="flex items-center gap-1">
                        <Button
                          variant="outline"
                          size="xs"
                          onClick={() => {
                            setPresetName("");
                            setOptionsMenuOpen(false);
                            setPresetModalOpen(true);
                          }}
                        >
                          <Save className="w-3 h-3" strokeWidth={1.75} />
                          <span>Save</span>
                        </Button>
                        {matchingPreset && !matchingPreset.builtIn && (
                          <IconButton
                            variant="outline"
                            size="xs"
                            label="Delete custom preset"
                            onClick={() => onDeletePreset(matchingPreset.id)}
                          >
                            <Trash2 className="w-3 h-3" strokeWidth={1.75} />
                          </IconButton>
                        )}
                      </div>
                    </div>
                    <SelectDropdown
                      value={matchingPreset ? matchingPreset.id : "__custom__"}
                      options={presetOptions}
                      onChange={(id) => {
                        const found = presets.find((p) => p.id === id);
                        if (found) onApplyPreset(found);
                      }}
                      label="Sound presets"
                      className="w-full"
                    />
                  </div>

                  {/* Collapsible Tone Shaping Sliders */}
                  <div className="pt-3 border-t border-line-subtle space-y-3">
                    <button
                      type="button"
                      onClick={() => setToneOpen((v) => !v)}
                      className="w-full flex items-center justify-between text-xs font-medium text-ink-strong cursor-pointer"
                    >
                      <span>Tone Shaping</span>
                      {toneOpen ? (
                        <ChevronDown className="w-3.5 h-3.5 text-ink-muted" />
                      ) : (
                        <ChevronRight className="w-3.5 h-3.5 text-ink-muted" />
                      )}
                    </button>

                    {toneOpen && (
                      <div className="space-y-3 pt-1">
                        <ToneSlider
                          id="tone-volume"
                          label="Volume"
                          valuePct={Math.round(settings.masterVolume * 100)}
                          onChange={(pct) =>
                            onUpdateSettings({ masterVolume: pct / 100 })
                          }
                        />
                        <ToneSlider
                          id="tone-reverb"
                          label="Room Reverb"
                          valuePct={Math.round(settings.reverbMix * 100)}
                          onChange={(pct) =>
                            onUpdateSettings({ reverbMix: pct / 100 })
                          }
                        />
                        <ToneSlider
                          id="tone-brightness"
                          label="Brightness"
                          valuePct={Math.round(settings.brightness * 100)}
                          onChange={(pct) =>
                            onUpdateSettings({ brightness: pct / 100 })
                          }
                        />
                        <ToneSlider
                          id="tone-attack"
                          label="Hammer Attack"
                          valuePct={Math.round(settings.attack * 100)}
                          onChange={(pct) =>
                            onUpdateSettings({ attack: pct / 100 })
                          }
                        />
                        <ToneSlider
                          id="tone-decay"
                          label="Sustain Tail"
                          valuePct={Math.round(settings.decay * 100)}
                          onChange={(pct) =>
                            onUpdateSettings({ decay: pct / 100 })
                          }
                        />
                        <ToneSlider
                          id="tone-detune"
                          label="Warm Detune"
                          valuePct={Math.round(settings.detune * 100)}
                          onChange={(pct) =>
                            onUpdateSettings({ detune: pct / 100 })
                          }
                        />
                        <ToneSlider
                          id="tone-stereo"
                          label="Stereo Width"
                          valuePct={Math.round(settings.stereoWidth * 100)}
                          onChange={(pct) =>
                            onUpdateSettings({ stereoWidth: pct / 100 })
                          }
                        />
                        <ToneSlider
                          id="tone-velocity"
                          label="Touch Velocity"
                          valuePct={Math.round(settings.velocity * 100)}
                          onChange={(pct) =>
                            onUpdateSettings({ velocity: Math.max(0.3, pct / 100) })
                          }
                        />
                        <Button
                          variant="outline"
                          size="xs"
                          onClick={resetSoundShaping}
                          className="w-full"
                        >
                          <RotateCcw className="w-3 h-3" strokeWidth={1.75} />
                          <span>Reset Tone</span>
                        </Button>
                      </div>
                    )}
                  </div>

                  {/* Focus Mode & Panic Stop */}
                  <div className="pt-3 border-t border-line-subtle space-y-2">
                    <Button
                      variant="outline"
                      size="xs"
                      onClick={() => {
                        setOptionsMenuOpen(false);
                        onEnterFocusMode();
                      }}
                      className="w-full"
                    >
                      <Maximize2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                      <span>Focus Mode (Alt+F)</span>
                    </Button>
                    <Button
                      variant="outline"
                      size="xs"
                      onClick={() => {
                        onPanicStop();
                        setOptionsMenuOpen(false);
                      }}
                      className="w-full"
                    >
                      <VolumeX className="w-3.5 h-3.5" strokeWidth={1.75} />
                      <span>Silence All Notes (Esc)</span>
                    </Button>
                  </div>
                </div>
              )}
            </div>

            {hasUnsavedRecording && (
              <>
                <Button variant="outline" size="sm" onClick={onDiscardRecording}>
                  Discard
                </Button>
                <Button variant="primary" size="sm" onClick={openSaveModal}>
                  <Save className="w-3.5 h-3.5" strokeWidth={1.75} />
                  <span>Save Take</span>
                </Button>
              </>
            )}

            <Button
              variant={isRecording ? "danger" : "primary"}
              size="sm"
              onClick={onToggleRecording}
            >
              {isRecording ? (
                <>
                  <Square className="w-3.5 h-3.5 fill-current" strokeWidth={1.75} />
                  <span className="font-mono tabular-nums">
                    Stop {formatTimer(recordingElapsedMs)}
                  </span>
                </>
              ) : (
                <>
                  <Circle className="w-3.5 h-3.5 fill-current" strokeWidth={1.75} />
                  <span>Record</span>
                </>
              )}
            </Button>
          </div>
        </div>

        {/* Interactive Piano Keyboard */}
        <div className="rounded-b-[var(--radius-xl)] overflow-hidden">
          <PianoKeyboard
            keys={keys}
            activeNotes={activeNotes}
            sustainedNotes={sustainedNotes}
            qwertyOctave={settings.qwertyOctave}
            keyboardMode={settings.keyboardMode}
            labelMode={settings.keyLabelMode}
            onNoteOn={onNoteOn}
            onNoteOff={onNoteOff}
            heightClass="h-64 sm:h-72 md:h-80"
          />
        </div>
      </section>

      {/* Save Recording Modal */}
      <Modal
        open={saveModalOpen}
        onClose={() => setSaveModalOpen(false)}
        title="Save Recording"
      >
        <form onSubmit={handleConfirmSave} className="space-y-4">
          <div>
            <label
              htmlFor="take-title"
              className="block text-xs font-medium text-ink-muted mb-1.5"
            >
              Title
            </label>
            <input
              id="take-title"
              type="text"
              value={takeTitle}
              onChange={(e) => setTakeTitle(e.target.value)}
              placeholder="e.g. Late Night Improvisation"
              autoFocus
              className="w-full h-10 px-3 text-sm bg-subtle border border-line rounded-[var(--radius-lg)] text-ink placeholder:text-ink-faint focus:outline-none focus:border-line-focus"
            />
          </div>

          <div className="flex items-center justify-between text-xs text-ink-subtle font-mono tabular-nums">
            <span>
              {recordedEvents.filter((ev) => ev.type === "noteon").length} notes
            </span>
            <span>{formatTimer(recordingElapsedMs)}</span>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setSaveModalOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" variant="primary">
              Save
            </Button>
          </div>
        </form>
      </Modal>

      {/* Save Sound Preset Modal */}
      <Modal
        open={presetModalOpen}
        onClose={() => setPresetModalOpen(false)}
        title="Save Sound Preset"
      >
        <form onSubmit={handleConfirmPresetSave} className="space-y-4">
          <div>
            <label
              htmlFor="preset-name"
              className="block text-xs font-medium text-ink-muted mb-1.5"
            >
              Preset Name
            </label>
            <input
              id="preset-name"
              type="text"
              value={presetName}
              onChange={(e) => setPresetName(e.target.value)}
              placeholder="e.g. Soft Felt Study"
              autoFocus
              className="w-full h-10 px-3 text-sm bg-subtle border border-line rounded-[var(--radius-lg)] text-ink placeholder:text-ink-faint focus:outline-none focus:border-line-focus"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setPresetModalOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" variant="primary">
              Save Preset
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
