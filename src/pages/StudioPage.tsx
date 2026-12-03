import { useEffect, useMemo, useState } from "react";
import {
  ChevronDown,
  ChevronUp,
  Circle,
  Maximize2,
  Minus,
  Plus,
  RotateCcw,
  Save,
  Sliders,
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
import { DEFAULT_SETTINGS, VOICE_PRESETS, midiToNoteName } from "../lib/constants";
import { detectChord } from "../lib/musicTheory";
import { pianoEngine } from "../audio/pianoEngine";
import { PageHeading } from "../components/layout/PageHeading";
import { Button } from "../components/ui/Button";
import { IconButton } from "../components/ui/IconButton";
import { Modal } from "../components/ui/Modal";
import { SelectDropdown, type SelectOption } from "../components/ui/SelectDropdown";
import { PianoKeyboard } from "../components/piano/PianoKeyboard";
import { WaveformVisualizer } from "../components/piano/WaveformVisualizer";

interface StudioPageProps {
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
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <label htmlFor={id} className="text-xs font-medium text-ink-muted">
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

export function StudioPage({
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
}: StudioPageProps) {
  const [metronomeOn, setMetronomeOn] = useState(false);
  const [currentBeatIdx, setCurrentBeatIdx] = useState(0);
  const [saveModalOpen, setSaveModalOpen] = useState(false);
  const [takeTitle, setTakeTitle] = useState("");
  const [soundPanelOpen, setSoundPanelOpen] = useState(true);

  const [presetModalOpen, setPresetModalOpen] = useState(false);
  const [presetName, setPresetName] = useState("");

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
        hint: "Unsaved adjustments",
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

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      {/* Page Header */}
      <PageHeading
        title="Studio"
        subtitle="Full-range polyphonic synthesizer with live chord detection, tone presets, and recording."
        sidebarCollapsed={sidebarCollapsed}
        onExpandSidebar={onExpandSidebar}
        actions={
          <>
            <Button
              variant="outline"
              size="sm"
              onClick={onEnterFocusMode}
              title="Keyboard-only Focus Mode (Alt+F)"
            >
              <Maximize2 className="w-3.5 h-3.5" strokeWidth={1.75} />
              <span>Focus</span>
            </Button>

            <IconButton
              variant="outline"
              size="md"
              label="Silence all active notes (Esc)"
              onClick={onPanicStop}
            >
              <VolumeX className="w-4 h-4" strokeWidth={1.75} />
            </IconButton>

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
              variant={isRecording ? "danger" : "secondary"}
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
          </>
        }
      />

      {/* Main Instrument Console Card */}
      <section className="bg-surface border border-line rounded-[var(--radius-xl)] overflow-hidden">
        {/* Top Console Toolbar */}
        <div className="px-4 sm:px-5 py-3 border-b border-line flex flex-wrap items-center justify-between gap-3">
          {/* Left: Voice + View Octave + QWERTY Octave */}
          <div className="flex flex-wrap items-center gap-2.5">
            <SelectDropdown
              value={settings.voice}
              options={VOICE_OPTIONS}
              onChange={(voice) => onUpdateSettings({ voice })}
              label="Instrument voice"
              className="w-44"
            />

            <div className="flex items-center gap-1 px-2.5 py-1 bg-subtle border border-line rounded-[var(--radius-lg)]">
              <span className="text-2xs text-ink-subtle whitespace-nowrap">View</span>
              <IconButton
                variant="ghost"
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
              <span className="text-xs font-mono tabular-nums font-medium text-ink-strong min-w-[3.75rem] text-center">
                C{settings.startOctave}–C{settings.startOctave + 4}
              </span>
              <IconButton
                variant="ghost"
                size="xs"
                label="Shift visible keyboard up one octave"
                disabled={settings.startOctave >= 4}
                onClick={() => {
                  const next = Math.min(4, settings.startOctave + 1);
                  onUpdateSettings({ startOctave: next, qwertyOctave: next });
                }}
              >
                <Plus className="w-3 h-3" strokeWidth={2} />
              </IconButton>
            </div>

            <div className="flex items-center gap-1 px-2.5 py-1 bg-subtle border border-line rounded-[var(--radius-lg)]">
              <span className="text-2xs text-ink-subtle whitespace-nowrap">Keys</span>
              <IconButton
                variant="ghost"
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
              <span className="text-xs font-mono tabular-nums font-medium text-ink-strong min-w-[2rem] text-center">
                C{settings.qwertyOctave}
              </span>
              <IconButton
                variant="ghost"
                size="xs"
                label="Raise keyboard octave"
                disabled={settings.qwertyOctave >= 5}
                onClick={() =>
                  onUpdateSettings({
                    qwertyOctave: Math.min(5, settings.qwertyOctave + 1),
                  })
                }
              >
                <Plus className="w-3 h-3" strokeWidth={2} />
              </IconButton>
            </div>
          </div>

          {/* Right: Sustain Pedal + Metronome */}
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={onToggleSustain}
              aria-pressed={sustainDown}
              title="Damper pedal: holds released notes ringing until lifted (Space)"
              className={`h-9 px-3 flex items-center gap-2 text-xs font-medium rounded-[var(--radius-lg)] border transition-colors cursor-pointer whitespace-nowrap ${
                sustainDown
                  ? "bg-accent text-accent-fg border-transparent"
                  : "bg-surface text-ink-secondary border-line hover:bg-hover hover:text-ink-strong"
              }`}
            >
              <span>Sustain</span>
              <kbd
                className={`px-1.5 py-0.5 text-[10px] font-mono leading-none rounded-[var(--radius-xs)] border ${
                  sustainDown
                    ? "border-current/30 opacity-85"
                    : "border-line-strong bg-subtle text-ink-muted"
                }`}
              >
                Space
              </kbd>
            </button>

            <div className="flex items-center gap-1.5 px-2.5 h-9 bg-subtle border border-line rounded-[var(--radius-lg)]">
              <button
                type="button"
                onClick={() => setMetronomeOn((v) => !v)}
                className={`px-2 py-1 text-xs font-medium rounded-[var(--radius-md)] transition-colors cursor-pointer whitespace-nowrap ${
                  metronomeOn
                    ? "bg-accent text-accent-fg"
                    : "text-ink-secondary hover:text-ink-strong"
                }`}
              >
                {metronomeOn ? "Metronome On" : "Metronome"}
              </button>

              <IconButton
                variant="ghost"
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
              <span className="text-xs font-mono tabular-nums text-ink-strong min-w-[3.4rem] text-center">
                {settings.metronomeBpm} BPM
              </span>
              <IconButton
                variant="ghost"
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

              {metronomeOn && (
                <div className="hidden sm:flex items-center gap-1 pl-1" aria-hidden="true">
                  {Array.from({ length: beatsCount }).map((_, idx) => (
                    <span
                      key={idx}
                      className={`w-1.5 h-1.5 rounded-[var(--radius-xs)] transition-colors ${
                        idx === currentBeatIdx ? "bg-ink-strong" : "bg-line-strong"
                      }`}
                    />
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Live Readout + Chord Detector + Rolling Waveform */}
        <div className="px-5 py-4 bg-subtle-soft border-b border-line grid grid-cols-1 md:grid-cols-3 gap-4 items-center">
          <div className="min-w-0">
            <div className="text-2xs text-ink-subtle">Active Notes</div>
            <div className="mt-1 h-6 flex items-center text-sm font-mono tabular-nums text-ink-strong truncate">
              {sortedActiveMidis.length > 0 ? (
                sortedActiveMidis.map((m) => midiToNoteName(m)).join(" · ")
              ) : (
                <span className="text-ink-faint font-sans text-xs">
                  Press keys Z–/ (Shift +1 oct) or click piano
                </span>
              )}
            </div>
          </div>

          <div className="min-w-0">
            <div className="text-2xs text-ink-subtle">Detected Harmony</div>
            <div className="mt-1 h-6 flex items-baseline gap-2.5 truncate">
              {detectedChord ? (
                <>
                  <span className="font-display text-lg font-semibold tracking-tight text-ink-strong">
                    {detectedChord.symbol}
                  </span>
                  <span className="text-xs text-ink-subtle truncate">
                    {detectedChord.fullName}
                  </span>
                </>
              ) : (
                <span className="text-xs text-ink-faint">
                  {sortedActiveMidis.length === 1
                    ? `${midiToNoteName(sortedActiveMidis[0])} single tone`
                    : "Play 2+ notes to analyze"}
                </span>
              )}
            </div>
          </div>

          <div className="min-w-0">
            <WaveformVisualizer activeCount={sortedActiveMidis.length} />
          </div>
        </div>

        {/* Interactive Full 4-Octave Piano Keyboard */}
        <PianoKeyboard
          keys={keys}
          activeNotes={activeNotes}
          sustainedNotes={sustainedNotes}
          qwertyOctave={settings.qwertyOctave}
          labelMode={settings.keyLabelMode}
          onNoteOn={onNoteOn}
          onNoteOff={onNoteOff}
          heightClass="h-56 sm:h-64 md:h-72"
        />
      </section>

      {/* Sound & Tone Controls with Presets & Hide Toggle */}
      <section className="bg-surface border border-line rounded-[var(--radius-xl)] overflow-hidden">
        <div
          className={`px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 ${
            soundPanelOpen ? "border-b border-line" : ""
          }`}
        >
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2 text-sm font-display font-semibold text-ink-strong">
              <Sliders className="w-4 h-4 text-ink-muted" strokeWidth={1.75} />
              <span>Sound & Tone Controls</span>
            </div>

            <div className="flex items-center gap-1.5">
              <SelectDropdown
                value={matchingPreset ? matchingPreset.id : "__custom__"}
                options={presetOptions}
                onChange={(id) => {
                  const found = presets.find((p) => p.id === id);
                  if (found) onApplyPreset(found);
                }}
                label="Sound presets"
                className="w-48"
              />

              <Button
                variant="outline"
                size="xs"
                onClick={() => {
                  setPresetName("");
                  setPresetModalOpen(true);
                }}
              >
                <Save className="w-3 h-3" strokeWidth={1.75} />
                <span>Save Preset</span>
              </Button>

              {matchingPreset && !matchingPreset.builtIn && (
                <IconButton
                  variant="outline"
                  size="sm"
                  label="Delete custom preset"
                  onClick={() => onDeletePreset(matchingPreset.id)}
                >
                  <Trash2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                </IconButton>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex items-center p-0.5 bg-subtle border border-line rounded-[var(--radius-lg)]">
              {LABEL_MODE_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => onUpdateSettings({ keyLabelMode: opt.value })}
                  className={`px-2.5 py-1 text-xs rounded-[var(--radius-md)] transition-colors cursor-pointer ${
                    settings.keyLabelMode === opt.value
                      ? "bg-elevated text-ink-strong font-medium border border-line"
                      : "text-ink-muted hover:text-ink-strong border border-transparent"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {soundPanelOpen && (
              <Button variant="outline" size="xs" onClick={resetSoundShaping}>
                <RotateCcw className="w-3 h-3" strokeWidth={1.75} />
                <span>Reset</span>
              </Button>
            )}

            <Button
              variant="outline"
              size="xs"
              onClick={() => setSoundPanelOpen((v) => !v)}
              aria-expanded={soundPanelOpen}
            >
              {soundPanelOpen ? (
                <>
                  <ChevronUp className="w-3.5 h-3.5" strokeWidth={1.75} />
                  <span>Hide</span>
                </>
              ) : (
                <>
                  <ChevronDown className="w-3.5 h-3.5" strokeWidth={1.75} />
                  <span>Show</span>
                </>
              )}
            </Button>
          </div>
        </div>

        {soundPanelOpen && (
          <div className="p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-x-6 gap-y-5">
            <ToneSlider
              id="tone-brightness"
              label="Brightness / Lid"
              valuePct={Math.round(settings.brightness * 100)}
              onChange={(pct) => onUpdateSettings({ brightness: pct / 100 })}
            />
            <ToneSlider
              id="tone-attack"
              label="Hammer Attack"
              valuePct={Math.round(settings.attack * 100)}
              onChange={(pct) => onUpdateSettings({ attack: pct / 100 })}
            />
            <ToneSlider
              id="tone-decay"
              label="Decay / Release Tail"
              valuePct={Math.round(settings.decay * 100)}
              onChange={(pct) => onUpdateSettings({ decay: pct / 100 })}
            />
            <ToneSlider
              id="tone-detune"
              label="Unison Detune"
              valuePct={Math.round(settings.detune * 100)}
              onChange={(pct) => onUpdateSettings({ detune: pct / 100 })}
            />
            <ToneSlider
              id="tone-velocity"
              label="Touch Velocity"
              valuePct={Math.round(settings.velocity * 100)}
              onChange={(pct) =>
                onUpdateSettings({ velocity: Math.max(0.3, pct / 100) })
              }
            />
            <ToneSlider
              id="tone-reverb"
              label="Room Reverb"
              valuePct={Math.round(settings.reverbMix * 100)}
              onChange={(pct) => onUpdateSettings({ reverbMix: pct / 100 })}
            />
            <ToneSlider
              id="tone-stereo"
              label="Stereo Width"
              valuePct={Math.round(settings.stereoWidth * 100)}
              onChange={(pct) => onUpdateSettings({ stereoWidth: pct / 100 })}
            />
            <ToneSlider
              id="tone-volume"
              label="Master Volume"
              valuePct={Math.round(settings.masterVolume * 100)}
              onChange={(pct) => onUpdateSettings({ masterVolume: pct / 100 })}
            />
          </div>
        )}
      </section>

      {/* Save Recording Modal */}
      <Modal
        open={saveModalOpen}
        onClose={() => setSaveModalOpen(false)}
        title="Save Recording"
        subtitle="Store this performance in your local Recordings library."
      >
        <form onSubmit={handleConfirmSave} className="space-y-4">
          <div>
            <label
              htmlFor="take-title"
              className="block text-xs font-medium text-ink-muted mb-1.5"
            >
              Take Title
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
              Save Recording
            </Button>
          </div>
        </form>
      </Modal>

      {/* Save Sound Preset Modal */}
      <Modal
        open={presetModalOpen}
        onClose={() => setPresetModalOpen(false)}
        title="Save Sound Preset"
        subtitle="Save the current voice and tone shaping sliders for quick recall."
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
