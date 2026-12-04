import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowRightToLine,
  Circle,
  Clock,
  Copy,
  Download,
  Eraser,
  Keyboard as KeyboardIcon,
  Minus,
  PanelLeftOpen,
  Pause,
  Pencil,
  Play,
  Plus,
  Redo2,
  Repeat,
  RotateCcw,
  SkipBack,
  Trash2,
  Undo2,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import type {
  AppSettings,
  PianoKeyInfo,
  SnapDivision,
  StudioNote,
  StudioProject,
  StudioTrack,
  VoiceId,
} from "../types/piano";
import { VOICE_PRESETS, midiToNoteName } from "../lib/constants";
import {
  createDefaultStudioProject,
  getStoredStudioProject,
  setStoredStudioProject,
} from "../lib/storage";
import { pianoEngine } from "../audio/pianoEngine";
import { exportStudioProjectToWav } from "../audio/wavExport";
import { Button } from "../components/ui/Button";
import { IconButton } from "../components/ui/IconButton";
import { PianoKeyboard } from "../components/piano/PianoKeyboard";
import {
  PIANO_ROLL_MAX_MIDI,
  PIANO_ROLL_MIN_MIDI,
  PianoRoll,
} from "../components/studio/PianoRoll";

export interface StudioInputBridge {
  onNoteOn: (midi: number, velocityOverride?: number) => void;
  onNoteOff: (midi: number) => void;
  onSetSustain: (down: boolean) => void;
  onTogglePlay: () => void;
  onToggleRecord: () => void;
  onPanicStop: () => void;
}

interface StudioPageProps {
  keys: PianoKeyInfo[];
  settings: AppSettings;
  sidebarCollapsed: boolean;
  onExpandSidebar: () => void;
  bridgeRef: React.MutableRefObject<StudioInputBridge | null>;
}

const SNAP_OPTIONS: Array<{ value: SnapDivision; label: string }> = [
  { value: 1, label: "1/4" },
  { value: 0.5, label: "1/8" },
  { value: 0.25, label: "1/16" },
  { value: 0, label: "Free" },
];

const TIMELINE_PX_PER_BEAT = 48;
const ROLL_ZOOM_LEVELS = [32, 44, 56, 76, 96] as const;
const MAX_UNDO_HISTORY = 40;
const TRACKS_HEIGHT_STORAGE_KEY = "klavier_studio_tracks_height";
const DEFAULT_TRACKS_HEIGHT = 170;
const MIN_TRACKS_HEIGHT = 72;
const SPLIT_HANDLE_HEIGHT = 12;

function formatBarBeatClock(beat: number, beatsPerBar: number): string {
  const safeBeat = Math.max(0, beat);
  const bar = Math.floor(safeBeat / beatsPerBar) + 1;
  const beatInBar = Math.floor(safeBeat % beatsPerBar) + 1;
  const sub = Math.floor((safeBeat - Math.floor(safeBeat)) * 4) + 1;
  return `${String(bar).padStart(2, "0")}.${beatInBar}.${sub}`;
}

export function StudioPage({
  keys,
  settings,
  sidebarCollapsed,
  onExpandSidebar,
  bridgeRef,
}: StudioPageProps) {
  const [project, setProject] = useState<StudioProject>(() =>
    getStoredStudioProject()
  );
  const [selectedTrackId, setSelectedTrackId] = useState<string>(
    () => getStoredStudioProject().tracks[0]?.id ?? "track_1"
  );
  const [selectedNoteId, setSelectedNoteId] = useState<string | null>(null);
  const [editingTrackId, setEditingTrackId] = useState<string | null>(null);
  const [editingTrackName, setEditingTrackName] = useState("");

  const [isPlaying, setIsPlaying] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [metronomeOn, setMetronomeOn] = useState(false);
  const [playheadBeat, setPlayheadBeat] = useState(0);
  const [snap, setSnap] = useState<SnapDivision>(0.25);
  const [tool, setTool] = useState<"draw" | "erase">("draw");
  const [showKeyboard, setShowKeyboard] = useState(true);
  const [rollPxPerBeat, setRollPxPerBeat] = useState<number>(56);
  const [followPlayhead, setFollowPlayhead] = useState(true);
  const [isExporting, setIsExporting] = useState(false);
  const [tracksHeight, setTracksHeight] = useState<number>(() => {
    try {
      const raw = localStorage.getItem(TRACKS_HEIGHT_STORAGE_KEY);
      const parsed = raw ? Number(raw) : NaN;
      if (Number.isFinite(parsed) && parsed >= MIN_TRACKS_HEIGHT) {
        return parsed;
      }
    } catch {
      // ignore
    }
    return DEFAULT_TRACKS_HEIGHT;
  });
  const [workspaceHeight, setWorkspaceHeight] = useState<number>(0);
  const [isResizingSplit, setIsResizingSplit] = useState(false);

  const [canUndo, setCanUndo] = useState(false);
  const [canRedo, setCanRedo] = useState(false);
  const undoStackRef = useRef<StudioProject[]>([]);
  const redoStackRef = useRef<StudioProject[]>([]);
  const recUndoPushedRef = useRef(false);

  const [liveActiveNotes, setLiveActiveNotes] = useState<Set<number>>(new Set());
  const [sustainedLiveNotes, setSustainedLiveNotes] = useState<Set<number>>(
    new Set()
  );
  const [liveRecNotes, setLiveRecNotes] = useState<
    Array<{ id: string; midi: number; startBeat: number; durationBeats: number }>
  >([]);

  const projectRef = useRef(project);
  projectRef.current = project;
  const selectedTrackIdRef = useRef(selectedTrackId);
  selectedTrackIdRef.current = selectedTrackId;
  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  const isPlayingRef = useRef(isPlaying);
  isPlayingRef.current = isPlaying;
  const isRecordingRef = useRef(isRecording);
  isRecordingRef.current = isRecording;
  const metronomeOnRef = useRef(metronomeOn);
  metronomeOnRef.current = metronomeOn;

  const playheadBeatRef = useRef(0);
  const lastAudioTimeRef = useRef(0);
  const scheduledCursorRef = useRef(0);
  const lastClickBeatRef = useRef(-1);
  const sustainDownRef = useRef(false);
  const sustainedMidisRef = useRef<Set<number>>(new Set());
  const heldNotesRef = useRef<
    Map<
      number,
      { id: string; midi: number; startBeat: number; velocity: number; trackId: string }
    >
  >(new Map());

  const timelineScrollRef = useRef<HTMLDivElement>(null);
  const trackListScrollRef = useRef<HTMLDivElement>(null);
  const lanesScrollRef = useRef<HTMLDivElement>(null);
  const workspaceRef = useRef<HTMLDivElement>(null);
  const syncingTrackScrollRef = useRef(false);
  const splitDragRef = useRef<{
    startY: number;
    startHeight: number;
    scale: number;
  } | null>(null);

  const syncHistoryFlags = useCallback(() => {
    setCanUndo(undoStackRef.current.length > 0);
    setCanRedo(redoStackRef.current.length > 0);
  }, []);

  const pushUndoSnapshot = useCallback(() => {
    const snapProj = projectRef.current;
    const next = [...undoStackRef.current, snapProj];
    if (next.length > MAX_UNDO_HISTORY) {
      next.shift();
    }
    undoStackRef.current = next;
    redoStackRef.current = [];
    syncHistoryFlags();
  }, [syncHistoryFlags]);

  const handleUndo = useCallback(() => {
    if (undoStackRef.current.length === 0) return;
    const prevSnapshot = undoStackRef.current[undoStackRef.current.length - 1];
    undoStackRef.current = undoStackRef.current.slice(0, -1);
    redoStackRef.current = [...redoStackRef.current, projectRef.current];
    setProject(prevSnapshot);
    syncHistoryFlags();
  }, [syncHistoryFlags]);

  const handleRedo = useCallback(() => {
    if (redoStackRef.current.length === 0) return;
    const nextSnapshot = redoStackRef.current[redoStackRef.current.length - 1];
    redoStackRef.current = redoStackRef.current.slice(0, -1);
    undoStackRef.current = [...undoStackRef.current, projectRef.current];
    setProject(nextSnapshot);
    syncHistoryFlags();
  }, [syncHistoryFlags]);

  // Persist project
  useEffect(() => {
    setStoredStudioProject(project);
  }, [project]);

  // Persist Studio tracks pane height
  useEffect(() => {
    try {
      localStorage.setItem(TRACKS_HEIGHT_STORAGE_KEY, String(Math.round(tracksHeight)));
    } catch {
      // ignore
    }
  }, [tracksHeight]);

  // Observe Studio workspace height so split bounds stay valid on window/keyboard resize
  useEffect(() => {
    const el = workspaceRef.current;
    if (!el) return;
    const updateHeight = () => {
      setWorkspaceHeight(el.clientHeight);
    };
    updateHeight();
    if (typeof ResizeObserver !== "undefined") {
      const ro = new ResizeObserver(updateHeight);
      ro.observe(el);
      return () => ro.disconnect();
    }
    window.addEventListener("resize", updateHeight);
    return () => window.removeEventListener("resize", updateHeight);
  }, []);

  // Ensure selected track stays valid
  useEffect(() => {
    if (!project.tracks.some((t) => t.id === selectedTrackId)) {
      setSelectedTrackId(project.tracks[0]?.id ?? "");
    }
  }, [project.tracks, selectedTrackId]);

  const anySolo = useMemo(
    () => project.tracks.some((t) => t.solo),
    [project.tracks]
  );

  const getEffectiveTrackGain = useCallback(
    (track: StudioTrack, tracksList: StudioTrack[]): number => {
      const hasSolo = tracksList.some((t) => t.solo);
      if (hasSolo) {
        return track.solo ? track.volume : 0;
      }
      return track.mute ? 0 : track.volume;
    },
    []
  );

  // Sync live Web Audio track buses whenever track volume/mute/solo changes
  useEffect(() => {
    for (const track of project.tracks) {
      const gain = getEffectiveTrackGain(track, project.tracks);
      pianoEngine.ensureTrackBus(track.id, gain);
      pianoEngine.setTrackBusGain(track.id, gain);
    }
  }, [project.tracks, getEffectiveTrackGain]);

  const selectedTrack = useMemo(
    () =>
      project.tracks.find((t) => t.id === selectedTrackId) ?? project.tracks[0],
    [project.tracks, selectedTrackId]
  );

  const commitHeldNotesAtBeat = useCallback((endBeat: number) => {
    const entries = Array.from(heldNotesRef.current.entries());
    if (entries.length === 0) return;

    heldNotesRef.current.clear();
    setLiveRecNotes([]);

    if (!recUndoPushedRef.current) {
      pushUndoSnapshot();
      recUndoPushedRef.current = true;
    }

    setProject((prev) => ({
      ...prev,
      updatedAt: new Date().toISOString(),
      tracks: prev.tracks.map((track) => {
        const matching = entries
          .filter(([, entry]) => entry.trackId === track.id)
          .map(([, entry]) => ({
            id: entry.id,
            midi: entry.midi,
            startBeat: entry.startBeat,
            durationBeats: Math.max(0.125, endBeat - entry.startBeat),
            velocity: entry.velocity,
          }));
        if (matching.length === 0) return track;
        return { ...track, notes: [...track.notes, ...matching] };
      }),
    }));
  }, [pushUndoSnapshot]);

  const stopTransport = useCallback(
    (resetToStart = false) => {
      if (isRecordingRef.current) {
        commitHeldNotesAtBeat(playheadBeatRef.current);
      }
      recUndoPushedRef.current = false;
      setIsPlaying(false);
      setIsRecording(false);
      isPlayingRef.current = false;
      isRecordingRef.current = false;
      pianoEngine.stopScheduledStudioNotes();

      if (resetToStart) {
        const startBeat = projectRef.current.loopEnabled
          ? projectRef.current.loopStartBar * projectRef.current.beatsPerBar
          : 0;
        playheadBeatRef.current = startBeat;
        scheduledCursorRef.current = startBeat;
        setPlayheadBeat(startBeat);
      }
    },
    [commitHeldNotesAtBeat]
  );

  const startTransport = useCallback((recordMode: boolean) => {
    const ctx = pianoEngine.getAudioContext();
    const proj = projectRef.current;
    const totalBeats = proj.totalBars * proj.beatsPerBar;
    const loopStartBeat = proj.loopStartBar * proj.beatsPerBar;
    const loopEndBeat = proj.loopEndBar * proj.beatsPerBar;

    if (proj.loopEnabled) {
      if (
        playheadBeatRef.current < loopStartBeat ||
        playheadBeatRef.current >= loopEndBeat
      ) {
        playheadBeatRef.current = loopStartBeat;
        setPlayheadBeat(loopStartBeat);
      }
    } else if (playheadBeatRef.current >= totalBeats) {
      playheadBeatRef.current = 0;
      setPlayheadBeat(0);
    }

    lastAudioTimeRef.current = ctx.currentTime;
    scheduledCursorRef.current = playheadBeatRef.current - 0.0001;
    lastClickBeatRef.current = -1;
    recUndoPushedRef.current = false;

    setIsPlaying(true);
    setIsRecording(recordMode);
    isPlayingRef.current = true;
    isRecordingRef.current = recordMode;
  }, []);

  const togglePlay = useCallback(() => {
    if (isPlayingRef.current) {
      stopTransport(false);
    } else {
      startTransport(false);
    }
  }, [startTransport, stopTransport]);

  const toggleRecord = useCallback(() => {
    if (isRecordingRef.current) {
      stopTransport(false);
    } else {
      startTransport(true);
    }
  }, [startTransport, stopTransport]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      pianoEngine.stopAll();
    };
  }, []);

  // Lookahead audio scheduler + 60fps playhead animation while playing
  useEffect(() => {
    if (!isPlaying) return;

    const LOOKAHEAD_SEC = 0.12;

    const scheduleSegment = (
      segStart: number,
      segEnd: number,
      referenceBeat: number,
      now: number,
      wrapOffsetBeats: number
    ) => {
      const proj = projectRef.current;
      const secPerBeat = 60 / proj.bpm;

      for (const track of proj.tracks) {
        const gain = getEffectiveTrackGain(track, proj.tracks);
        pianoEngine.ensureTrackBus(track.id, gain);

        for (const note of track.notes) {
          if (note.startBeat >= segStart && note.startBeat < segEnd) {
            const deltaBeats = note.startBeat - referenceBeat + wrapOffsetBeats;
            const audioStart = Math.max(now, now + deltaBeats * secPerBeat);
            pianoEngine.scheduleTrackNote(
              track.id,
              note.midi,
              note.velocity,
              track.voice,
              audioStart,
              note.durationBeats * secPerBeat,
              gain
            );
          }
        }
      }

      if (metronomeOnRef.current) {
        const firstBeat = Math.ceil(segStart);
        for (let b = firstBeat; b < segEnd; b += 1) {
          if (b === lastClickBeatRef.current && wrapOffsetBeats === 0) continue;
          const deltaBeats = b - referenceBeat + wrapOffsetBeats;
          const audioTime = Math.max(now, now + deltaBeats * secPerBeat);
          pianoEngine.scheduleMetronomeClickAt(
            audioTime,
            b % proj.beatsPerBar === 0
          );
          lastClickBeatRef.current = b;
        }
      }
    };

    const tickScheduler = () => {
      if (!isPlayingRef.current) return;
      const proj = projectRef.current;
      const now = pianoEngine.getCurrentTime();
      const dtSec = Math.max(0, now - lastAudioTimeRef.current);
      lastAudioTimeRef.current = now;

      const secPerBeat = 60 / proj.bpm;
      const prevBeat = playheadBeatRef.current;
      let nextBeat = prevBeat + dtSec / secPerBeat;

      const totalBeats = proj.totalBars * proj.beatsPerBar;
      const loopStartBeat = proj.loopStartBar * proj.beatsPerBar;
      const loopEndBeat = proj.loopEndBar * proj.beatsPerBar;
      const loopLength = Math.max(1, loopEndBeat - loopStartBeat);

      if (proj.loopEnabled && nextBeat >= loopEndBeat) {
        if (isRecordingRef.current && heldNotesRef.current.size > 0) {
          // Close held notes cleanly at loop end and reopen at loop start
          const activeHeld = Array.from(heldNotesRef.current.values());
          commitHeldNotesAtBeat(loopEndBeat);
          const wrapped =
            loopStartBeat + ((nextBeat - loopEndBeat) % loopLength);
          for (const h of activeHeld) {
            heldNotesRef.current.set(h.midi, {
              ...h,
              id: `note_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
              startBeat: loopStartBeat,
            });
          }
          nextBeat = wrapped;
        } else {
          nextBeat = loopStartBeat + ((nextBeat - loopEndBeat) % loopLength);
        }
        scheduledCursorRef.current = Math.min(
          scheduledCursorRef.current,
          nextBeat - 0.0001
        );
        lastClickBeatRef.current = -1;
      } else if (!proj.loopEnabled && nextBeat >= totalBeats) {
        if (isRecordingRef.current && proj.totalBars < 32) {
          const nextBars = Math.min(32, proj.totalBars + 4);
          setProject((p) => ({ ...p, totalBars: nextBars }));
        } else {
          playheadBeatRef.current = totalBeats;
          setPlayheadBeat(totalBeats);
          stopTransport(false);
          return;
        }
      }

      playheadBeatRef.current = nextBeat;

      // Update live recording preview bars
      if (isRecordingRef.current && heldNotesRef.current.size > 0) {
        setLiveRecNotes(
          Array.from(heldNotesRef.current.values()).map((h) => ({
            id: h.id,
            midi: h.midi,
            startBeat: h.startBeat,
            durationBeats: Math.max(0.125, nextBeat - h.startBeat),
          }))
        );
      }

      const lookaheadBeats = LOOKAHEAD_SEC / secPerBeat;
      const windowEnd = nextBeat + lookaheadBeats;
      let cursor = scheduledCursorRef.current;

      if (proj.loopEnabled) {
        if (cursor < loopStartBeat - 0.01) {
          cursor = loopStartBeat - 0.0001;
        }
        if (windowEnd >= loopEndBeat) {
          if (cursor < loopEndBeat) {
            scheduleSegment(cursor, loopEndBeat, nextBeat, now, 0);
          }
          const overflow = windowEnd - loopEndBeat;
          const wrapEnd = loopStartBeat + overflow;
          scheduleSegment(
            loopStartBeat - 0.0001,
            wrapEnd,
            nextBeat,
            now,
            loopEndBeat - loopStartBeat
          );
          scheduledCursorRef.current = wrapEnd;
        } else {
          scheduleSegment(cursor, windowEnd, nextBeat, now, 0);
          scheduledCursorRef.current = windowEnd;
        }
      } else {
        const clampedEnd = Math.min(totalBeats, windowEnd);
        if (cursor < clampedEnd) {
          scheduleSegment(cursor, clampedEnd, nextBeat, now, 0);
          scheduledCursorRef.current = clampedEnd;
        }
      }
    };

    const intervalId = window.setInterval(tickScheduler, 25);

    let rafId = 0;
    const animate = () => {
      if (!isPlayingRef.current) return;
      setPlayheadBeat(playheadBeatRef.current);
      rafId = window.requestAnimationFrame(animate);
    };
    rafId = window.requestAnimationFrame(animate);

    return () => {
      window.clearInterval(intervalId);
      window.cancelAnimationFrame(rafId);
    };
  }, [isPlaying, commitHeldNotesAtBeat, getEffectiveTrackGain, stopTransport]);

  // Live keyboard & mouse piano handlers for the selected/armed track
  const handleStudioNoteOn = useCallback(
    (midi: number, velocityOverride?: number) => {
      const proj = projectRef.current;
      const track =
        proj.tracks.find((t) => t.id === selectedTrackIdRef.current) ??
        proj.tracks[0];
      if (!track) return;

      const vel = Math.max(
        0.05,
        Math.min(1, velocityOverride ?? settingsRef.current.velocity)
      );
      const busGain = getEffectiveTrackGain(track, proj.tracks) || track.volume;
      pianoEngine.triggerLiveTrackNote(
        track.id,
        `live:${midi}`,
        midi,
        vel,
        track.voice,
        busGain
      );

      sustainedMidisRef.current.delete(midi);
      setSustainedLiveNotes((prev) => {
        if (!prev.has(midi)) return prev;
        const next = new Set(prev);
        next.delete(midi);
        return next;
      });
      setLiveActiveNotes((prev) => {
        const next = new Set(prev);
        next.add(midi);
        return next;
      });

      if (isRecordingRef.current) {
        const noteId = `note_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
        const startBeat = Math.max(0, Math.round(playheadBeatRef.current * 32) / 32);
        heldNotesRef.current.set(midi, {
          id: noteId,
          midi,
          startBeat,
          velocity: vel,
          trackId: track.id,
        });
        setLiveRecNotes((prev) => [
          ...prev.filter((n) => n.midi !== midi),
          { id: noteId, midi, startBeat, durationBeats: 0.25 },
        ]);
      }
    },
    [getEffectiveTrackGain]
  );

  const releaseNoteAudioAndRecord = useCallback((midi: number) => {
    pianoEngine.releaseLiveTrackNote(`live:${midi}`);

    const held = heldNotesRef.current.get(midi);
    if (held) {
      heldNotesRef.current.delete(midi);
      const endBeat = playheadBeatRef.current;
      const durationBeats = Math.max(0.125, endBeat - held.startBeat);

      setLiveRecNotes((prev) => prev.filter((n) => n.id !== held.id));
      if (!recUndoPushedRef.current) {
        pushUndoSnapshot();
        recUndoPushedRef.current = true;
      }
      setProject((prev) => ({
        ...prev,
        updatedAt: new Date().toISOString(),
        tracks: prev.tracks.map((t) =>
          t.id === held.trackId
            ? {
                ...t,
                notes: [
                  ...t.notes,
                  {
                    id: held.id,
                    midi: held.midi,
                    startBeat: held.startBeat,
                    durationBeats,
                    velocity: held.velocity,
                  },
                ],
              }
            : t
        ),
      }));
    }
  }, [pushUndoSnapshot]);

  const handleStudioNoteOff = useCallback(
    (midi: number) => {
      setLiveActiveNotes((prev) => {
        if (!prev.has(midi)) return prev;
        const next = new Set(prev);
        next.delete(midi);
        return next;
      });

      if (sustainDownRef.current) {
        sustainedMidisRef.current.add(midi);
        setSustainedLiveNotes((prev) => {
          const next = new Set(prev);
          next.add(midi);
          return next;
        });
        return;
      }

      releaseNoteAudioAndRecord(midi);
    },
    [releaseNoteAudioAndRecord]
  );

  const handleStudioSetSustain = useCallback(
    (down: boolean) => {
      sustainDownRef.current = down;
      if (!down) {
        const toRelease = Array.from(sustainedMidisRef.current);
        sustainedMidisRef.current.clear();
        setSustainedLiveNotes(new Set());
        for (const midi of toRelease) {
          releaseNoteAudioAndRecord(midi);
        }
      }
    },
    [releaseNoteAudioAndRecord]
  );

  const handleStudioPanicStop = useCallback(() => {
    sustainDownRef.current = false;
    sustainedMidisRef.current.clear();
    setSustainedLiveNotes(new Set());
    setLiveActiveNotes(new Set());
    stopTransport(false);
    pianoEngine.stopAll();
  }, [stopTransport]);

  // Register bridge for global QWERTY / shortcuts in App.tsx
  useEffect(() => {
    bridgeRef.current = {
      onNoteOn: handleStudioNoteOn,
      onNoteOff: handleStudioNoteOff,
      onSetSustain: handleStudioSetSustain,
      onTogglePlay: togglePlay,
      onToggleRecord: toggleRecord,
      onPanicStop: handleStudioPanicStop,
    };
    return () => {
      bridgeRef.current = null;
    };
  }, [
    bridgeRef,
    handleStudioNoteOn,
    handleStudioNoteOff,
    handleStudioSetSustain,
    togglePlay,
    toggleRecord,
    handleStudioPanicStop,
  ]);

  const duplicateSelectedNote = useCallback(() => {
    if (!selectedNoteId) return;
    const track = projectRef.current.tracks.find(
      (t) => t.id === selectedTrackIdRef.current
    );
    const note = track?.notes.find((n) => n.id === selectedNoteId);
    if (!track || !note) return;

    const totalBeatsLimit =
      projectRef.current.totalBars * projectRef.current.beatsPerBar;
    const candidateStart = note.startBeat + Math.max(0.25, note.durationBeats);
    const nextStart =
      candidateStart < totalBeatsLimit
        ? candidateStart
        : Math.min(totalBeatsLimit - 0.125, note.startBeat + 0.25);
    const nextDur = Math.min(note.durationBeats, totalBeatsLimit - nextStart);
    if (nextDur <= 0) return;

    pushUndoSnapshot();
    const newId = `note_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const copy: StudioNote = {
      ...note,
      id: newId,
      startBeat: nextStart,
      durationBeats: Math.max(0.125, nextDur),
    };
    setProject((prev) => ({
      ...prev,
      updatedAt: new Date().toISOString(),
      tracks: prev.tracks.map((t) =>
        t.id === track.id ? { ...t, notes: [...t.notes, copy] } : t
      ),
    }));
    setSelectedNoteId(newId);
  }, [pushUndoSnapshot, selectedNoteId]);

  const nudgeSelectedNotePitch = useCallback(
    (semitones: number) => {
      if (!selectedNoteId) return;
      const track = projectRef.current.tracks.find(
        (t) => t.id === selectedTrackIdRef.current
      );
      const note = track?.notes.find((n) => n.id === selectedNoteId);
      if (!track || !note) return;

      const nextMidi = Math.max(
        PIANO_ROLL_MIN_MIDI,
        Math.min(PIANO_ROLL_MAX_MIDI, note.midi + semitones)
      );
      if (nextMidi === note.midi) return;

      pushUndoSnapshot();
      setProject((prev) => ({
        ...prev,
        updatedAt: new Date().toISOString(),
        tracks: prev.tracks.map((t) =>
          t.id === track.id
            ? {
                ...t,
                notes: t.notes.map((n) =>
                  n.id === note.id ? { ...n, midi: nextMidi } : n
                ),
              }
            : t
        ),
      }));

      const gain = getEffectiveTrackGain(track, projectRef.current.tracks) || track.volume;
      pianoEngine.triggerLiveTrackNote(
        track.id,
        `nudge:${nextMidi}`,
        nextMidi,
        note.velocity,
        track.voice,
        gain
      );
      window.setTimeout(() => {
        pianoEngine.releaseLiveTrackNote(`nudge:${nextMidi}`);
      }, 160);
    },
    [getEffectiveTrackGain, pushUndoSnapshot, selectedNoteId]
  );

  // Studio keyboard shortcuts: Undo/Redo, Duplicate, Delete, Pitch Nudge
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable)
      ) {
        return;
      }
      if (document.querySelector('[role="dialog"]')) return;

      // Ctrl/Cmd + Z / Shift+Z / Y => Undo / Redo
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        if (e.shiftKey) {
          handleRedo();
        } else {
          handleUndo();
        }
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "y") {
        e.preventDefault();
        handleRedo();
        return;
      }

      if (!selectedNoteId) return;

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "d") {
        e.preventDefault();
        duplicateSelectedNote();
        return;
      }

      if (e.key === "ArrowUp") {
        e.preventDefault();
        nudgeSelectedNotePitch(e.shiftKey ? 12 : 1);
        return;
      }

      if (e.key === "ArrowDown") {
        e.preventDefault();
        nudgeSelectedNotePitch(e.shiftKey ? -12 : -1);
        return;
      }

      if (e.key === "Delete" || e.key === "Backspace") {
        e.preventDefault();
        pushUndoSnapshot();
        setProject((prev) => ({
          ...prev,
          updatedAt: new Date().toISOString(),
          tracks: prev.tracks.map((t) =>
            t.id === selectedTrackIdRef.current
              ? { ...t, notes: t.notes.filter((n) => n.id !== selectedNoteId) }
              : t
          ),
        }));
        setSelectedNoteId(null);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    duplicateSelectedNote,
    handleRedo,
    handleUndo,
    nudgeSelectedNotePitch,
    pushUndoSnapshot,
    selectedNoteId,
  ]);

  // Track CRUD helpers
  const updateTrack = (
    trackId: string,
    patch: Partial<StudioTrack>,
    recordUndo = false
  ) => {
    if (recordUndo) pushUndoSnapshot();
    setProject((prev) => ({
      ...prev,
      updatedAt: new Date().toISOString(),
      tracks: prev.tracks.map((t) => (t.id === trackId ? { ...t, ...patch } : t)),
    }));
  };

  const addTrack = () => {
    pushUndoSnapshot();
    const nextIdx = project.tracks.length + 1;
    const voicesCycle: VoiceId[] = [
      "grand",
      "rhodes",
      "nylon_guitar",
      "violin_ensemble",
      "upright_bass",
      "vibraphone",
      "steel_guitar",
      "clean_electric_guitar",
      "brass_horn",
      "synth_pad",
    ];
    const nextVoice = voicesCycle[(nextIdx - 1) % voicesCycle.length];
    const voiceLabel =
      VOICE_PRESETS.find((v) => v.id === nextVoice)?.name ?? "Instrument";
    const newTrack: StudioTrack = {
      id: `track_${Date.now()}`,
      name: `${voiceLabel} ${nextIdx}`,
      voice: nextVoice,
      volume: 0.8,
      mute: false,
      solo: false,
      notes: [],
    };
    setProject((prev) => ({
      ...prev,
      updatedAt: new Date().toISOString(),
      tracks: [...prev.tracks, newTrack],
    }));
    setSelectedTrackId(newTrack.id);
    setSelectedNoteId(null);
  };

  const duplicateTrack = (track: StudioTrack) => {
    pushUndoSnapshot();
    const now = Date.now();
    const clonedTrack: StudioTrack = {
      ...track,
      id: `track_${now}`,
      name: `${track.name} Copy`,
      solo: false,
      notes: track.notes.map((n, idx) => ({
        ...n,
        id: `note_${now}_${idx}_${Math.random().toString(36).slice(2, 5)}`,
      })),
    };
    setProject((prev) => {
      const idx = prev.tracks.findIndex((t) => t.id === track.id);
      const nextTracks = [...prev.tracks];
      nextTracks.splice(idx >= 0 ? idx + 1 : nextTracks.length, 0, clonedTrack);
      return {
        ...prev,
        updatedAt: new Date().toISOString(),
        tracks: nextTracks,
      };
    });
    setSelectedTrackId(clonedTrack.id);
    setSelectedNoteId(null);
  };

  const deleteTrack = (trackId: string) => {
    if (project.tracks.length <= 1) return;
    pushUndoSnapshot();
    setProject((prev) => ({
      ...prev,
      updatedAt: new Date().toISOString(),
      tracks: prev.tracks.filter((t) => t.id !== trackId),
    }));
  };

  // Piano Roll note editing for selected track
  const addNoteToSelected = useCallback((noteData: Omit<StudioNote, "id">) => {
    const id = `note_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const newNote: StudioNote = { ...noteData, id };
    setProject((prev) => ({
      ...prev,
      updatedAt: new Date().toISOString(),
      tracks: prev.tracks.map((t) =>
        t.id === selectedTrackIdRef.current
          ? { ...t, notes: [...t.notes, newNote] }
          : t
      ),
    }));
    return id;
  }, []);

  const updateNoteInSelected = useCallback(
    (noteId: string, patch: Partial<StudioNote>) => {
      setProject((prev) => ({
        ...prev,
        updatedAt: new Date().toISOString(),
        tracks: prev.tracks.map((t) =>
          t.id === selectedTrackIdRef.current
            ? {
                ...t,
                notes: t.notes.map((n) =>
                  n.id === noteId ? { ...n, ...patch } : n
                ),
              }
            : t
        ),
      }));
    },
    []
  );

  const deleteNoteInSelected = useCallback((noteId: string) => {
    setProject((prev) => ({
      ...prev,
      updatedAt: new Date().toISOString(),
      tracks: prev.tracks.map((t) =>
        t.id === selectedTrackIdRef.current
          ? { ...t, notes: t.notes.filter((n) => n.id !== noteId) }
          : t
      ),
    }));
    setSelectedNoteId((cur) => (cur === noteId ? null : cur));
  }, []);

  const quantizeSelectedTrack = () => {
    if (!selectedTrack || selectedTrack.notes.length === 0) return;
    const grid = snap > 0 ? snap : 0.25;
    const totalBeatsLimit = project.totalBars * project.beatsPerBar;
    updateTrack(
      selectedTrack.id,
      {
        notes: selectedTrack.notes.map((n) => {
          const snappedStart = Math.min(
            Math.max(0, Math.round(n.startBeat / grid) * grid),
            totalBeatsLimit - grid
          );
          const snappedDur = Math.max(
            grid,
            Math.round(n.durationBeats / grid) * grid
          );
          return {
            ...n,
            startBeat: snappedStart,
            durationBeats: Math.min(snappedDur, totalBeatsLimit - snappedStart),
          };
        }),
      },
      true
    );
  };

  const transposeSelectedTrack = (semitones: number) => {
    if (!selectedTrack || selectedTrack.notes.length === 0) return;
    updateTrack(
      selectedTrack.id,
      {
        notes: selectedTrack.notes.map((n) => ({
          ...n,
          midi: Math.max(
            PIANO_ROLL_MIN_MIDI,
            Math.min(PIANO_ROLL_MAX_MIDI, n.midi + semitones)
          ),
        })),
      },
      true
    );
  };

  const clearSelectedTrack = () => {
    if (!selectedTrack || selectedTrack.notes.length === 0) return;
    updateTrack(selectedTrack.id, { notes: [] }, true);
    setSelectedNoteId(null);
  };

  const handleToggleTimeSignature = () => {
    pushUndoSnapshot();
    const nextBeatsPerBar = project.beatsPerBar === 4 ? 3 : 4;
    setProject((p) => ({
      ...p,
      beatsPerBar: nextBeatsPerBar,
      updatedAt: new Date().toISOString(),
    }));
    const maxBeats = project.totalBars * nextBeatsPerBar;
    if (playheadBeatRef.current > maxBeats) {
      handleSeekBeat(0);
    }
  };

  const handleSeekBeat = (beat: number) => {
    const clamped = Math.max(
      0,
      Math.min(project.totalBars * project.beatsPerBar, beat)
    );
    playheadBeatRef.current = clamped;
    scheduledCursorRef.current = clamped - 0.0001;
    setPlayheadBeat(clamped);
    if (isPlayingRef.current) {
      pianoEngine.stopScheduledStudioNotes();
      lastAudioTimeRef.current = pianoEngine.getCurrentTime();
    }
  };

  const handleExportWav = async () => {
    if (isExporting) return;
    setIsExporting(true);
    try {
      const config = pianoEngine.getAudioConfig();
      const blob = await exportStudioProjectToWav(
        project,
        config.shaping,
        config.masterVolume,
        config.reverbMix
      );
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      const slug =
        project.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") ||
        "piano-session";
      a.download = `${slug}.wav`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1500);
    } finally {
      setIsExporting(false);
    }
  };

  const handleResetProject = () => {
    stopTransport(true);
    pushUndoSnapshot();
    const fresh = createDefaultStudioProject();
    setProject(fresh);
    setSelectedTrackId(fresh.tracks[0].id);
    setSelectedNoteId(null);
  };

  const handleSyncTrackScroll = (source: "list" | "lanes") => {
    if (syncingTrackScrollRef.current) return;
    const listEl = trackListScrollRef.current;
    const lanesEl = lanesScrollRef.current;
    if (!listEl || !lanesEl) return;

    syncingTrackScrollRef.current = true;
    if (source === "list") {
      lanesEl.scrollTop = listEl.scrollTop;
    } else {
      listEl.scrollTop = lanesEl.scrollTop;
    }
    window.requestAnimationFrame(() => {
      syncingTrackScrollRef.current = false;
    });
  };

  const minEditorHeight = showKeyboard ? 240 : 150;
  const maxTracksHeight =
    workspaceHeight > 0
      ? Math.max(
          MIN_TRACKS_HEIGHT,
          workspaceHeight - SPLIT_HANDLE_HEIGHT - minEditorHeight
        )
      : 480;

  const clampTracksHeight = useCallback(
    (h: number) =>
      Math.max(MIN_TRACKS_HEIGHT, Math.min(maxTracksHeight, Math.round(h))),
    [maxTracksHeight]
  );

  const effectiveTracksHeight = clampTracksHeight(tracksHeight);

  useEffect(() => {
    if (!isResizingSplit) return;
    const prevCursor = document.body.style.cursor;
    const prevUserSelect = document.body.style.userSelect;
    document.body.style.cursor = "row-resize";
    document.body.style.userSelect = "none";

    const handlePointerMove = (e: PointerEvent) => {
      const drag = splitDragRef.current;
      if (!drag) return;
      const deltaY = (e.clientY - drag.startY) / drag.scale;
      setTracksHeight(clampTracksHeight(drag.startHeight + deltaY));
    };

    const handlePointerUp = () => {
      splitDragRef.current = null;
      setIsResizingSplit(false);
    };

    window.addEventListener("pointermove", handlePointerMove);
    window.addEventListener("pointerup", handlePointerUp);
    window.addEventListener("pointercancel", handlePointerUp);
    return () => {
      document.body.style.cursor = prevCursor;
      document.body.style.userSelect = prevUserSelect;
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerup", handlePointerUp);
      window.removeEventListener("pointercancel", handlePointerUp);
    };
  }, [isResizingSplit, clampTracksHeight]);

  const handleSplitPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    e.preventDefault();
    const wsEl = workspaceRef.current;
    const scale =
      wsEl && wsEl.clientHeight > 0
        ? wsEl.getBoundingClientRect().height / wsEl.clientHeight
        : 1;
    splitDragRef.current = {
      startY: e.clientY,
      startHeight: effectiveTracksHeight,
      scale: scale || 1,
    };
    setIsResizingSplit(true);
  };

  const totalBeats = project.totalBars * project.beatsPerBar;
  const timelineWidth = totalBeats * TIMELINE_PX_PER_BEAT;
  const timelinePlayheadX = Math.max(
    0,
    Math.min(timelineWidth, playheadBeat * TIMELINE_PX_PER_BEAT)
  );
  const loopStartPx =
    project.loopStartBar * project.beatsPerBar * TIMELINE_PX_PER_BEAT;
  const loopWidthPx =
    (project.loopEndBar - project.loopStartBar) *
    project.beatsPerBar *
    TIMELINE_PX_PER_BEAT;

  const selectedVoiceMeta = VOICE_PRESETS.find(
    (v) => v.id === selectedTrack?.voice
  );

  const selectedNote = useMemo(
    () =>
      selectedTrack?.notes.find((n) => n.id === selectedNoteId) ?? null,
    [selectedTrack, selectedNoteId]
  );

  const playingTrackMidis = useMemo(() => {
    const active = new Set<number>();
    if (!isPlaying || !selectedTrack) return active;
    for (const note of selectedTrack.notes) {
      if (
        playheadBeat >= note.startBeat &&
        playheadBeat < note.startBeat + note.durationBeats
      ) {
        active.add(note.midi);
      }
    }
    return active;
  }, [isPlaying, selectedTrack, playheadBeat]);

  return (
    <div className="max-w-7xl mx-auto h-full flex flex-col gap-3 min-h-[580px]">
      {/* Transport & Project Header Bar */}
      <section className="bg-surface border border-line rounded-[var(--radius-xl)] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-3 shrink-0">
        {/* Left: Sidebar Expand + Project Name + Beat Clock */}
        <div className="flex items-center gap-2.5 min-w-0">
          {sidebarCollapsed && (
            <IconButton
              variant="outline"
              size="sm"
              label="Show navigation sidebar (Ctrl+B)"
              onClick={onExpandSidebar}
              className="hidden md:inline-flex shrink-0"
            >
              <PanelLeftOpen className="w-4 h-4" strokeWidth={1.75} />
            </IconButton>
          )}

          <input
            type="text"
            aria-label="Project title"
            value={project.title}
            onChange={(e) =>
              setProject((p) => ({ ...p, title: e.target.value }))
            }
            className="w-40 sm:w-48 h-8 px-2 text-sm font-display font-semibold text-ink-strong bg-transparent hover:bg-subtle focus:bg-subtle border border-transparent focus:border-line-focus rounded-[var(--radius-md)] focus:outline-none truncate"
          />

          <div className="h-8 px-2.5 flex items-center bg-subtle border border-line rounded-[var(--radius-md)] font-mono tabular-nums text-xs font-semibold text-ink-strong shrink-0">
            {formatBarBeatClock(playheadBeat, project.beatsPerBar)}
          </div>
        </div>

        {/* Center: Transport, BPM, Metronome, Loop */}
        <div className="flex flex-wrap items-center gap-1.5">
          <IconButton
            variant="outline"
            size="sm"
            label="Return to start"
            onClick={() => stopTransport(true)}
          >
            <SkipBack className="w-3.5 h-3.5" strokeWidth={1.75} />
          </IconButton>

          <Button
            variant={isPlaying && !isRecording ? "primary" : "secondary"}
            size="sm"
            onClick={togglePlay}
            title="Play or Pause (Enter)"
          >
            {isPlaying ? (
              <>
                <Pause className="w-3.5 h-3.5 fill-current" strokeWidth={1.75} />
                <span>Pause</span>
              </>
            ) : (
              <>
                <Play className="w-3.5 h-3.5 fill-current" strokeWidth={1.75} />
                <span>Play</span>
              </>
            )}
          </Button>

          <Button
            variant={isRecording ? "danger" : "outline"}
            size="sm"
            onClick={toggleRecord}
            title="Record live keyboard onto armed track (Alt+R)"
          >
            <Circle className="w-3.5 h-3.5 fill-current" strokeWidth={1.75} />
            <span>{isRecording ? "Recording" : "Rec"}</span>
          </Button>

          <IconButton
            variant={metronomeOn ? "solid" : "outline"}
            size="sm"
            label="Toggle metronome"
            onClick={() => setMetronomeOn((v) => !v)}
          >
            <Clock className="w-3.5 h-3.5" strokeWidth={1.75} />
          </IconButton>

          {/* Tempo Stepper */}
          <div className="flex items-center h-8 bg-subtle ring-1 ring-inset ring-line rounded-[var(--radius-md)] px-1 gap-1">
            <button
              type="button"
              aria-label="Decrease tempo"
              onClick={() =>
                setProject((p) => ({ ...p, bpm: Math.max(40, p.bpm - 5) }))
              }
              className="w-5 h-5 flex items-center justify-center text-ink-muted hover:text-ink-strong cursor-pointer"
            >
              <Minus className="w-3 h-3" strokeWidth={2} />
            </button>
            <span className="text-xs font-mono tabular-nums text-ink-strong min-w-[3.4rem] text-center">
              {project.bpm} BPM
            </span>
            <button
              type="button"
              aria-label="Increase tempo"
              onClick={() =>
                setProject((p) => ({ ...p, bpm: Math.min(220, p.bpm + 5) }))
              }
              className="w-5 h-5 flex items-center justify-center text-ink-muted hover:text-ink-strong cursor-pointer"
            >
              <Plus className="w-3 h-3" strokeWidth={2} />
            </button>
          </div>

          {/* Time Signature Toggle */}
          <button
            type="button"
            title="Switch time signature (4/4 or 3/4)"
            onClick={handleToggleTimeSignature}
            className="h-8 px-2 bg-subtle ring-1 ring-inset ring-line rounded-[var(--radius-md)] text-xs font-mono tabular-nums font-medium text-ink-strong hover:bg-hover transition-colors cursor-pointer"
          >
            {project.beatsPerBar}/4
          </button>

          {/* Loop Toggle + Bar Range */}
          <div className="flex items-center gap-1">
            <Button
              variant={project.loopEnabled ? "primary" : "outline"}
              size="sm"
              onClick={() =>
                setProject((p) => ({ ...p, loopEnabled: !p.loopEnabled }))
              }
              title="Loop selected bars"
            >
              <Repeat className="w-3.5 h-3.5" strokeWidth={1.75} />
              <span>Loop</span>
            </Button>

            {project.loopEnabled && (
              <div className="flex items-center h-8 bg-subtle ring-1 ring-inset ring-line rounded-[var(--radius-md)] px-1.5 gap-1 text-xs font-mono tabular-nums text-ink-strong">
                <button
                  type="button"
                  title="Move loop start earlier"
                  onClick={() =>
                    setProject((p) => ({
                      ...p,
                      loopStartBar: Math.max(0, p.loopStartBar - 1),
                    }))
                  }
                  className="px-1 text-ink-muted hover:text-ink-strong cursor-pointer"
                >
                  −
                </button>
                <span>B{project.loopStartBar + 1}</span>
                <button
                  type="button"
                  title="Move loop start later"
                  onClick={() =>
                    setProject((p) => ({
                      ...p,
                      loopStartBar: Math.min(p.loopEndBar - 1, p.loopStartBar + 1),
                    }))
                  }
                  className="px-1 text-ink-muted hover:text-ink-strong cursor-pointer"
                >
                  +
                </button>
                <span className="text-ink-faint">–</span>
                <button
                  type="button"
                  title="Shorten loop end"
                  onClick={() =>
                    setProject((p) => ({
                      ...p,
                      loopEndBar: Math.max(p.loopStartBar + 1, p.loopEndBar - 1),
                    }))
                  }
                  className="px-1 text-ink-muted hover:text-ink-strong cursor-pointer"
                >
                  −
                </button>
                <span>B{project.loopEndBar}</span>
                <button
                  type="button"
                  title="Extend loop end"
                  onClick={() =>
                    setProject((p) => ({
                      ...p,
                      loopEndBar: Math.min(p.totalBars, p.loopEndBar + 1),
                    }))
                  }
                  className="px-1 text-ink-muted hover:text-ink-strong cursor-pointer"
                >
                  +
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Right: Undo/Redo, Bars, Reset, Export WAV */}
        <div className="flex items-center gap-1.5 shrink-0">
          <div className="flex items-center gap-1">
            <IconButton
              variant="outline"
              size="sm"
              label="Undo (Ctrl+Z)"
              disabled={!canUndo}
              onClick={handleUndo}
            >
              <Undo2 className="w-3.5 h-3.5" strokeWidth={1.75} />
            </IconButton>
            <IconButton
              variant="outline"
              size="sm"
              label="Redo (Ctrl+Shift+Z)"
              disabled={!canRedo}
              onClick={handleRedo}
            >
              <Redo2 className="w-3.5 h-3.5" strokeWidth={1.75} />
            </IconButton>
          </div>

          <div className="hidden sm:flex items-center h-8 bg-subtle ring-1 ring-inset ring-line rounded-[var(--radius-md)] px-1 gap-1">
            <button
              type="button"
              aria-label="Remove 4 bars"
              disabled={project.totalBars <= 4}
              onClick={() => {
                pushUndoSnapshot();
                setProject((p) => {
                  const nextTotal = Math.max(4, p.totalBars - 4);
                  return {
                    ...p,
                    totalBars: nextTotal,
                    loopEndBar: Math.min(nextTotal, p.loopEndBar),
                    loopStartBar: Math.min(nextTotal - 1, p.loopStartBar),
                  };
                });
              }}
              className="w-5 h-5 flex items-center justify-center text-ink-muted hover:text-ink-strong disabled:opacity-35 cursor-pointer"
            >
              <Minus className="w-3 h-3" strokeWidth={2} />
            </button>
            <span className="text-xs font-mono tabular-nums text-ink-strong min-w-[3.2rem] text-center">
              {project.totalBars} Bars
            </span>
            <button
              type="button"
              aria-label="Add 4 bars"
              disabled={project.totalBars >= 32}
              onClick={() => {
                pushUndoSnapshot();
                setProject((p) => ({
                  ...p,
                  totalBars: Math.min(32, p.totalBars + 4),
                }));
              }}
              className="w-5 h-5 flex items-center justify-center text-ink-muted hover:text-ink-strong disabled:opacity-35 cursor-pointer"
            >
              <Plus className="w-3 h-3" strokeWidth={2} />
            </button>
          </div>

          <IconButton
            variant="outline"
            size="sm"
            label="Reset Studio session"
            onClick={handleResetProject}
          >
            <RotateCcw className="w-3.5 h-3.5" strokeWidth={1.75} />
          </IconButton>

          <Button
            variant="primary"
            size="sm"
            disabled={isExporting}
            onClick={handleExportWav}
          >
            <Download className="w-3.5 h-3.5" strokeWidth={1.75} />
            <span>{isExporting ? "Rendering..." : "Export .WAV"}</span>
          </Button>
        </div>
      </section>

      {/* Resizable Multi-Track + Key-Editor Workspace */}
      <div ref={workspaceRef} className="flex-1 min-h-0 flex flex-col">
        {/* Multi-Track Arrangement Timeline */}
        <section
          style={{ height: `${effectiveTracksHeight}px` }}
          className="bg-surface border border-line rounded-[var(--radius-xl)] overflow-hidden flex shrink-0"
        >
          {/* Track Controls Column */}
          <div className="w-60 sm:w-72 shrink-0 border-r border-line bg-sidebar flex flex-col min-h-0">
            <div className="h-8 px-3 border-b border-line flex items-center justify-between shrink-0">
              <span className="text-xs font-medium text-ink-muted">Tracks</span>
              <button
                type="button"
                onClick={addTrack}
                className="inline-flex items-center gap-1 text-xs font-medium text-ink-strong hover:opacity-75 cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" strokeWidth={2} />
                <span>Add Track</span>
              </button>
            </div>

            <div
              ref={trackListScrollRef}
              onScroll={() => handleSyncTrackScroll("list")}
              className="flex-1 min-h-0 overflow-y-auto divide-y divide-line-subtle"
            >
            {project.tracks.map((track) => {
              const selected = track.id === selectedTrack?.id;
              const isDimmed = anySolo ? !track.solo : track.mute;
              const isEditing = editingTrackId === track.id;

              return (
                <div
                  key={track.id}
                  onClick={() => {
                    setSelectedTrackId(track.id);
                    setSelectedNoteId(null);
                  }}
                  className={`h-[68px] px-3 py-2 flex flex-col justify-between transition-colors cursor-pointer ${
                    selected ? "bg-hover-strong" : "hover:bg-hover"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 min-w-0">
                    <div className="flex items-center gap-1.5 min-w-0">
                      {isEditing ? (
                        <input
                          type="text"
                          value={editingTrackName}
                          autoFocus
                          onChange={(e) => setEditingTrackName(e.target.value)}
                          onBlur={() => {
                            updateTrack(
                              track.id,
                              { name: editingTrackName.trim() || track.name },
                              true
                            );
                            setEditingTrackId(null);
                          }}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              updateTrack(
                                track.id,
                                { name: editingTrackName.trim() || track.name },
                                true
                              );
                              setEditingTrackId(null);
                            }
                          }}
                          onClick={(e) => e.stopPropagation()}
                          className="w-28 px-1 py-0.5 text-xs font-medium bg-surface border border-line-focus rounded-[var(--radius-xs)] text-ink-strong focus:outline-none"
                        />
                      ) : (
                        <span
                          onDoubleClick={(e) => {
                            e.stopPropagation();
                            setEditingTrackId(track.id);
                            setEditingTrackName(track.name);
                          }}
                          title="Double-click to rename track"
                          className={`text-xs font-medium truncate ${
                            isDimmed ? "text-ink-subtle" : "text-ink-strong"
                          }`}
                        >
                          {track.name}
                        </span>
                      )}
                      {selected && (
                        <span className="text-[10px] font-mono text-ink-subtle shrink-0">
                          · Armed
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        aria-label={`Duplicate ${track.name}`}
                        title="Duplicate track"
                        onClick={(e) => {
                          e.stopPropagation();
                          duplicateTrack(track);
                        }}
                        className="text-ink-faint hover:text-ink-strong transition-colors cursor-pointer"
                      >
                        <Copy className="w-3.5 h-3.5" strokeWidth={1.75} />
                      </button>

                      {project.tracks.length > 1 && (
                        <button
                          type="button"
                          aria-label={`Remove ${track.name}`}
                          title="Delete track"
                          onClick={(e) => {
                            e.stopPropagation();
                            deleteTrack(track.id);
                          }}
                          className="text-ink-faint hover:text-danger-text transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                        </button>
                      )}
                    </div>
                  </div>

                  <div
                    className="flex items-center justify-between gap-1.5"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <select
                      aria-label={`${track.name} instrument`}
                      value={track.voice}
                      onChange={(e) =>
                        updateTrack(
                          track.id,
                          { voice: e.target.value as VoiceId },
                          true
                        )
                      }
                      className="h-6 px-1.5 text-[11px] bg-surface border border-line rounded-[var(--radius-sm)] text-ink-secondary focus:outline-none focus:border-line-focus max-w-[7.5rem] cursor-pointer"
                    >
                      {VOICE_PRESETS.map((v) => (
                        <option key={v.id} value={v.id}>
                          {v.name}
                        </option>
                      ))}
                    </select>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        aria-label={`Mute ${track.name}`}
                        aria-pressed={track.mute}
                        onClick={() => updateTrack(track.id, { mute: !track.mute })}
                        className={`w-6 h-6 text-[10px] font-mono font-semibold rounded-[var(--radius-xs)] transition-colors cursor-pointer ${
                          track.mute
                            ? "bg-accent text-accent-fg"
                            : "bg-surface text-ink-muted ring-1 ring-inset ring-line hover:text-ink-strong"
                        }`}
                      >
                        M
                      </button>
                      <button
                        type="button"
                        aria-label={`Solo ${track.name}`}
                        aria-pressed={track.solo}
                        onClick={() => updateTrack(track.id, { solo: !track.solo })}
                        className={`w-6 h-6 text-[10px] font-mono font-semibold rounded-[var(--radius-xs)] transition-colors cursor-pointer ${
                          track.solo
                            ? "bg-accent text-accent-fg"
                            : "bg-surface text-ink-muted ring-1 ring-inset ring-line hover:text-ink-strong"
                        }`}
                      >
                        S
                      </button>
                    </div>

                    <input
                      type="range"
                      aria-label={`${track.name} volume`}
                      min={0}
                      max={100}
                      value={Math.round(track.volume * 100)}
                      onChange={(e) =>
                        updateTrack(track.id, {
                          volume: Number(e.target.value) / 100,
                        })
                      }
                      className="w-14 accent-[var(--accent-bg)] cursor-pointer"
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Timeline Ruler + Arrangement Note Lanes */}
        <div
          ref={timelineScrollRef}
          className="flex-1 min-w-0 overflow-x-auto relative select-none flex flex-col min-h-0"
        >
          <div
            style={{ width: `${timelineWidth}px` }}
            className="relative flex-1 min-h-0 flex flex-col"
          >
            {/* Bar/Beat Ruler */}
            <div
              onPointerDown={(e) => {
                const rect = e.currentTarget.getBoundingClientRect();
                const x = Math.max(0, Math.min(rect.width, e.clientX - rect.left));
                const beat = Math.floor((x / TIMELINE_PX_PER_BEAT) * 2) / 2;
                handleSeekBeat(beat);
              }}
              className="h-8 shrink-0 border-b border-line bg-subtle-soft relative cursor-pointer"
              title="Click to seek playhead"
            >
              {project.loopEnabled && (
                <div
                  style={{ left: `${loopStartPx}px`, width: `${loopWidthPx}px` }}
                  className="absolute inset-y-0 bg-accent/12 border-b-2 border-ink-strong pointer-events-none"
                />
              )}

              {Array.from({ length: totalBeats }).map((_, beatIdx) => {
                const isBar = beatIdx % project.beatsPerBar === 0;
                const barNum = Math.floor(beatIdx / project.beatsPerBar) + 1;
                return (
                  <div
                    key={beatIdx}
                    style={{ left: `${beatIdx * TIMELINE_PX_PER_BEAT}px` }}
                    className={`absolute top-0 bottom-0 border-l pointer-events-none ${
                      isBar ? "border-line-strong" : "border-line-subtle h-2.5 top-auto"
                    }`}
                  >
                    {isBar && (
                      <span className="px-1.5 text-[11px] font-mono tabular-nums text-ink-muted leading-8">
                        {barNum}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Track Arrangement Lanes */}
            <div
              ref={lanesScrollRef}
              onScroll={() => handleSyncTrackScroll("lanes")}
              className="flex-1 min-h-0 overflow-y-auto divide-y divide-line-subtle"
            >
              {project.tracks.map((track) => {
                const selected = track.id === selectedTrack?.id;
                const isDimmed = anySolo ? !track.solo : track.mute;
                const liveForTrack = selected ? liveRecNotes : [];

                return (
                  <div
                    key={track.id}
                    onClick={() => {
                      setSelectedTrackId(track.id);
                      setSelectedNoteId(null);
                    }}
                    className={`h-[68px] relative cursor-pointer transition-colors ${
                      selected ? "bg-subtle-soft" : "bg-canvas hover:bg-faint"
                    }`}
                  >
                    {/* Bar & beat grid background */}
                    {Array.from({ length: totalBeats }).map((_, beatIdx) => {
                      const isBar = beatIdx % project.beatsPerBar === 0;
                      return (
                        <div
                          key={beatIdx}
                          style={{ left: `${beatIdx * TIMELINE_PX_PER_BEAT}px` }}
                          className={`absolute top-0 bottom-0 border-l pointer-events-none ${
                            isBar ? "border-line" : "border-line-subtle opacity-60"
                          }`}
                        />
                      );
                    })}

                    {/* Note Preview Bars */}
                    <div
                      className={`absolute inset-0 pointer-events-none ${
                        isDimmed ? "opacity-30" : ""
                      }`}
                    >
                      {track.notes.map((note) => {
                        const normPitch = Math.max(
                          0,
                          Math.min(
                            1,
                            (note.midi - PIANO_ROLL_MIN_MIDI) /
                              (PIANO_ROLL_MAX_MIDI - PIANO_ROLL_MIN_MIDI)
                          )
                        );
                        const topPct = 82 - normPitch * 72;
                        const leftPx = note.startBeat * TIMELINE_PX_PER_BEAT;
                        const widthPx = Math.max(
                          4,
                          note.durationBeats * TIMELINE_PX_PER_BEAT
                        );
                        return (
                          <div
                            key={note.id}
                            style={{
                              top: `${topPct}%`,
                              left: `${leftPx}px`,
                              width: `${widthPx}px`,
                            }}
                            className={`absolute h-1.5 rounded-[1px] ${
                              selected ? "bg-ink-strong" : "bg-ink-subtle"
                            }`}
                          />
                        );
                      })}

                      {liveForTrack.map((ln) => {
                        const normPitch = Math.max(
                          0,
                          Math.min(
                            1,
                            (ln.midi - PIANO_ROLL_MIN_MIDI) /
                              (PIANO_ROLL_MAX_MIDI - PIANO_ROLL_MIN_MIDI)
                          )
                        );
                        const topPct = 82 - normPitch * 72;
                        return (
                          <div
                            key={ln.id}
                            style={{
                              top: `${topPct}%`,
                              left: `${ln.startBeat * TIMELINE_PX_PER_BEAT}px`,
                              width: `${Math.max(
                                4,
                                ln.durationBeats * TIMELINE_PX_PER_BEAT
                              )}px`,
                            }}
                            className="absolute h-1.5 rounded-[1px] bg-danger-icon"
                          />
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Playhead Needle across Ruler + Lanes */}
            <div
              style={{ transform: `translateX(${timelinePlayheadX}px)` }}
              className="absolute top-0 bottom-0 left-0 w-0.5 bg-ink-strong z-20 pointer-events-none"
            />
          </div>
        </div>
      </section>

      {/* Draggable Vertical Divider between Tracks and Key-Editor */}
      <div
        role="separator"
        aria-orientation="horizontal"
        aria-label="Resize tracks and key editor"
        aria-valuenow={effectiveTracksHeight}
        aria-valuemin={MIN_TRACKS_HEIGHT}
        aria-valuemax={Math.round(maxTracksHeight)}
        tabIndex={0}
        onPointerDown={handleSplitPointerDown}
        onDoubleClick={() => setTracksHeight(clampTracksHeight(DEFAULT_TRACKS_HEIGHT))}
        onKeyDown={(e) => {
          if (e.key === "ArrowUp") {
            e.preventDefault();
            e.stopPropagation();
            const step = e.shiftKey ? 48 : 16;
            setTracksHeight((h) => clampTracksHeight(h - step));
          } else if (e.key === "ArrowDown") {
            e.preventDefault();
            e.stopPropagation();
            const step = e.shiftKey ? 48 : 16;
            setTracksHeight((h) => clampTracksHeight(h + step));
          }
        }}
        title="Drag to resize tracks and key editor (double-click to reset)"
        className="group h-3 shrink-0 flex items-center justify-center cursor-row-resize select-none touch-none focus:outline-none"
      >
        <div
          className={`h-1 rounded-full transition-all ${
            isResizingSplit
              ? "w-16 bg-ink-strong"
              : "w-10 bg-line-strong group-hover:w-14 group-hover:bg-ink-muted group-focus-visible:w-14 group-focus-visible:bg-ink-strong"
          }`}
        />
      </div>

      {/* Piano Roll + Optional Playable Keyboard Dock */}
      <section className="bg-surface border border-line rounded-[var(--radius-xl)] overflow-hidden flex flex-col flex-1 min-h-[150px]">
        {/* Piano Roll Header Toolbar */}
        <div className="px-4 py-2 border-b border-line bg-subtle-soft flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2 text-xs min-w-0">
            <span className="font-display font-semibold text-ink-strong truncate">
              {selectedTrack?.name ?? "Track"}
            </span>
            <span aria-hidden="true" className="text-ink-faint">
              ·
            </span>
            <span className="text-ink-muted whitespace-nowrap">
              {selectedVoiceMeta?.name ?? "Concert Grand"}
            </span>
            <span aria-hidden="true" className="text-ink-faint">
              ·
            </span>
            <span className="font-mono tabular-nums text-ink-subtle whitespace-nowrap">
              {selectedTrack?.notes.length ?? 0} notes
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
            {/* Draw / Erase Segmented Tool */}
            <div className="flex items-center p-0.5 bg-subtle ring-1 ring-inset ring-line rounded-[var(--radius-md)]">
              <button
                type="button"
                onClick={() => setTool("draw")}
                className={`px-2 py-1 flex items-center gap-1 text-xs rounded-[var(--radius-sm)] transition-colors cursor-pointer whitespace-nowrap ${
                  tool === "draw"
                    ? "bg-elevated text-ink-strong font-medium ring-1 ring-inset ring-line"
                    : "text-ink-muted hover:text-ink-strong"
                }`}
              >
                <Pencil className="w-3 h-3" strokeWidth={1.75} />
                <span>Draw</span>
              </button>
              <button
                type="button"
                onClick={() => setTool("erase")}
                className={`px-2 py-1 flex items-center gap-1 text-xs rounded-[var(--radius-sm)] transition-colors cursor-pointer whitespace-nowrap ${
                  tool === "erase"
                    ? "bg-elevated text-ink-strong font-medium ring-1 ring-inset ring-line"
                    : "text-ink-muted hover:text-ink-strong"
                }`}
              >
                <Eraser className="w-3 h-3" strokeWidth={1.75} />
                <span>Erase</span>
              </button>
            </div>

            {/* Snap Grid Selector */}
            <div className="flex items-center p-0.5 bg-subtle ring-1 ring-inset ring-line rounded-[var(--radius-md)]">
              {SNAP_OPTIONS.map((opt) => (
                <button
                  key={opt.label}
                  type="button"
                  onClick={() => setSnap(opt.value)}
                  className={`px-2 py-1 text-[11px] font-mono rounded-[var(--radius-sm)] transition-colors cursor-pointer whitespace-nowrap ${
                    snap === opt.value
                      ? "bg-elevated text-ink-strong font-medium ring-1 ring-inset ring-line"
                      : "text-ink-muted hover:text-ink-strong"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <Button
              variant="outline"
              size="xs"
              disabled={!selectedTrack || selectedTrack.notes.length === 0}
              onClick={quantizeSelectedTrack}
              title="Snap all notes on this track to grid"
            >
              Quantize
            </Button>

            <Button
              variant="outline"
              size="xs"
              disabled={!selectedTrack || selectedTrack.notes.length === 0}
              onClick={clearSelectedTrack}
            >
              Clear
            </Button>

            {/* Horizontal Zoom & Follow Playhead */}
            <div className="flex items-center p-0.5 bg-subtle ring-1 ring-inset ring-line rounded-[var(--radius-md)]">
              <button
                type="button"
                aria-label="Zoom out piano roll"
                title="Zoom out piano roll"
                disabled={rollPxPerBeat <= ROLL_ZOOM_LEVELS[0]}
                onClick={() => {
                  const idx = ROLL_ZOOM_LEVELS.indexOf(
                    rollPxPerBeat as (typeof ROLL_ZOOM_LEVELS)[number]
                  );
                  if (idx > 0) setRollPxPerBeat(ROLL_ZOOM_LEVELS[idx - 1]);
                }}
                className="w-6 h-6 flex items-center justify-center text-ink-muted hover:text-ink-strong disabled:opacity-35 cursor-pointer"
              >
                <ZoomOut className="w-3.5 h-3.5" strokeWidth={1.75} />
              </button>
              <button
                type="button"
                aria-label="Zoom in piano roll"
                title="Zoom in piano roll"
                disabled={
                  rollPxPerBeat >= ROLL_ZOOM_LEVELS[ROLL_ZOOM_LEVELS.length - 1]
                }
                onClick={() => {
                  const idx = ROLL_ZOOM_LEVELS.indexOf(
                    rollPxPerBeat as (typeof ROLL_ZOOM_LEVELS)[number]
                  );
                  if (idx >= 0 && idx < ROLL_ZOOM_LEVELS.length - 1) {
                    setRollPxPerBeat(ROLL_ZOOM_LEVELS[idx + 1]);
                  }
                }}
                className="w-6 h-6 flex items-center justify-center text-ink-muted hover:text-ink-strong disabled:opacity-35 cursor-pointer"
              >
                <ZoomIn className="w-3.5 h-3.5" strokeWidth={1.75} />
              </button>
            </div>

            <IconButton
              variant={followPlayhead ? "solid" : "outline"}
              size="xs"
              label={
                followPlayhead
                  ? "Following playhead during playback"
                  : "Follow playhead during playback"
              }
              aria-pressed={followPlayhead}
              onClick={() => setFollowPlayhead((v) => !v)}
              className="w-7 h-7"
            >
              <ArrowRightToLine className="w-3.5 h-3.5" strokeWidth={1.75} />
            </IconButton>

            <button
              type="button"
              onClick={() => setShowKeyboard((v) => !v)}
              aria-pressed={showKeyboard}
              className={`h-7 px-2.5 flex items-center gap-1.5 text-xs font-medium rounded-[var(--radius-md)] transition-colors cursor-pointer whitespace-nowrap ${
                showKeyboard
                  ? "bg-accent text-accent-fg"
                  : "bg-surface text-ink-secondary ring-1 ring-inset ring-line hover:bg-hover hover:text-ink-strong"
              }`}
            >
              <KeyboardIcon className="w-3.5 h-3.5" strokeWidth={1.75} />
              <span>Keys</span>
            </button>
          </div>
        </div>

        {/* Selected Note Inspector / Track Transpose Sub-Bar */}
        <div className="px-4 h-8 border-b border-line bg-canvas flex items-center justify-between gap-3 text-[11px] shrink-0 overflow-x-auto">
          {selectedNote ? (
            <>
              <div className="flex items-center gap-3 font-mono tabular-nums text-ink-secondary shrink-0">
                <span className="font-semibold text-ink-strong">
                  {midiToNoteName(selectedNote.midi)}
                </span>
                <span className="text-ink-subtle">
                  Beat {(selectedNote.startBeat + 1).toFixed(2)}
                </span>
                <span className="text-ink-subtle">
                  Len {selectedNote.durationBeats.toFixed(2)}b
                </span>
                <label className="flex items-center gap-2 text-ink-muted">
                  <span>Vel</span>
                  <input
                    type="range"
                    aria-label="Selected note velocity"
                    min={20}
                    max={100}
                    value={Math.round(selectedNote.velocity * 100)}
                    onPointerDown={pushUndoSnapshot}
                    onChange={(e) =>
                      updateNoteInSelected(selectedNote.id, {
                        velocity: Number(e.target.value) / 100,
                      })
                    }
                    className="w-20 accent-[var(--accent-bg)] cursor-pointer"
                  />
                  <span className="w-8 text-ink-strong">
                    {Math.round(selectedNote.velocity * 100)}%
                  </span>
                </label>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <Button
                  variant="outline"
                  size="xs"
                  onClick={() => nudgeSelectedNotePitch(-1)}
                  title="Move note down 1 semitone (ArrowDown)"
                >
                  −1
                </Button>
                <Button
                  variant="outline"
                  size="xs"
                  onClick={() => nudgeSelectedNotePitch(1)}
                  title="Move note up 1 semitone (ArrowUp)"
                >
                  +1
                </Button>
                <Button
                  variant="outline"
                  size="xs"
                  onClick={duplicateSelectedNote}
                  title="Duplicate selected note (Ctrl+D)"
                >
                  <Copy className="w-3 h-3" strokeWidth={1.75} />
                  <span>Duplicate</span>
                </Button>
                <Button
                  variant="outline"
                  size="xs"
                  onClick={() => {
                    pushUndoSnapshot();
                    deleteNoteInSelected(selectedNote.id);
                  }}
                  title="Delete selected note (Del)"
                >
                  <Trash2 className="w-3 h-3" strokeWidth={1.75} />
                  <span>Delete</span>
                </Button>
              </div>
            </>
          ) : (
            <>
              <span className="text-ink-subtle truncate">
                Drag grid to draw notes · Right-click or double-click a note to erase · Click ruler to scrub
              </span>
              <div className="flex items-center gap-1 shrink-0">
                <span className="text-ink-subtle mr-1">Transpose</span>
                <Button
                  variant="outline"
                  size="xs"
                  disabled={!selectedTrack || selectedTrack.notes.length === 0}
                  onClick={() => transposeSelectedTrack(-12)}
                  title="Transpose track down 1 octave"
                >
                  −Oct
                </Button>
                <Button
                  variant="outline"
                  size="xs"
                  disabled={!selectedTrack || selectedTrack.notes.length === 0}
                  onClick={() => transposeSelectedTrack(-1)}
                  title="Transpose track down 1 semitone"
                >
                  −1
                </Button>
                <Button
                  variant="outline"
                  size="xs"
                  disabled={!selectedTrack || selectedTrack.notes.length === 0}
                  onClick={() => transposeSelectedTrack(1)}
                  title="Transpose track up 1 semitone"
                >
                  +1
                </Button>
                <Button
                  variant="outline"
                  size="xs"
                  disabled={!selectedTrack || selectedTrack.notes.length === 0}
                  onClick={() => transposeSelectedTrack(12)}
                  title="Transpose track up 1 octave"
                >
                  +Oct
                </Button>
              </div>
            </>
          )}
        </div>

        {/* Interactive Piano Roll */}
        <PianoRoll
          notes={selectedTrack?.notes ?? []}
          liveNotes={liveRecNotes}
          playingMidis={playingTrackMidis}
          isPlaying={isPlaying}
          followPlayhead={followPlayhead}
          pxPerBeat={rollPxPerBeat}
          totalBars={project.totalBars}
          beatsPerBar={project.beatsPerBar}
          snap={snap}
          tool={tool}
          playheadBeat={playheadBeat}
          loopEnabled={project.loopEnabled}
          loopStartBar={project.loopStartBar}
          loopEndBar={project.loopEndBar}
          selectedNoteId={selectedNoteId}
          onSelectNote={setSelectedNoteId}
          onBeginInteraction={pushUndoSnapshot}
          onAddNote={addNoteToSelected}
          onUpdateNote={updateNoteInSelected}
          onDeleteNote={deleteNoteInSelected}
          onAuditionStart={(midi) => {
            if (!selectedTrack) return;
            const gain =
              getEffectiveTrackGain(selectedTrack, project.tracks) ||
              selectedTrack.volume;
            pianoEngine.triggerLiveTrackNote(
              selectedTrack.id,
              `audition:${midi}`,
              midi,
              settings.velocity,
              selectedTrack.voice,
              gain
            );
          }}
          onAuditionStop={(midi) => {
            pianoEngine.releaseLiveTrackNote(`audition:${midi}`);
          }}
          onSeekBeat={handleSeekBeat}
          velocity={settings.velocity}
        />

        {/* Embedded Live-Recordable Piano Keyboard */}
        {showKeyboard && (
          <div className="border-t border-line shrink-0">
            <PianoKeyboard
              keys={keys}
              activeNotes={liveActiveNotes}
              sustainedNotes={sustainedLiveNotes}
              highlightedNotes={playingTrackMidis}
              qwertyOctave={settings.qwertyOctave}
              keyboardMode={settings.keyboardMode}
              labelMode={settings.keyLabelMode}
              onNoteOn={handleStudioNoteOn}
              onNoteOff={handleStudioNoteOff}
              heightClass="h-28 sm:h-32"
            />
          </div>
        )}
      </section>
      </div>
    </div>
  );
}
