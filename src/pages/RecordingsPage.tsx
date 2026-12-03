import { useEffect, useMemo, useRef, useState } from "react";
import {
  Download,
  Edit3,
  Play,
  Square,
  Trash2,
  Upload,
} from "lucide-react";
import type { KeyLabelMode, KeyboardMode, PianoKeyInfo, Recording } from "../types/piano";
import { VOICE_PRESETS } from "../lib/constants";
import { pianoEngine } from "../audio/pianoEngine";
import { PageHeading } from "../components/layout/PageHeading";
import { Button } from "../components/ui/Button";
import { IconButton } from "../components/ui/IconButton";
import { Modal } from "../components/ui/Modal";
import { AlertBanner } from "../components/ui/AlertBanner";
import { PianoKeyboard } from "../components/piano/PianoKeyboard";

interface RecordingsPageProps {
  keys: PianoKeyInfo[];
  recordings: Recording[];
  onRenameRecording: (id: string, title: string) => void;
  onDeleteRecording: (id: string) => void;
  onImportRecording: (recording: Recording) => void;
  onOpenStudio: () => void;
  globalActiveNotes: Set<number>;
  sustainedNotes: Set<number>;
  qwertyOctave: number;
  keyboardMode: KeyboardMode;
  labelMode: KeyLabelMode;
  onGlobalNoteOn: (midi: number) => void;
  onGlobalNoteOff: (midi: number) => void;
  sidebarCollapsed: boolean;
  onExpandSidebar: () => void;
}

function formatDuration(ms: number): string {
  const totalSeconds = Math.max(0, ms / 1000);
  const mins = Math.floor(totalSeconds / 60);
  const secs = (totalSeconds % 60).toFixed(1).padStart(4, "0");
  return `${String(mins).padStart(2, "0")}:${secs}`;
}

export function RecordingsPage({
  keys,
  recordings,
  onRenameRecording,
  onDeleteRecording,
  onImportRecording,
  onOpenStudio,
  globalActiveNotes,
  sustainedNotes,
  qwertyOctave,
  keyboardMode,
  labelMode,
  onGlobalNoteOn,
  onGlobalNoteOff,
  sidebarCollapsed,
  onExpandSidebar,
}: RecordingsPageProps) {
  const [playingId, setPlayingId] = useState<string | null>(null);
  const [speed, setSpeed] = useState<number>(1);
  const [playbackNotes, setPlaybackNotes] = useState<Set<number>>(new Set());
  const [renameTarget, setRenameTarget] = useState<Recording | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const [importError, setImportError] = useState<string | null>(null);

  const timersRef = useRef<number[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const stopPlayback = () => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
    pianoEngine.setSustainPedal(false);
    pianoEngine.stopAll();
    setPlaybackNotes(new Set());
    setPlayingId(null);
  };

  useEffect(() => {
    return () => {
      timersRef.current.forEach((id) => window.clearTimeout(id));
      pianoEngine.setSustainPedal(false);
      pianoEngine.stopAll();
    };
  }, []);

  const combinedActiveNotes = useMemo(() => {
    if (playbackNotes.size === 0) return globalActiveNotes;
    const merged = new Set(globalActiveNotes);
    playbackNotes.forEach((m) => merged.add(m));
    return merged;
  }, [globalActiveNotes, playbackNotes]);

  const schedulePlayback = (rec: Recording, playbackSpeed: number) => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
    pianoEngine.setSustainPedal(false);
    pianoEngine.stopAll();
    setPlaybackNotes(new Set());

    setPlayingId(rec.id);

    let maxTime = 0;
    rec.events.forEach((ev) => {
      const t = ev.timeMs / playbackSpeed;
      maxTime = Math.max(maxTime, t);

      const id = window.setTimeout(() => {
        if (ev.type === "noteon" && ev.midi !== undefined) {
          pianoEngine.noteOn(ev.midi, ev.velocity ?? 0.85, rec.voice);
          setPlaybackNotes((prev) => {
            const next = new Set(prev);
            next.add(ev.midi!);
            return next;
          });
        } else if (ev.type === "noteoff" && ev.midi !== undefined) {
          pianoEngine.noteOff(ev.midi);
          setPlaybackNotes((prev) => {
            const next = new Set(prev);
            next.delete(ev.midi!);
            return next;
          });
        } else if (ev.type === "sustain" && ev.sustain !== undefined) {
          pianoEngine.setSustainPedal(ev.sustain);
        }
      }, t);
      timersRef.current.push(id);
    });

    const endId = window.setTimeout(() => {
      stopPlayback();
    }, maxTime + 450);
    timersRef.current.push(endId);
  };

  const handleTogglePlay = (rec: Recording) => {
    if (playingId === rec.id) {
      stopPlayback();
      return;
    }
    schedulePlayback(rec, speed);
  };

  const handleExport = (rec: Recording) => {
    const blob = new Blob([JSON.stringify(rec, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${rec.title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.tuno.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setImportError(null);
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as Partial<Recording>;
      if (!parsed.title || !Array.isArray(parsed.events)) {
        setImportError("Invalid recording file. Expected Tuno JSON format.");
        return;
      }

      const newRec: Recording = {
        id: `rec_${Date.now()}`,
        title: parsed.title,
        createdAt: parsed.createdAt || new Date().toISOString(),
        durationMs: typeof parsed.durationMs === "number" ? parsed.durationMs : 0,
        voice: parsed.voice || "grand",
        noteCount:
          typeof parsed.noteCount === "number"
            ? parsed.noteCount
            : parsed.events.filter((ev) => ev.type === "noteon").length,
        events: parsed.events,
      };
      onImportRecording(newRec);
    } catch {
      setImportError("Could not parse JSON recording file.");
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const openRename = (rec: Recording) => {
    setRenameTarget(rec);
    setRenameValue(rec.title);
  };

  const submitRename = (e: React.FormEvent) => {
    e.preventDefault();
    if (!renameTarget) return;
    onRenameRecording(renameTarget.id, renameValue.trim() || renameTarget.title);
    setRenameTarget(null);
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <PageHeading
        title="Recordings"
        sidebarCollapsed={sidebarCollapsed}
        onExpandSidebar={onExpandSidebar}
        actions={
          <>
            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              onChange={handleImportFile}
              className="hidden"
            />
            <Button
              variant="outline"
              size="sm"
              onClick={() => fileInputRef.current?.click()}
            >
              <Upload className="w-3.5 h-3.5" strokeWidth={1.75} />
              <span>Import JSON</span>
            </Button>
          </>
        }
      />

      {importError && <AlertBanner variant="danger">{importError}</AlertBanner>}

      {/* Active Playback Visualizer */}
      {playingId && (
        <section className="bg-surface border border-line rounded-[var(--radius-xl)] overflow-hidden">
          <div className="px-4 py-2.5 border-b border-line flex items-center justify-between text-xs">
            <span className="font-medium text-ink-strong">
              Playing:{" "}
              {recordings.find((r) => r.id === playingId)?.title ?? "Recording"}
            </span>
            <div className="flex items-center gap-2">
              <span className="font-mono tabular-nums text-ink-subtle">
                {speed.toFixed(2)}x
              </span>
              <Button variant="outline" size="xs" onClick={stopPlayback}>
                <Square className="w-3 h-3 fill-current" strokeWidth={1.75} />
                <span>Stop</span>
              </Button>
            </div>
          </div>
          <PianoKeyboard
            keys={keys}
            activeNotes={combinedActiveNotes}
            sustainedNotes={sustainedNotes}
            qwertyOctave={qwertyOctave}
            keyboardMode={keyboardMode}
            labelMode={labelMode}
            onNoteOn={onGlobalNoteOn}
            onNoteOff={onGlobalNoteOff}
            heightClass="h-40"
          />
        </section>
      )}

      {/* List or Empty State */}
      {recordings.length === 0 ? (
        <div className="bg-faint border border-line rounded-[var(--radius-xl)] p-10 text-center">
          <h2 className="font-display text-base font-semibold text-ink-strong">
            No saved recordings yet
          </h2>
          <p className="mt-1 text-xs text-ink-subtle max-w-md mx-auto">
            Press Record while playing the piano to save a performance here.
          </p>
          <div className="mt-5">
            <Button variant="primary" size="sm" onClick={onOpenStudio}>
              Back to Piano
            </Button>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {/* Speed Slider Bar (0.25x to 3.00x) */}
          <div className="bg-surface border border-line rounded-[var(--radius-xl)] px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <span className="text-xs font-medium text-ink-muted">
                Playback Speed
              </span>
              <span className="text-2xs font-mono tabular-nums text-ink-subtle">
                ({recordings.length} {recordings.length === 1 ? "take" : "takes"})
              </span>
            </div>

            <div className="flex items-center gap-3 w-full sm:w-72">
              <span className="text-2xs font-mono tabular-nums text-ink-faint">
                0.25x
              </span>
              <input
                type="range"
                aria-label="Recording playback speed"
                min={0.25}
                max={3}
                step={0.05}
                value={speed}
                onChange={(e) => {
                  const nextSpeed = Number(e.target.value);
                  setSpeed(nextSpeed);
                }}
                className="w-full accent-[var(--accent-bg)] cursor-pointer"
              />
              <span className="text-2xs font-mono tabular-nums text-ink-faint">
                3x
              </span>
              <span className="text-xs font-mono tabular-nums font-medium text-ink-strong min-w-[3rem] text-right">
                {speed.toFixed(2)}x
              </span>
              {speed !== 1 && (
                <Button
                  variant="outline"
                  size="xs"
                  onClick={() => setSpeed(1)}
                >
                  1x
                </Button>
              )}
            </div>
          </div>

          <div className="bg-surface border border-line rounded-[var(--radius-xl)] divide-y divide-line-subtle">
            {recordings.map((rec) => {
              const isPlaying = playingId === rec.id;
              const voiceName =
                VOICE_PRESETS.find((v) => v.id === rec.voice)?.name ?? rec.voice;
              const dateLabel = new Date(rec.createdAt).toLocaleDateString(undefined, {
                month: "short",
                day: "numeric",
                year: "numeric",
              });

              return (
                <div
                  key={rec.id}
                  className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-ink-strong truncate">
                      {rec.title}
                    </div>
                    <div className="mt-1 text-xs font-mono tabular-nums text-ink-subtle">
                      {formatDuration(rec.durationMs)} · {rec.noteCount} notes ·{" "}
                      {voiceName} · {dateLabel}
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <Button
                      variant={isPlaying ? "primary" : "secondary"}
                      size="xs"
                      onClick={() => handleTogglePlay(rec)}
                    >
                      {isPlaying ? (
                        <>
                          <Square className="w-3 h-3 fill-current" strokeWidth={1.75} />
                          <span>Stop</span>
                        </>
                      ) : (
                        <>
                          <Play className="w-3 h-3" strokeWidth={1.75} />
                          <span>Play</span>
                        </>
                      )}
                    </Button>

                    <IconButton
                      variant="outline"
                      size="sm"
                      label="Rename recording"
                      onClick={() => openRename(rec)}
                    >
                      <Edit3 className="w-3.5 h-3.5" strokeWidth={1.75} />
                    </IconButton>

                    <IconButton
                      variant="outline"
                      size="sm"
                      label="Export JSON"
                      onClick={() => handleExport(rec)}
                    >
                      <Download className="w-3.5 h-3.5" strokeWidth={1.75} />
                    </IconButton>

                    <IconButton
                      variant="outline"
                      size="sm"
                      label="Delete recording"
                      onClick={() => {
                        if (isPlaying) stopPlayback();
                        onDeleteRecording(rec.id);
                      }}
                    >
                      <Trash2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                    </IconButton>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Rename Modal */}
      <Modal
        open={renameTarget !== null}
        onClose={() => setRenameTarget(null)}
        title="Rename Recording"
      >
        <form onSubmit={submitRename} className="space-y-4">
          <input
            type="text"
            value={renameValue}
            onChange={(e) => setRenameValue(e.target.value)}
            autoFocus
            className="w-full h-10 px-3 text-sm bg-subtle border border-line rounded-[var(--radius-lg)] text-ink focus:outline-none focus:border-line-focus"
          />
          <div className="flex items-center justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setRenameTarget(null)}
            >
              Cancel
            </Button>
            <Button type="submit" variant="primary">
              Save
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
