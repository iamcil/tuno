import { useEffect, useMemo, useRef, useState } from "react";
import {
  AudioLines,
  Check,
  ChevronDown,
  Circle,
  Clock,
  Keyboard,
  Maximize2,
  Minus,
  PanelLeftOpen,
  Piano,
  Plus,
  RotateCcw,
  Save,
  SlidersHorizontal,
  Sparkles,
  Square,
  Trash2,
  VolumeX,
  X,
} from "lucide-react";
import type {
  AppSettings,
  KeyLabelMode,
  PianoKeyInfo,
  RecordedEvent,
  SoundPreset,
} from "../types/piano";
import {
  MAX_OCTAVE_COUNT,
  MIN_OCTAVE_COUNT,
  VOICE_PRESETS,
  clampStartOctave,
  getDefaultStyleForVoice,
  midiToNoteName,
} from "../lib/constants";
import { detectChord } from "../lib/musicTheory";
import { pianoEngine } from "../audio/pianoEngine";
import { Button } from "../components/ui/Button";
import { IconButton } from "../components/ui/IconButton";
import { Modal } from "../components/ui/Modal";
import { PianoKeyboard } from "../components/piano/PianoKeyboard";
import type { UseWebMidiResult } from "../lib/useWebMidi";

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
  midi: UseWebMidiResult;
}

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

function toneMatchesStyle(settings: AppSettings, preset: SoundPreset): boolean {
  const t = preset.tone;
  return (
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
  midi,
}: PlayPageProps) {
  const [metronomeOn, setMetronomeOn] = useState(false);
  const [currentBeatIdx, setCurrentBeatIdx] = useState(0);
  const [instrumentMenuOpen, setInstrumentMenuOpen] = useState(false);
  const [styleMenuOpen, setStyleMenuOpen] = useState(false);
  const [metronomeMenuOpen, setMetronomeMenuOpen] = useState(false);
  const [toneMenuOpen, setToneMenuOpen] = useState(false);
  const [keyboardMenuOpen, setKeyboardMenuOpen] = useState(false);

  const [saveModalOpen, setSaveModalOpen] = useState(false);
  const [takeTitle, setTakeTitle] = useState("");
  const [presetModalOpen, setPresetModalOpen] = useState(false);
  const [presetName, setPresetName] = useState("");

  const instrumentMenuRef = useRef<HTMLDivElement>(null);
  const styleMenuRef = useRef<HTMLDivElement>(null);
  const metronomeMenuRef = useRef<HTMLDivElement>(null);
  const toneMenuRef = useRef<HTMLDivElement>(null);
  const keyboardMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (
      !instrumentMenuOpen &&
      !styleMenuOpen &&
      !metronomeMenuOpen &&
      !toneMenuOpen &&
      !keyboardMenuOpen
    ) {
      return;
    }
    const handleOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        instrumentMenuOpen &&
        instrumentMenuRef.current &&
        !instrumentMenuRef.current.contains(target)
      ) {
        setInstrumentMenuOpen(false);
      }
      if (
        styleMenuOpen &&
        styleMenuRef.current &&
        !styleMenuRef.current.contains(target)
      ) {
        setStyleMenuOpen(false);
      }
      if (
        metronomeMenuOpen &&
        metronomeMenuRef.current &&
        !metronomeMenuRef.current.contains(target)
      ) {
        setMetronomeMenuOpen(false);
      }
      if (
        toneMenuOpen &&
        toneMenuRef.current &&
        !toneMenuRef.current.contains(target)
      ) {
        setToneMenuOpen(false);
      }
      if (
        keyboardMenuOpen &&
        keyboardMenuRef.current &&
        !keyboardMenuRef.current.contains(target)
      ) {
        setKeyboardMenuOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setInstrumentMenuOpen(false);
        setStyleMenuOpen(false);
        setMetronomeMenuOpen(false);
        setToneMenuOpen(false);
        setKeyboardMenuOpen(false);
      }
    };
    window.addEventListener("mousedown", handleOutside);
    window.addEventListener("keydown", handleEsc);
    return () => {
      window.removeEventListener("mousedown", handleOutside);
      window.removeEventListener("keydown", handleEsc);
    };
  }, [
    instrumentMenuOpen,
    styleMenuOpen,
    metronomeMenuOpen,
    toneMenuOpen,
    keyboardMenuOpen,
  ]);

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

  const activeVoice = useMemo(
    () =>
      VOICE_PRESETS.find((v) => v.id === settings.voice) ?? VOICE_PRESETS[0],
    [settings.voice]
  );

  const instrumentGroups = useMemo(() => {
    const groups = new Map<string, typeof VOICE_PRESETS>();
    for (const v of VOICE_PRESETS) {
      const list = groups.get(v.category) ?? [];
      list.push(v);
      groups.set(v.category, list);
    }
    return Array.from(groups.entries()).map(([category, items]) => ({
      category,
      items,
    }));
  }, []);

  const visibleStyles = useMemo(() => {
    const specific = presets.filter((p) => p.forVoice === settings.voice);
    const universal = presets.filter((p) => p.builtIn && !p.forVoice);
    const saved = presets.filter((p) => !p.builtIn);
    return { specific, universal, saved };
  }, [presets, settings.voice]);

  const matchingStyle = useMemo(() => {
    const specificMatch = visibleStyles.specific.find((p) =>
      toneMatchesStyle(settings, p)
    );
    if (specificMatch) return specificMatch;
    const savedMatch = visibleStyles.saved.find((p) =>
      toneMatchesStyle(settings, p)
    );
    if (savedMatch) return savedMatch;
    return (
      visibleStyles.universal.find((p) => toneMatchesStyle(settings, p)) ?? null
    );
  }, [visibleStyles, settings]);

  const styleGroups = useMemo(() => {
    const groups: Array<{ category: string; items: SoundPreset[] }> = [];
    if (visibleStyles.specific.length > 0) {
      groups.push({
        category: `${activeVoice.name} Styles`,
        items: visibleStyles.specific,
      });
    }
    if (visibleStyles.universal.length > 0) {
      groups.push({
        category: "Universal Styles",
        items: visibleStyles.universal,
      });
    }
    if (visibleStyles.saved.length > 0) {
      groups.push({
        category: "Saved",
        items: visibleStyles.saved,
      });
    }
    return groups;
  }, [visibleStyles, activeVoice.name]);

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
    onSavePreset(presetName.trim() || "Custom Style");
    setPresetModalOpen(false);
    setPresetName("");
  };

  const resetSoundShaping = () => {
    const def = getDefaultStyleForVoice(settings.voice).tone;
    onUpdateSettings({
      masterVolume: def.masterVolume,
      reverbMix: def.reverbMix,
      velocity: def.velocity,
      brightness: def.brightness,
      attack: def.attack,
      decay: def.decay,
      detune: def.detune,
      stereoWidth: def.stereoWidth,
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
          {/* Left: Sidebar Expand + Instrument + Style + Live Notes */}
          <div className="flex flex-wrap items-center gap-2 min-w-0">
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

            {/* Instrument Dropdown */}
            <div ref={instrumentMenuRef} className="relative">
              <button
                type="button"
                aria-label="Select instrument"
                aria-expanded={instrumentMenuOpen}
                onClick={() => {
                  setInstrumentMenuOpen((v) => !v);
                  setStyleMenuOpen(false);
                  setToneMenuOpen(false);
                  setKeyboardMenuOpen(false);
                  setMetronomeMenuOpen(false);
                }}
                className="appearance-none h-9 px-3 min-w-[10.5rem] max-w-[14rem] flex items-center justify-between gap-2 text-xs font-medium bg-surface text-ink-strong ring-1 ring-inset ring-line rounded-[var(--radius-md)] hover:bg-hover hover:ring-line-strong transition-colors cursor-pointer"
              >
                <span className="flex items-center gap-2 min-w-0">
                  <Piano
                    className="w-3.5 h-3.5 text-ink-muted shrink-0"
                    strokeWidth={1.75}
                  />
                  <span className="truncate">{activeVoice.name}</span>
                </span>
                <ChevronDown
                  className="w-3.5 h-3.5 text-ink-muted shrink-0"
                  strokeWidth={1.75}
                />
              </button>

              {instrumentMenuOpen && (
                <div className="absolute left-0 mt-2 w-76 max-w-[calc(100vw-2rem)] max-h-[25rem] overflow-y-auto z-40 p-3 bg-surface-glass backdrop-blur-md border border-line rounded-[var(--radius-xl)] space-y-3">
                  {instrumentGroups.map((group) => (
                    <div key={group.category} className="space-y-1">
                      <div className="px-2 text-[11px] font-medium uppercase tracking-wider text-ink-subtle">
                        {group.category}
                      </div>
                      <div className="space-y-0.5">
                        {group.items.map((voice) => {
                          const active = settings.voice === voice.id;
                          return (
                            <button
                              key={voice.id}
                              type="button"
                              onClick={() => {
                                onUpdateSettings({ voice: voice.id });
                                setInstrumentMenuOpen(false);
                              }}
                              className={`w-full px-2.5 py-1.5 flex items-center justify-between gap-2 text-left rounded-[var(--radius-md)] transition-colors cursor-pointer ${
                                active ? "bg-hover-strong" : "hover:bg-hover"
                              }`}
                            >
                              <span className="min-w-0">
                                <span className="block text-xs font-medium text-ink-strong truncate">
                                  {voice.name}
                                </span>
                                <span className="block text-[11px] text-ink-subtle truncate">
                                  {voice.subtitle}
                                </span>
                              </span>
                              {active && (
                                <Check
                                  className="w-3.5 h-3.5 text-ink-strong shrink-0"
                                  strokeWidth={2}
                                />
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Style Dropdown */}
            <div ref={styleMenuRef} className="relative">
              <button
                type="button"
                aria-label="Select sound style"
                aria-expanded={styleMenuOpen}
                onClick={() => {
                  setStyleMenuOpen((v) => !v);
                  setInstrumentMenuOpen(false);
                  setToneMenuOpen(false);
                  setKeyboardMenuOpen(false);
                  setMetronomeMenuOpen(false);
                }}
                className="appearance-none h-9 px-3 min-w-[9.5rem] max-w-[13rem] flex items-center justify-between gap-2 text-xs font-medium bg-surface text-ink-strong ring-1 ring-inset ring-line rounded-[var(--radius-md)] hover:bg-hover hover:ring-line-strong transition-colors cursor-pointer"
              >
                <span className="flex items-center gap-2 min-w-0">
                  <Sparkles
                    className="w-3.5 h-3.5 text-ink-muted shrink-0"
                    strokeWidth={1.75}
                  />
                  <span className="truncate">
                    {matchingStyle ? matchingStyle.name : "Custom Style"}
                  </span>
                </span>
                <ChevronDown
                  className="w-3.5 h-3.5 text-ink-muted shrink-0"
                  strokeWidth={1.75}
                />
              </button>

              {styleMenuOpen && (
                <div className="absolute left-0 mt-2 w-72 max-w-[calc(100vw-2rem)] max-h-[24rem] overflow-y-auto z-40 p-3 bg-surface-glass backdrop-blur-md border border-line rounded-[var(--radius-xl)] space-y-3">
                  {styleGroups.map((group) => (
                    <div key={group.category} className="space-y-1">
                      <div className="px-1.5 text-[11px] font-medium uppercase tracking-wider text-ink-subtle truncate">
                        {group.category}
                      </div>
                      <div className="space-y-0.5">
                        {group.items.map((preset) => {
                          const active = matchingStyle?.id === preset.id;
                          return (
                            <div
                              key={preset.id}
                              className={`flex items-center rounded-[var(--radius-md)] transition-colors ${
                                active ? "bg-hover-strong" : "hover:bg-hover"
                              }`}
                            >
                              <button
                                type="button"
                                onClick={() => {
                                  onApplyPreset(preset);
                                  setStyleMenuOpen(false);
                                }}
                                className="flex-1 min-w-0 px-2.5 py-1.5 flex items-center justify-between gap-2 text-left cursor-pointer"
                              >
                                <span className="text-xs font-medium text-ink-strong truncate">
                                  {preset.name}
                                </span>
                                {active && (
                                  <Check
                                    className="w-3.5 h-3.5 text-ink-strong shrink-0"
                                    strokeWidth={2}
                                  />
                                )}
                              </button>
                              {!preset.builtIn && (
                                <button
                                  type="button"
                                  aria-label={`Delete ${preset.name}`}
                                  onClick={() => onDeletePreset(preset.id)}
                                  className="p-1.5 mr-1 text-ink-faint hover:text-danger-text transition-colors cursor-pointer shrink-0"
                                >
                                  <Trash2 className="w-3 h-3" strokeWidth={1.75} />
                                </button>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {sortedActiveMidis.length > 0 && (
              <div className="hidden lg:flex items-center gap-2 pl-1 text-xs text-ink-subtle min-w-0">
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
              </div>
            )}
          </div>

          {/* Right: Tone Shaping, Keyboard, Metronome, Focus, Silence, Sustain, Record */}
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {/* Tone Shaping Popover */}
            <div ref={toneMenuRef} className="relative group">
              <button
                type="button"
                aria-label="Tone Shaping"
                onClick={() => {
                  setToneMenuOpen((v) => !v);
                  setInstrumentMenuOpen(false);
                  setStyleMenuOpen(false);
                  setKeyboardMenuOpen(false);
                  setMetronomeMenuOpen(false);
                }}
                aria-expanded={toneMenuOpen}
                className={`appearance-none w-9 h-9 flex items-center justify-center rounded-[var(--radius-md)] transition-colors cursor-pointer ${
                  toneMenuOpen
                    ? "bg-accent text-accent-fg"
                    : "bg-surface text-ink-secondary ring-1 ring-inset ring-line hover:bg-hover hover:text-ink-strong"
                }`}
              >
                <SlidersHorizontal className="w-4 h-4" strokeWidth={1.75} />
              </button>

              {!toneMenuOpen && (
                <span
                  role="tooltip"
                  className="pointer-events-none absolute bottom-full left-1/2 -translate-x-1/2 mb-2 px-2 py-1 text-[11px] font-medium whitespace-nowrap rounded-[var(--radius-md)] bg-elevated text-ink-strong border border-line opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity z-50"
                >
                  Tone Shaping
                </span>
              )}

              {toneMenuOpen && (
                <div className="absolute right-0 mt-2 w-[23rem] sm:w-[25rem] max-w-[calc(100vw-2rem)] z-40 p-4 bg-surface-glass backdrop-blur-md border border-line rounded-[var(--radius-xl)] space-y-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-ink-strong">
                      Tone Shaping
                    </span>
                    <div className="flex items-center gap-1.5">
                      <Button
                        variant="outline"
                        size="xs"
                        onClick={() => {
                          setPresetName("");
                          setToneMenuOpen(false);
                          setPresetModalOpen(true);
                        }}
                      >
                        <Save className="w-3 h-3" strokeWidth={1.75} />
                        <span>Save Style</span>
                      </Button>
                      <Button
                        variant="outline"
                        size="xs"
                        onClick={resetSoundShaping}
                      >
                        <RotateCcw className="w-3 h-3" strokeWidth={1.75} />
                        <span>Reset</span>
                      </Button>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-x-4 gap-y-3 pt-2.5 border-t border-line-subtle">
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
                  </div>
                </div>
              )}
            </div>

            {/* Keyboard & Octaves Popover */}
            <div ref={keyboardMenuRef} className="relative group">
              <button
                type="button"
                aria-label="Keyboard & Octaves"
                onClick={() => {
                  setKeyboardMenuOpen((v) => !v);
                  setInstrumentMenuOpen(false);
                  setStyleMenuOpen(false);
                  setToneMenuOpen(false);
                  setMetronomeMenuOpen(false);
                }}
                aria-expanded={keyboardMenuOpen}
                className={`appearance-none w-9 h-9 flex items-center justify-center rounded-[var(--radius-md)] transition-colors cursor-pointer ${
                  keyboardMenuOpen
                    ? "bg-accent text-accent-fg"
                    : "bg-surface text-ink-secondary ring-1 ring-inset ring-line hover:bg-hover hover:text-ink-strong"
                }`}
              >
                <Keyboard className="w-4 h-4" strokeWidth={1.75} />
              </button>

              {!keyboardMenuOpen && (
                <span
                  role="tooltip"
                  className="pointer-events-none absolute bottom-full left-1/2 -translate-x-1/2 mb-2 px-2 py-1 text-[11px] font-medium whitespace-nowrap rounded-[var(--radius-md)] bg-elevated text-ink-strong border border-line opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity z-50"
                >
                  Keyboard ({octaveSpan} Oct)
                </span>
              )}

              {keyboardMenuOpen && (
                <div className="absolute right-0 mt-2 w-80 max-w-[calc(100vw-2rem)] z-40 p-4 bg-surface-glass backdrop-blur-md border border-line rounded-[var(--radius-xl)] space-y-4">
                  {/* Octaves Shown */}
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
                              ? "bg-elevated text-ink-strong font-medium ring-1 ring-inset ring-line"
                              : "text-ink-muted hover:text-ink-strong"
                          }`}
                        >
                          {count}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Piano Range & Typing Octave */}
                  <div className="space-y-2.5 pt-3 border-t border-line-subtle">
                    <div className="flex items-center justify-between gap-2">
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

                  {/* Keyboard Mode */}
                  <div className="space-y-1.5 pt-3 border-t border-line-subtle">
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
                              ? "bg-elevated text-ink-strong font-medium ring-1 ring-inset ring-line"
                              : "text-ink-muted hover:text-ink-strong"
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
                              ? "bg-elevated text-ink-strong font-medium ring-1 ring-inset ring-line"
                              : "text-ink-muted hover:text-ink-strong"
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* MIDI Controller */}
                  {midi.supported && (
                    <div className="space-y-2 pt-3 border-t border-line-subtle">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-medium text-ink-strong">
                          MIDI Controller
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateSettings({ midiEnabled: !settings.midiEnabled })
                          }
                          className={`appearance-none px-2 py-0.5 text-[11px] font-medium rounded-[var(--radius-md)] transition-colors cursor-pointer ${
                            settings.midiEnabled
                              ? "bg-accent text-accent-fg"
                              : "bg-subtle text-ink-muted ring-1 ring-inset ring-line hover:text-ink-strong"
                          }`}
                        >
                          {settings.midiEnabled ? "On" : "Off"}
                        </button>
                      </div>

                      {settings.midiEnabled && (
                        <>
                          {midi.permissionDenied ? (
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[11px] text-ink-subtle">
                                Allow MIDI access to play hardware keys.
                              </span>
                              <Button
                                variant="outline"
                                size="xs"
                                onClick={() => void midi.requestAccess()}
                              >
                                Connect
                              </Button>
                            </div>
                          ) : (
                            <div className="flex items-center gap-1.5">
                              <select
                                aria-label="MIDI input device"
                                value={
                                  settings.midiInputId === "all" ||
                                  midi.devices.some((d) => d.id === settings.midiInputId)
                                    ? settings.midiInputId
                                    : "all"
                                }
                                onChange={(e) =>
                                  onUpdateSettings({ midiInputId: e.target.value })
                                }
                                className="flex-1 min-w-0 h-8 px-2 text-xs bg-subtle text-ink-strong ring-1 ring-inset ring-line rounded-[var(--radius-md)] focus:outline-none focus:ring-line-focus cursor-pointer"
                              >
                                <option value="all">
                                  {midi.devices.length > 0
                                    ? `All MIDI Inputs (${midi.devices.length})`
                                    : "All MIDI Inputs (None detected)"}
                                </option>
                                {midi.devices.map((device) => (
                                  <option key={device.id} value={device.id}>
                                    {device.name}
                                  </option>
                                ))}
                              </select>
                              <Button
                                variant="outline"
                                size="xs"
                                onClick={() => void midi.requestAccess()}
                                title="Scan for MIDI instruments"
                              >
                                Scan
                              </Button>
                            </div>
                          )}

                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs text-ink-muted">
                              Key Velocity
                            </span>
                            <div className="flex items-center p-0.5 bg-subtle ring-1 ring-inset ring-line rounded-[var(--radius-md)]">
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
                                    onUpdateSettings({
                                      midiVelocitySensitive: opt.value,
                                    })
                                  }
                                  className={`appearance-none px-2 py-0.5 text-[11px] rounded-[var(--radius-md)] transition-colors cursor-pointer ${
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
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Metronome Dropdown Menu */}
            <div ref={metronomeMenuRef} className="relative group">
              <button
                type="button"
                aria-label={
                  metronomeOn
                    ? `Metronome (${settings.metronomeBpm} BPM)`
                    : "Metronome"
                }
                onClick={() => {
                  setMetronomeMenuOpen((v) => !v);
                  setInstrumentMenuOpen(false);
                  setStyleMenuOpen(false);
                  setToneMenuOpen(false);
                  setKeyboardMenuOpen(false);
                }}
                aria-expanded={metronomeMenuOpen}
                className={`appearance-none w-9 h-9 flex items-center justify-center rounded-[var(--radius-md)] transition-colors cursor-pointer ${
                  metronomeOn
                    ? "bg-accent text-accent-fg"
                    : "bg-surface text-ink-secondary ring-1 ring-inset ring-line hover:bg-hover hover:text-ink-strong"
                }`}
              >
                <Clock className="w-4 h-4" strokeWidth={1.75} />
              </button>

              {!metronomeMenuOpen && (
                <span
                  role="tooltip"
                  className="pointer-events-none absolute bottom-full left-1/2 -translate-x-1/2 mb-2 px-2 py-1 text-[11px] font-medium font-mono tabular-nums whitespace-nowrap rounded-[var(--radius-md)] bg-elevated text-ink-strong border border-line opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity z-50"
                >
                  {metronomeOn ? `${settings.metronomeBpm} BPM` : "Metronome"}
                </span>
              )}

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

            {/* Focus Mode Button */}
            <div className="relative group">
              <button
                type="button"
                aria-label="Focus Mode (Alt+F)"
                onClick={() => {
                  setInstrumentMenuOpen(false);
                  setStyleMenuOpen(false);
                  setToneMenuOpen(false);
                  setKeyboardMenuOpen(false);
                  setMetronomeMenuOpen(false);
                  onEnterFocusMode();
                }}
                className="appearance-none w-9 h-9 flex items-center justify-center rounded-[var(--radius-md)] bg-surface text-ink-secondary ring-1 ring-inset ring-line hover:bg-hover hover:text-ink-strong transition-colors cursor-pointer"
              >
                <Maximize2 className="w-4 h-4" strokeWidth={1.75} />
              </button>
              <span
                role="tooltip"
                className="pointer-events-none absolute bottom-full left-1/2 -translate-x-1/2 mb-2 px-2 py-1 text-[11px] font-medium whitespace-nowrap rounded-[var(--radius-md)] bg-elevated text-ink-strong border border-line opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity z-50"
              >
                Focus Mode
              </span>
            </div>

            {/* Silence All Notes Button */}
            <div className="relative group">
              <button
                type="button"
                aria-label="Silence All Notes (Esc)"
                onClick={onPanicStop}
                className="appearance-none w-9 h-9 flex items-center justify-center rounded-[var(--radius-md)] bg-surface text-ink-secondary ring-1 ring-inset ring-line hover:bg-hover hover:text-ink-strong transition-colors cursor-pointer"
              >
                <VolumeX className="w-4 h-4" strokeWidth={1.75} />
              </button>
              <span
                role="tooltip"
                className="pointer-events-none absolute bottom-full left-1/2 -translate-x-1/2 mb-2 px-2 py-1 text-[11px] font-medium whitespace-nowrap rounded-[var(--radius-md)] bg-elevated text-ink-strong border border-line opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity z-50"
              >
                Silence All
              </span>
            </div>

            {hasUnsavedRecording && (
              <>
                <Button variant="outline" size="sm" onClick={onDiscardRecording}>
                  <X className="w-3.5 h-3.5" strokeWidth={1.75} />
                  <span>Discard</span>
                </Button>
                <Button variant="primary" size="sm" onClick={openSaveModal}>
                  <Save className="w-3.5 h-3.5" strokeWidth={1.75} />
                  <span>Save Take</span>
                </Button>
              </>
            )}

            {/* Sustain Pedal Toggle (immediately left of Record, icon-only) */}
            <div className="relative group">
              <button
                type="button"
                aria-label={sustainDown ? "Sustain On (Space)" : "Sustain (Space)"}
                aria-pressed={sustainDown}
                onClick={onToggleSustain}
                className={`appearance-none w-9 h-9 flex items-center justify-center rounded-[var(--radius-md)] transition-colors cursor-pointer ${
                  sustainDown
                    ? "bg-accent text-accent-fg"
                    : "bg-surface text-ink-secondary ring-1 ring-inset ring-line hover:bg-hover hover:text-ink-strong"
                }`}
              >
                <AudioLines className="w-4 h-4" strokeWidth={1.75} />
              </button>
              <span
                role="tooltip"
                className="pointer-events-none absolute bottom-full left-1/2 -translate-x-1/2 mb-2 px-2 py-1 text-[11px] font-medium whitespace-nowrap rounded-[var(--radius-md)] bg-elevated text-ink-strong border border-line opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity z-50"
              >
                {sustainDown ? "Sustain On (Space)" : "Sustain (Space)"}
              </span>
            </div>

            {/* Record Button */}
            <div className="relative group">
              <button
                type="button"
                aria-label={
                  isRecording
                    ? `Stop recording (${formatTimer(recordingElapsedMs)})`
                    : "Record"
                }
                onClick={onToggleRecording}
                className={`appearance-none w-9 h-9 flex items-center justify-center rounded-[var(--radius-md)] transition-colors cursor-pointer ${
                  isRecording
                    ? "bg-danger-bg ring-1 ring-inset ring-danger-border text-danger-text hover:bg-danger-hover"
                    : "bg-accent text-accent-fg hover:bg-accent-hover"
                }`}
              >
                {isRecording ? (
                  <Square className="w-3.5 h-3.5 fill-current" strokeWidth={1.75} />
                ) : (
                  <Circle className="w-3.5 h-3.5 fill-current" strokeWidth={1.75} />
                )}
              </button>
              <span
                role="tooltip"
                className="pointer-events-none absolute bottom-full left-1/2 -translate-x-1/2 mb-2 px-2 py-1 text-[11px] font-medium font-mono tabular-nums whitespace-nowrap rounded-[var(--radius-md)] bg-elevated text-ink-strong border border-line opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity z-50"
              >
                {isRecording ? `Stop ${formatTimer(recordingElapsedMs)}` : "Record"}
              </span>
            </div>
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

      {/* Save Sound Style Modal */}
      <Modal
        open={presetModalOpen}
        onClose={() => setPresetModalOpen(false)}
        title="Save Sound Style"
      >
        <form onSubmit={handleConfirmPresetSave} className="space-y-4">
          <div>
            <label
              htmlFor="preset-name"
              className="block text-xs font-medium text-ink-muted mb-1.5"
            >
              Style Name
            </label>
            <input
              id="preset-name"
              type="text"
              value={presetName}
              onChange={(e) => setPresetName(e.target.value)}
              placeholder="e.g. Warm Study Hall"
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
              Save Style
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
