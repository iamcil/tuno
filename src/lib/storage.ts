import type {
  AppSettings,
  Recording,
  SoundPreset,
  StudioProject,
  ThemeMode,
} from "../types/piano";
import {
  DEFAULT_SETTINGS,
  VOICE_PRESETS,
  clampOctaveCount,
  clampStartOctave,
} from "./constants";

const THEME_KEY = "klavier_theme";
const ZOOM_KEY = "klavier_app_zoom";
const SETTINGS_KEY = "klavier_settings";
const RECORDINGS_KEY = "klavier_recordings";
const PRESETS_KEY = "klavier_sound_presets";
const STUDIO_PROJECT_KEY = "klavier_studio_project";

export function getStoredTheme(): ThemeMode {
  try {
    const val = localStorage.getItem(THEME_KEY);
    if (val === "dark" || val === "light") return val;
    if (
      window.matchMedia &&
      window.matchMedia("(prefers-color-scheme: dark)").matches
    ) {
      return "dark";
    }
  } catch {
    // ignore storage errors
  }
  return "light";
}

export function setStoredTheme(theme: ThemeMode): void {
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {
    // ignore
  }
  if (theme === "dark") {
    document.documentElement.classList.add("dark");
  } else {
    document.documentElement.classList.remove("dark");
  }
}

export function getStoredZoom(): number {
  try {
    const raw = localStorage.getItem(ZOOM_KEY);
    if (!raw) return 1;
    const num = Number(raw);
    if (Number.isFinite(num) && num >= 0.7 && num <= 1.8) {
      return num;
    }
  } catch {
    // ignore
  }
  return 1;
}

export function setStoredZoom(zoom: number): void {
  try {
    localStorage.setItem(ZOOM_KEY, String(zoom));
  } catch {
    // ignore
  }
}

export function getStoredSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<AppSettings>;
    const octaveCount = clampOctaveCount(
      typeof parsed.octaveCount === "number"
        ? parsed.octaveCount
        : DEFAULT_SETTINGS.octaveCount
    );
    const startOctave = clampStartOctave(
      typeof parsed.startOctave === "number"
        ? parsed.startOctave
        : DEFAULT_SETTINGS.startOctave,
      octaveCount
    );
    const validVoices = new Set(VOICE_PRESETS.map((v) => v.id));
    const voice =
      parsed.voice && validVoices.has(parsed.voice)
        ? parsed.voice
        : DEFAULT_SETTINGS.voice;
    return {
      ...DEFAULT_SETTINGS,
      ...parsed,
      voice,
      octaveCount,
      startOctave,
      keyboardMode:
        parsed.keyboardMode === "virtualpiano" || parsed.keyboardMode === "daw"
          ? parsed.keyboardMode
          : DEFAULT_SETTINGS.keyboardMode,
      midiEnabled:
        typeof parsed.midiEnabled === "boolean"
          ? parsed.midiEnabled
          : DEFAULT_SETTINGS.midiEnabled,
      midiInputId:
        typeof parsed.midiInputId === "string" && parsed.midiInputId.length > 0
          ? parsed.midiInputId
          : DEFAULT_SETTINGS.midiInputId,
      midiVelocitySensitive:
        typeof parsed.midiVelocitySensitive === "boolean"
          ? parsed.midiVelocitySensitive
          : DEFAULT_SETTINGS.midiVelocitySensitive,
    };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function setStoredSettings(settings: AppSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // ignore
  }
}

export function getStoredRecordings(): Recording[] {
  try {
    const raw = localStorage.getItem(RECORDINGS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function setStoredRecordings(recordings: Recording[]): void {
  try {
    localStorage.setItem(RECORDINGS_KEY, JSON.stringify(recordings));
  } catch {
    // ignore
  }
}

export function getStoredCustomPresets(): SoundPreset[] {
  try {
    const raw = localStorage.getItem(PRESETS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function setStoredCustomPresets(presets: SoundPreset[]): void {
  try {
    localStorage.setItem(PRESETS_KEY, JSON.stringify(presets));
  } catch {
    // ignore
  }
}

export function createDefaultStudioProject(): StudioProject {
  return {
    id: `proj_${Date.now()}`,
    title: "Untitled Piano Session",
    bpm: 110,
    beatsPerBar: 4,
    totalBars: 8,
    loopEnabled: false,
    loopStartBar: 0,
    loopEndBar: 4,
    updatedAt: new Date().toISOString(),
    tracks: [
      {
        id: "track_1",
        name: "Piano 1",
        voice: "grand",
        volume: 0.85,
        mute: false,
        solo: false,
        notes: [],
      },
      {
        id: "track_2",
        name: "Piano 2",
        voice: "rhodes",
        volume: 0.8,
        mute: false,
        solo: false,
        notes: [],
      },
    ],
  };
}

export function getStoredStudioProject(): StudioProject {
  try {
    const raw = localStorage.getItem(STUDIO_PROJECT_KEY);
    if (!raw) return createDefaultStudioProject();
    const parsed = JSON.parse(raw) as Partial<StudioProject>;
    if (!parsed || !Array.isArray(parsed.tracks) || parsed.tracks.length === 0) {
      return createDefaultStudioProject();
    }
    const totalBars =
      typeof parsed.totalBars === "number"
        ? Math.max(4, Math.min(32, parsed.totalBars))
        : 8;
    const loopStartBar =
      typeof parsed.loopStartBar === "number"
        ? Math.max(0, Math.min(totalBars - 1, parsed.loopStartBar))
        : 0;
    const loopEndBar =
      typeof parsed.loopEndBar === "number"
        ? Math.max(loopStartBar + 1, Math.min(totalBars, parsed.loopEndBar))
        : Math.min(4, totalBars);

    return {
      id: parsed.id || `proj_${Date.now()}`,
      title: parsed.title || "Untitled Piano Session",
      bpm:
        typeof parsed.bpm === "number"
          ? Math.max(40, Math.min(220, parsed.bpm))
          : 110,
      beatsPerBar: parsed.beatsPerBar === 3 ? 3 : 4,
      totalBars,
      loopEnabled: Boolean(parsed.loopEnabled),
      loopStartBar,
      loopEndBar,
      updatedAt: parsed.updatedAt || new Date().toISOString(),
      tracks: parsed.tracks.map((t, idx) => ({
        id: t.id || `track_${idx + 1}`,
        name: t.name || `Piano ${idx + 1}`,
        voice: t.voice || "grand",
        volume: typeof t.volume === "number" ? Math.max(0, Math.min(1, t.volume)) : 0.85,
        mute: Boolean(t.mute),
        solo: Boolean(t.solo),
        notes: Array.isArray(t.notes) ? t.notes : [],
      })),
    };
  } catch {
    return createDefaultStudioProject();
  }
}

export function setStoredStudioProject(project: StudioProject): void {
  try {
    localStorage.setItem(STUDIO_PROJECT_KEY, JSON.stringify(project));
  } catch {
    // ignore
  }
}
