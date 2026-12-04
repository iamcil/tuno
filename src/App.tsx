import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Minimize2 } from "lucide-react";
import type {
  AppSettings,
  NavPage,
  RecordedEvent,
  Recording,
  SoundPreset,
  ThemeMode,
} from "./types/piano";
import {
  BUILT_IN_SOUND_PRESETS,
  DEFAULT_SETTINGS,
  QWERTY_CODE_TO_OFFSET,
  VP_CODE_TO_WHITE_OFFSET,
  VP_SHARPABLE_OFFSETS,
  buildKeyboardKeys,
  clampOctaveCount,
  clampStartOctave,
  getDefaultStyleForVoice,
} from "./lib/constants";
import {
  getStoredCustomPresets,
  getStoredRecordings,
  getStoredSettings,
  getStoredTheme,
  getStoredZoom,
  setStoredCustomPresets,
  setStoredRecordings,
  setStoredSettings,
  setStoredTheme,
  setStoredZoom,
} from "./lib/storage";
import { pianoEngine } from "./audio/pianoEngine";
import { useWebMidi } from "./lib/useWebMidi";
import { Sidebar } from "./components/layout/Sidebar";
import { TopBar } from "./components/layout/TopBar";
import { IconButton } from "./components/ui/IconButton";
import { PianoKeyboard } from "./components/piano/PianoKeyboard";
import { PlayPage } from "./pages/PlayPage";
import { StudioPage, type StudioInputBridge } from "./pages/StudioPage";
import { TheoryPage } from "./pages/TheoryPage";
import { RecordingsPage } from "./pages/RecordingsPage";
import { KeybindsPage } from "./pages/KeybindsPage";
import { SettingsPage } from "./pages/SettingsPage";

const NAV_ORDER: NavPage[] = [
  "play",
  "studio",
  "theory",
  "recordings",
  "keybinds",
  "settings",
];

function isTextInputElement(el: HTMLElement | null): boolean {
  if (!el) return false;
  if (el.isContentEditable) return true;
  if (el.tagName === "TEXTAREA" || el.tagName === "SELECT") return true;
  if (el.tagName === "INPUT") {
    const type = (el as HTMLInputElement).type;
    return (
      type !== "range" &&
      type !== "button" &&
      type !== "checkbox" &&
      type !== "radio"
    );
  }
  return false;
}

export function App() {
  const [theme, setTheme] = useState<ThemeMode>(() => getStoredTheme());
  const [zoom, setZoom] = useState<number>(() => getStoredZoom());
  const [settings, setSettings] = useState<AppSettings>(() => getStoredSettings());
  const [recordings, setRecordings] = useState<Recording[]>(() =>
    getStoredRecordings()
  );
  const [customPresets, setCustomPresets] = useState<SoundPreset[]>(() =>
    getStoredCustomPresets()
  );

  const [activePage, setActivePage] = useState<NavPage>("play");
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [focusMode, setFocusMode] = useState(false);

  // Live performance states
  const [activeNotes, setActiveNotes] = useState<Set<number>>(new Set());
  const [sustainedNotes, setSustainedNotes] = useState<Set<number>>(new Set());
  const [sustainDown, setSustainDown] = useState(false);

  // Recorder states
  const [isRecording, setIsRecording] = useState(false);
  const [recordingElapsedMs, setRecordingElapsedMs] = useState(0);
  const [recordedEvents, setRecordedEvents] = useState<RecordedEvent[]>([]);

  const recStartRef = useRef<number>(0);
  const isRecordingRef = useRef(false);
  isRecordingRef.current = isRecording;

  const settingsRef = useRef(settings);
  settingsRef.current = settings;

  const sustainDownRef = useRef(sustainDown);
  sustainDownRef.current = sustainDown;

  const activePageRef = useRef(activePage);
  activePageRef.current = activePage;

  const focusModeRef = useRef(focusMode);
  focusModeRef.current = focusMode;

  const studioBridgeRef = useRef<StudioInputBridge | null>(null);

  const qwertyHeldRef = useRef<Map<string, number>>(new Map());

  useEffect(() => {
    setStoredTheme(theme);
  }, [theme]);

  useEffect(() => {
    setStoredZoom(zoom);
  }, [zoom]);

  useEffect(() => {
    setStoredSettings(settings);
    pianoEngine.setVoice(settings.voice);
    pianoEngine.setMasterVolume(settings.masterVolume);
    pianoEngine.setReverbMix(settings.reverbMix);
    pianoEngine.setSoundShaping({
      brightness: settings.brightness,
      attack: settings.attack,
      decay: settings.decay,
      detune: settings.detune,
      stereoWidth: settings.stereoWidth,
    });
  }, [settings]);

  useEffect(() => {
    setStoredRecordings(recordings);
  }, [recordings]);

  useEffect(() => {
    setStoredCustomPresets(customPresets);
  }, [customPresets]);

  useEffect(() => {
    if (!isRecording) return;
    const id = window.setInterval(() => {
      setRecordingElapsedMs(performance.now() - recStartRef.current);
    }, 80);
    return () => window.clearInterval(id);
  }, [isRecording]);

  const allPresets = useMemo(
    () => [...BUILT_IN_SOUND_PRESETS, ...customPresets],
    [customPresets]
  );

  const updateSettings = useCallback((patch: Partial<AppSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      if (patch.voice && patch.voice !== prev.voice && patch.brightness === undefined) {
        const defTone = getDefaultStyleForVoice(patch.voice).tone;
        next.brightness = defTone.brightness;
        next.attack = defTone.attack;
        next.decay = defTone.decay;
        next.detune = defTone.detune;
        next.stereoWidth = defTone.stereoWidth;
        next.velocity = defTone.velocity;
        next.reverbMix = defTone.reverbMix;
        next.masterVolume = defTone.masterVolume;
      }
      next.octaveCount = clampOctaveCount(next.octaveCount);
      if (patch.keyboardMode && patch.keyboardMode !== prev.keyboardMode) {
        if (patch.keyboardMode === "virtualpiano") {
          next.qwertyOctave = Math.min(prev.qwertyOctave, 3);
        }
      }
      next.startOctave = clampStartOctave(next.startOctave, next.octaveCount);
      return next;
    });
  }, []);

  const handleApplyPreset = useCallback((preset: SoundPreset) => {
    const {
      brightness,
      attack,
      decay,
      detune,
      stereoWidth,
      velocity,
      reverbMix,
      masterVolume,
    } = preset.tone;
    setSettings((prev) => ({
      ...prev,
      brightness,
      attack,
      decay,
      detune,
      stereoWidth,
      velocity,
      reverbMix,
      masterVolume,
    }));
  }, []);

  const handleSavePreset = useCallback((name: string) => {
    const cur = settingsRef.current;
    const newPreset: SoundPreset = {
      id: `preset_user_${Date.now()}`,
      name,
      category: "Saved",
      builtIn: false,
      tone: {
        voice: cur.voice,
        brightness: cur.brightness,
        attack: cur.attack,
        decay: cur.decay,
        detune: cur.detune,
        stereoWidth: cur.stereoWidth,
        velocity: cur.velocity,
        reverbMix: cur.reverbMix,
        masterVolume: cur.masterVolume,
      },
    };
    setCustomPresets((prev) => [newPreset, ...prev]);
  }, []);

  const handleDeletePreset = useCallback((id: string) => {
    setCustomPresets((prev) => prev.filter((p) => p.id !== id));
  }, []);

  const handleNoteOn = useCallback((midi: number, velocityOverride?: number) => {
    if (
      activePageRef.current === "studio" &&
      !focusModeRef.current &&
      studioBridgeRef.current
    ) {
      studioBridgeRef.current.onNoteOn(midi, velocityOverride);
      return;
    }

    const vel = Math.max(
      0.05,
      Math.min(1, velocityOverride ?? settingsRef.current.velocity)
    );
    pianoEngine.noteOn(midi, vel);

    setActiveNotes((prev) => {
      const next = new Set(prev);
      next.add(midi);
      return next;
    });
    setSustainedNotes((prev) => {
      if (!prev.has(midi)) return prev;
      const next = new Set(prev);
      next.delete(midi);
      return next;
    });

    if (isRecordingRef.current) {
      const t = performance.now() - recStartRef.current;
      setRecordedEvents((prev) => [
        ...prev,
        { type: "noteon", timeMs: t, midi, velocity: vel },
      ]);
    }
  }, []);

  const handleNoteOff = useCallback((midi: number) => {
    if (
      activePageRef.current === "studio" &&
      !focusModeRef.current &&
      studioBridgeRef.current
    ) {
      studioBridgeRef.current.onNoteOff(midi);
      return;
    }

    pianoEngine.noteOff(midi);

    setActiveNotes((prev) => {
      if (!prev.has(midi)) return prev;
      const next = new Set(prev);
      next.delete(midi);
      return next;
    });

    if (sustainDownRef.current) {
      setSustainedNotes((prev) => {
        const next = new Set(prev);
        next.add(midi);
        return next;
      });
    }

    if (isRecordingRef.current) {
      const t = performance.now() - recStartRef.current;
      setRecordedEvents((prev) => [...prev, { type: "noteoff", timeMs: t, midi }]);
    }
  }, []);

  const handleSetSustain = useCallback((down: boolean) => {
    if (
      activePageRef.current === "studio" &&
      !focusModeRef.current &&
      studioBridgeRef.current
    ) {
      studioBridgeRef.current.onSetSustain(down);
      return;
    }

    setSustainDown(down);
    pianoEngine.setSustainPedal(down);
    if (!down) {
      setSustainedNotes(new Set());
    }

    if (isRecordingRef.current) {
      const t = performance.now() - recStartRef.current;
      setRecordedEvents((prev) => [
        ...prev,
        { type: "sustain", timeMs: t, sustain: down },
      ]);
    }
  }, []);

  const handlePanicStop = useCallback(() => {
    qwertyHeldRef.current.clear();
    studioBridgeRef.current?.onPanicStop();
    setSustainDown(false);
    pianoEngine.setSustainPedal(false);
    pianoEngine.stopAll();
    setActiveNotes(new Set());
    setSustainedNotes(new Set());
  }, []);

  const midi = useWebMidi({
    enabled: settings.midiEnabled,
    selectedInputId: settings.midiInputId,
    velocitySensitive: settings.midiVelocitySensitive,
    defaultVelocity: settings.velocity,
    onNoteOn: handleNoteOn,
    onNoteOff: handleNoteOff,
    onSetSustain: handleSetSustain,
    onPanicStop: handlePanicStop,
  });

  const handleToggleRecording = useCallback(() => {
    if (isRecordingRef.current) {
      setRecordingElapsedMs(performance.now() - recStartRef.current);
      setIsRecording(false);
    } else {
      recStartRef.current = performance.now();
      setRecordingElapsedMs(0);
      setRecordedEvents([]);
      setIsRecording(true);
    }
  }, []);

  const handleSaveRecording = useCallback(
    (title: string) => {
      const noteCount = recordedEvents.filter((e) => e.type === "noteon").length;
      const newRec: Recording = {
        id: `rec_${Date.now()}`,
        title,
        createdAt: new Date().toISOString(),
        durationMs: recordingElapsedMs,
        voice: settings.voice,
        noteCount,
        events: recordedEvents,
      };
      setRecordings((prev) => [newRec, ...prev]);
      setRecordedEvents([]);
      setRecordingElapsedMs(0);
    },
    [recordedEvents, recordingElapsedMs, settings.voice]
  );

  // Global keyboard shortcuts & universal QWERTY piano mapping across all views & Focus Mode
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const typing = isTextInputElement(target);
      const dialogOpen = Boolean(document.querySelector('[role="dialog"]'));

      // Toggle sidebar with Ctrl/Cmd + B
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "b") {
        e.preventDefault();
        setSidebarCollapsed((c) => !c);
        return;
      }

      // Zoom shortcuts (Ctrl/Cmd + +, -, 0)
      if ((e.ctrlKey || e.metaKey) && (e.key === "=" || e.key === "+")) {
        e.preventDefault();
        setZoom((z) => Math.min(1.8, Math.round((z + 0.1) * 10) / 10));
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key === "-") {
        e.preventDefault();
        setZoom((z) => Math.max(0.7, Math.round((z - 0.1) * 10) / 10));
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key === "0") {
        e.preventDefault();
        setZoom(1);
        return;
      }

      if (e.key === "Escape") {
        handlePanicStop();
        setFocusMode(false);
        setMobileMenuOpen(false);
        return;
      }

      if (typing || dialogOpen) return;

      // Alt + F toggles Focus Mode (only keyboard)
      if (e.altKey && e.code === "KeyF") {
        e.preventDefault();
        setFocusMode((f) => !f);
        return;
      }

      // Alt + 1..6 page switching
      if (e.altKey && e.key >= "1" && e.key <= "6") {
        const idx = Number(e.key) - 1;
        const page = NAV_ORDER[idx];
        if (page) {
          e.preventDefault();
          handlePanicStop();
          setFocusMode(false);
          setActivePage(page);
          return;
        }
      }

      // Alt + R toggles recording
      if (e.altKey && e.code === "KeyR") {
        e.preventDefault();
        if (
          activePageRef.current === "studio" &&
          !focusModeRef.current &&
          studioBridgeRef.current
        ) {
          studioBridgeRef.current.onToggleRecord();
        } else {
          handleToggleRecording();
        }
        return;
      }

      // Enter toggles Studio playback when on Studio view
      if (
        e.key === "Enter" &&
        activePageRef.current === "studio" &&
        !focusModeRef.current &&
        studioBridgeRef.current &&
        target?.tagName !== "BUTTON" &&
        target?.tagName !== "SELECT"
      ) {
        e.preventDefault();
        studioBridgeRef.current.onTogglePlay();
        return;
      }

      if (e.code === "Space") {
        e.preventDefault();
        if (!e.repeat) {
          handleSetSustain(true);
        }
        return;
      }

      if (e.code === "ArrowLeft") {
        if (
          target?.tagName === "INPUT" &&
          (target as HTMLInputElement).type === "range"
        ) {
          return;
        }
        e.preventDefault();
        updateSettings({
          qwertyOctave: Math.max(1, settingsRef.current.qwertyOctave - 1),
        });
        return;
      }

      if (e.code === "ArrowRight") {
        if (
          target?.tagName === "INPUT" &&
          (target as HTMLInputElement).type === "range"
        ) {
          return;
        }
        e.preventDefault();
        const maxOctave =
          settingsRef.current.keyboardMode === "virtualpiano" ? 3 : 5;
        updateSettings({
          qwertyOctave: Math.min(maxOctave, settingsRef.current.qwertyOctave + 1),
        });
        return;
      }

      if (e.ctrlKey || e.metaKey || e.altKey) return;

      if (settingsRef.current.keyboardMode === "virtualpiano") {
        const whiteOffset = VP_CODE_TO_WHITE_OFFSET[e.code];
        if (whiteOffset !== undefined) {
          e.preventDefault();
          if (e.repeat || qwertyHeldRef.current.has(e.code)) return;
          let offset = whiteOffset;
          if (e.shiftKey) {
            if (!VP_SHARPABLE_OFFSETS.has(whiteOffset)) return;
            offset += 1;
          }
          const midi = (settingsRef.current.qwertyOctave + 1) * 12 + offset;
          qwertyHeldRef.current.set(e.code, midi);
          handleNoteOn(midi);
        }
        return;
      }

      const baseOffset = QWERTY_CODE_TO_OFFSET[e.code];
      if (baseOffset !== undefined) {
        e.preventDefault();
        if (e.repeat || qwertyHeldRef.current.has(e.code)) return;
        const shiftOffset = e.shiftKey ? 12 : 0;
        const midi =
          (settingsRef.current.qwertyOctave + 1) * 12 + baseOffset + shiftOffset;
        qwertyHeldRef.current.set(e.code, midi);
        handleNoteOn(midi);
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const typing = isTextInputElement(target);
      const dialogOpen = Boolean(document.querySelector('[role="dialog"]'));

      if (e.code === "Space" && !typing && !dialogOpen) {
        e.preventDefault();
        handleSetSustain(false);
        return;
      }

      const heldMidi = qwertyHeldRef.current.get(e.code);
      if (heldMidi !== undefined) {
        qwertyHeldRef.current.delete(e.code);
        handleNoteOff(heldMidi);
      }
    };

    const onBlur = () => {
      handlePanicStop();
    };

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", onBlur);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", onBlur);
    };
  }, [
    handleNoteOn,
    handleNoteOff,
    handlePanicStop,
    handleSetSustain,
    handleToggleRecording,
    updateSettings,
  ]);

  const fullKeyboardKeys = useMemo(() => {
    const safeCount = clampOctaveCount(settings.octaveCount);
    const safeStart = clampStartOctave(settings.startOctave, safeCount);
    return buildKeyboardKeys(safeStart, safeCount);
  }, [settings.startOctave, settings.octaveCount]);

  const handleNavigate = (page: NavPage) => {
    if (page !== activePage) {
      handlePanicStop();
      setActivePage(page);
    }
  };

  const handleResetAll = () => {
    handlePanicStop();
    setSettings({ ...DEFAULT_SETTINGS });
    setZoom(1);
    setTheme("light");
  };

  return (
    <div className="w-screen h-screen overflow-hidden bg-canvas text-ink">
      {/* UI Zoom Wrapper */}
      <div
        style={{
          transform: zoom === 1 ? undefined : `scale(${zoom})`,
          transformOrigin: "top left",
          width: zoom === 1 ? "100%" : `${100 / zoom}%`,
          height: zoom === 1 ? "100%" : `${100 / zoom}%`,
        }}
        className="flex h-full w-full overflow-hidden"
      >
        {focusMode ? (
          <div className="relative w-full h-full flex flex-col items-center justify-center p-4 sm:p-8 bg-canvas">
            <div className="w-full max-w-6xl space-y-3">
              <div className="flex justify-end">
                <IconButton
                  variant="outline"
                  size="sm"
                  label="Exit Focus (Esc)"
                  onClick={() => setFocusMode(false)}
                >
                  <Minimize2 className="w-4 h-4" strokeWidth={1.75} />
                </IconButton>
              </div>
              <div className="border border-line rounded-[var(--radius-xl)] overflow-hidden bg-surface">
                <PianoKeyboard
                  keys={fullKeyboardKeys}
                  activeNotes={activeNotes}
                  sustainedNotes={sustainedNotes}
                  qwertyOctave={settings.qwertyOctave}
                  keyboardMode={settings.keyboardMode}
                  labelMode={settings.keyLabelMode}
                  onNoteOn={handleNoteOn}
                  onNoteOff={handleNoteOff}
                  heightClass="h-64 sm:h-80 md:h-96"
                />
              </div>
            </div>
          </div>
        ) : (
          <>
            <Sidebar
              activePage={activePage}
              onNavigate={handleNavigate}
              recordingCount={recordings.length}
              collapsed={sidebarCollapsed}
              onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
              mobileOpen={mobileMenuOpen}
              onCloseMobile={() => setMobileMenuOpen(false)}
            />

            <div className="flex-1 flex flex-col min-w-0 min-h-0 overflow-hidden">
              <TopBar
                activePage={activePage}
                onOpenMobileMenu={() => setMobileMenuOpen(true)}
              />

              <main className="flex-1 overflow-y-auto px-[var(--space-page-x)] lg:px-[var(--space-page-x-lg)] py-6 lg:py-8">
                {activePage === "play" && (
                  <PlayPage
                    keys={fullKeyboardKeys}
                    settings={settings}
                    onUpdateSettings={updateSettings}
                    presets={allPresets}
                    onApplyPreset={handleApplyPreset}
                    onSavePreset={handleSavePreset}
                    onDeletePreset={handleDeletePreset}
                    activeNotes={activeNotes}
                    sustainedNotes={sustainedNotes}
                    sustainDown={sustainDown}
                    onToggleSustain={() => handleSetSustain(!sustainDown)}
                    onNoteOn={handleNoteOn}
                    onNoteOff={handleNoteOff}
                    onPanicStop={handlePanicStop}
                    isRecording={isRecording}
                    recordingElapsedMs={recordingElapsedMs}
                    recordedEvents={recordedEvents}
                    onToggleRecording={handleToggleRecording}
                    onSaveRecording={handleSaveRecording}
                    onDiscardRecording={() => {
                      setRecordedEvents([]);
                      setRecordingElapsedMs(0);
                    }}
                    sidebarCollapsed={sidebarCollapsed}
                    onExpandSidebar={() => setSidebarCollapsed(false)}
                    onEnterFocusMode={() => setFocusMode(true)}
                    midi={midi}
                  />
                )}

                {activePage === "studio" && (
                  <StudioPage
                    keys={fullKeyboardKeys}
                    settings={settings}
                    sidebarCollapsed={sidebarCollapsed}
                    onExpandSidebar={() => setSidebarCollapsed(false)}
                    bridgeRef={studioBridgeRef}
                  />
                )}

                {activePage === "theory" && (
                  <TheoryPage
                    keys={fullKeyboardKeys}
                    labelMode={settings.keyLabelMode}
                    qwertyOctave={settings.qwertyOctave}
                    keyboardMode={settings.keyboardMode}
                    globalActiveNotes={activeNotes}
                    sustainedNotes={sustainedNotes}
                    onGlobalNoteOn={handleNoteOn}
                    onGlobalNoteOff={handleNoteOff}
                    sidebarCollapsed={sidebarCollapsed}
                    onExpandSidebar={() => setSidebarCollapsed(false)}
                  />
                )}

                {activePage === "recordings" && (
                  <RecordingsPage
                    keys={fullKeyboardKeys}
                    recordings={recordings}
                    onRenameRecording={(id, title) =>
                      setRecordings((prev) =>
                        prev.map((r) => (r.id === id ? { ...r, title } : r))
                      )
                    }
                    onDeleteRecording={(id) =>
                      setRecordings((prev) => prev.filter((r) => r.id !== id))
                    }
                    onImportRecording={(rec) =>
                      setRecordings((prev) => [rec, ...prev])
                    }
                    onOpenStudio={() => handleNavigate("play")}
                    globalActiveNotes={activeNotes}
                    sustainedNotes={sustainedNotes}
                    qwertyOctave={settings.qwertyOctave}
                    keyboardMode={settings.keyboardMode}
                    labelMode={settings.keyLabelMode}
                    onGlobalNoteOn={handleNoteOn}
                    onGlobalNoteOff={handleNoteOff}
                    sidebarCollapsed={sidebarCollapsed}
                    onExpandSidebar={() => setSidebarCollapsed(false)}
                  />
                )}

                {activePage === "keybinds" && (
                  <KeybindsPage
                    keyboardMode={settings.keyboardMode}
                    onChangeKeyboardMode={(mode) => {
                      handlePanicStop();
                      updateSettings({ keyboardMode: mode });
                    }}
                    sidebarCollapsed={sidebarCollapsed}
                    onExpandSidebar={() => setSidebarCollapsed(false)}
                  />
                )}

                {activePage === "settings" && (
                  <SettingsPage
                    theme={theme}
                    onChangeTheme={setTheme}
                    zoom={zoom}
                    onChangeZoom={setZoom}
                    settings={settings}
                    onUpdateSettings={updateSettings}
                    onResetAll={handleResetAll}
                    sidebarCollapsed={sidebarCollapsed}
                    onExpandSidebar={() => setSidebarCollapsed(false)}
                    midi={midi}
                  />
                )}
              </main>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

export default App;
