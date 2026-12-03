import type { VoiceId } from "../types/piano";
import { midiToFreq } from "../lib/constants";

interface ActiveVoice {
  midi: number;
  stop: (immediate?: boolean) => void;
}

interface ScheduledVoiceHandle {
  endTime: number;
  cancel: () => void;
}

export interface SoundShapingParams {
  brightness: number; // 0..1
  attack: number; // 0..1
  decay: number; // 0..1
  detune: number; // 0..1
  stereoWidth: number; // 0..1
}

export function createRoomImpulseBuffer(
  ctx: BaseAudioContext,
  durationSec: number,
  decay: number
): AudioBuffer {
  const sampleRate = ctx.sampleRate;
  const length = Math.floor(sampleRate * durationSec);
  const impulse = ctx.createBuffer(2, length, sampleRate);

  for (let ch = 0; ch < 2; ch++) {
    const data = impulse.getChannelData(ch);
    // Deterministic PRNG seeded per channel so offline export matches cleanly
    let seed = ch === 0 ? 1337 : 7331;
    for (let i = 0; i < length; i++) {
      seed = (seed * 16807) % 2147483647;
      const rand = (seed / 2147483647) * 2 - 1;
      const t = i / length;
      const env = Math.pow(1 - t, decay);
      data[i] = rand * env * 0.55;
    }
  }
  return impulse;
}

function triggerHammerTransientNode(
  ctx: BaseAudioContext,
  now: number,
  freq: number,
  level: number,
  target: AudioNode
): void {
  const bufferSize = Math.max(64, Math.floor(ctx.sampleRate * 0.028));
  const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let seed = 4242;
  for (let i = 0; i < bufferSize; i++) {
    seed = (seed * 16807) % 2147483647;
    const rand = (seed / 2147483647) * 2 - 1;
    const env = Math.pow(1 - i / bufferSize, 3);
    data[i] = rand * env;
  }

  const noise = ctx.createBufferSource();
  noise.buffer = buffer;

  const bp = ctx.createBiquadFilter();
  bp.type = "bandpass";
  bp.frequency.setValueAtTime(Math.min(4500, Math.max(300, freq * 2.2)), now);
  bp.Q.value = 1.4;

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(Math.max(0.0001, level), now);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.026);

  noise.connect(bp);
  bp.connect(gain);
  gain.connect(target);
  noise.start(now);
  noise.stop(now + 0.03);
}

export interface RenderPianoNoteOptions {
  midi: number;
  velocity: number;
  voice: VoiceId;
  shaping: SoundShapingParams;
  startTime: number;
  durationSec?: number;
  dryTarget: AudioNode;
  wetTarget?: AudioNode | null;
}

export interface RenderedPianoNoteHandle {
  endTime: number;
  stop: (immediate?: boolean) => void;
}

export function renderPianoNote(
  ctx: BaseAudioContext,
  opts: RenderPianoNoteOptions
): RenderedPianoNoteHandle {
  const {
    midi,
    velocity,
    voice,
    shaping,
    startTime,
    durationSec,
    dryTarget,
    wetTarget,
  } = opts;

  const now = startTime;
  const freq = midiToFreq(midi);
  const vel = Math.max(0.15, Math.min(1, velocity));
  const { brightness, attack, decay, detune, stereoWidth } = shaping;

  const pan = ctx.createStereoPanner();
  const normalizedPos = Math.max(-1, Math.min(1, (midi - 60) / 28));
  pan.pan.setValueAtTime(normalizedPos * 0.72 * stereoWidth, now);

  const noteFilter = ctx.createBiquadFilter();
  noteFilter.type = "lowpass";
  noteFilter.Q.value = 0.7 + brightness * 0.6;

  const masterNoteGain = ctx.createGain();
  masterNoteGain.connect(noteFilter);
  noteFilter.connect(pan);
  pan.connect(dryTarget);
  if (wetTarget) {
    pan.connect(wetTarget);
  }

  const nodesToClean: AudioNode[] = [masterNoteGain, noteFilter, pan];
  const oscs: OscillatorNode[] = [];
  let released = false;

  const attackSec = 0.075 - attack * 0.072;
  const decayMultiplier = 0.3 + decay * 1.55;
  const detuneSpread = detune * 18;
  const brightMult = 0.35 + brightness * 1.85;

  const registerOsc = (
    type: OscillatorType,
    ratio: number,
    detuneFactor: number,
    partialGain: number,
    baseDecaySec: number
  ) => {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq * ratio, now);
    osc.detune.setValueAtTime(detuneFactor * detuneSpread, now);

    const finalDecay = Math.max(0.12, baseDecaySec * decayMultiplier);

    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(partialGain * vel, now + attackSec);
    if (voice === "organ") {
      g.gain.exponentialRampToValueAtTime(
        Math.max(0.0005, partialGain * vel * 0.85),
        now + attackSec + 0.15
      );
    } else {
      g.gain.exponentialRampToValueAtTime(0.0005, now + attackSec + finalDecay);
    }

    osc.connect(g);
    g.connect(masterNoteGain);
    osc.start(now);
    oscs.push(osc);
    nodesToClean.push(g);
  };

  const registerScale = Math.max(0.35, 1.35 - (midi - 36) / 60);

  if (voice === "grand") {
    const startCutoff = Math.min(16000, freq * (3.8 + vel * 5.2) * brightMult);
    const endCutoff = Math.max(freq * 1.1, Math.min(8000, 360 * brightMult));
    noteFilter.frequency.setValueAtTime(startCutoff, now);
    noteFilter.frequency.exponentialRampToValueAtTime(
      endCutoff,
      now + 1.4 * registerScale * decayMultiplier
    );

    registerOsc("triangle", 1, -0.5, 0.5, 4.2 * registerScale);
    registerOsc("sine", 1, 0.5, 0.34, 4.0 * registerScale);
    registerOsc("sine", 2, 0.15, 0.24 * (0.5 + brightness * 0.6), 2.4 * registerScale);
    registerOsc("triangle", 3, -0.2, 0.11 * (0.4 + brightness * 0.8), 1.4 * registerScale);
    registerOsc("sine", 4, 0, 0.05 * brightness, 0.8 * registerScale);

    if (attack > 0.2) {
      triggerHammerTransientNode(ctx, now, freq, vel * 0.14 * attack, noteFilter);
    }
  } else if (voice === "upright") {
    const startCutoff = Math.min(11000, freq * (2.8 + vel * 3.2) * brightMult);
    const endCutoff = Math.max(freq * 1.05, 280 * brightMult);
    noteFilter.frequency.setValueAtTime(startCutoff, now);
    noteFilter.frequency.exponentialRampToValueAtTime(
      endCutoff,
      now + 1.1 * registerScale * decayMultiplier
    );

    registerOsc("triangle", 1, -0.7, 0.54, 3.4 * registerScale);
    registerOsc("sine", 1, 0.7, 0.34, 3.2 * registerScale);
    registerOsc("sine", 2, 0, 0.18 * (0.4 + brightness * 0.7), 1.9 * registerScale);
    registerOsc("sine", 3, 0, 0.06 * brightness, 0.9 * registerScale);
  } else if (voice === "rhodes") {
    noteFilter.frequency.setValueAtTime(
      Math.min(14000, freq * 6.0 * brightMult),
      now
    );
    noteFilter.frequency.exponentialRampToValueAtTime(
      Math.max(freq * 1.4, freq * 2.1 * brightMult),
      now + 0.9 * decayMultiplier
    );

    registerOsc("sine", 1, -0.4, 0.6, 3.8 * registerScale);
    registerOsc("sine", 2, 0.4, 0.16 * (0.5 + brightness * 0.6), 2.0 * registerScale);
    registerOsc("sine", 7, 0, 0.11 * attack * (0.4 + brightness * 0.7), 0.25);
  } else if (voice === "harpsichord") {
    noteFilter.frequency.setValueAtTime(
      Math.min(14000, freq * 9.5 * brightMult),
      now
    );
    noteFilter.frequency.exponentialRampToValueAtTime(
      Math.max(freq * 1.5, freq * 2.8 * brightMult),
      now + 1.2 * decayMultiplier
    );

    registerOsc("sawtooth", 1, -0.5, 0.3, 1.8 * registerScale);
    registerOsc("sawtooth", 2, 0.5, 0.16 * (0.4 + brightness * 0.7), 1.3 * registerScale);
    registerOsc("triangle", 1, 0, 0.22, 1.9 * registerScale);
  } else {
    noteFilter.frequency.setValueAtTime(
      Math.min(12000, freq * 5.0 * brightMult),
      now
    );
    registerOsc("sine", 1, -0.2, 0.44, 8);
    registerOsc("sine", 2, 0.25, 0.28 * (0.4 + brightness * 0.7), 8);
    registerOsc("triangle", 3, -0.3, 0.14 * brightness, 8);
    registerOsc("sine", 4, 0, 0.1 * brightness, 8);
  }

  const peakRampTime = now + Math.min(0.02, attackSec);
  masterNoteGain.gain.setValueAtTime(0.001, now);
  masterNoteGain.gain.linearRampToValueAtTime(0.75, peakRampTime);

  const releaseTail =
    voice === "organ" ? 0.08 + decay * 0.25 : 0.08 + decay * 0.55;

  let endTime = now + 10;

  if (durationSec !== undefined) {
    const noteOffAt = Math.max(peakRampTime + 0.005, now + durationSec);
    endTime = noteOffAt + releaseTail;
    masterNoteGain.gain.setValueAtTime(0.75, noteOffAt);
    masterNoteGain.gain.exponentialRampToValueAtTime(0.0001, endTime);

    for (const osc of oscs) {
      osc.stop(endTime + 0.02);
    }

    if ("destination" in ctx && typeof window !== "undefined" && ctx instanceof AudioContext) {
      const ms = Math.max(50, (endTime - ctx.currentTime + 0.08) * 1000);
      window.setTimeout(() => {
        for (const osc of oscs) {
          try {
            osc.disconnect();
          } catch {
            // ignore
          }
        }
        for (const node of nodesToClean) {
          try {
            node.disconnect();
          } catch {
            // ignore
          }
        }
      }, ms);
    }
  }

  const stop = (immediate = false) => {
    if (released) return;
    released = true;
    const stopTime = ctx.currentTime;
    const fadeSec = immediate ? 0.025 : releaseTail;

    try {
      masterNoteGain.gain.cancelScheduledValues(stopTime);
      masterNoteGain.gain.setValueAtTime(
        Math.max(0.0001, masterNoteGain.gain.value),
        stopTime
      );
      masterNoteGain.gain.exponentialRampToValueAtTime(0.0001, stopTime + fadeSec);
    } catch {
      // ignore audio param errors
    }

    const cleanupDelay = (fadeSec + 0.05) * 1000;
    window.setTimeout(() => {
      for (const osc of oscs) {
        try {
          osc.stop();
          osc.disconnect();
        } catch {
          // ignore
        }
      }
      for (const node of nodesToClean) {
        try {
          node.disconnect();
        } catch {
          // ignore
        }
      }
    }, cleanupDelay);
  };

  return { endTime, stop };
}

class PianoAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private dryGain: GainNode | null = null;
  private wetGain: GainNode | null = null;
  private convolver: ConvolverNode | null = null;
  private analyser: AnalyserNode | null = null;

  private activeVoices = new Map<number, ActiveVoice>();
  private sustainedNotes = new Set<number>();
  private sustainPedalDown = false;

  // Multi-track Studio support
  private trackBuses = new Map<string, GainNode>();
  private studioLiveVoices = new Map<string, RenderedPianoNoteHandle>();
  private scheduledStudioVoices = new Set<ScheduledVoiceHandle>();

  private currentVoice: VoiceId = "grand";
  private masterVolume = 0.8;
  private reverbMix = 0.25;
  private shaping: SoundShapingParams = {
    brightness: 0.65,
    attack: 0.75,
    decay: 0.65,
    detune: 0.25,
    stereoWidth: 0.6,
  };

  private ensureContext(): AudioContext {
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      this.ctx = new AudioCtx();

      this.compressor = this.ctx.createDynamicsCompressor();
      this.compressor.threshold.value = -14;
      this.compressor.knee.value = 18;
      this.compressor.ratio.value = 4;
      this.compressor.attack.value = 0.003;
      this.compressor.release.value = 0.25;

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.masterVolume;

      this.dryGain = this.ctx.createGain();
      this.dryGain.gain.value = 1 - this.reverbMix * 0.4;

      this.wetGain = this.ctx.createGain();
      this.wetGain.gain.value = this.reverbMix;

      this.convolver = this.ctx.createConvolver();
      this.convolver.buffer = createRoomImpulseBuffer(this.ctx, 1.9, 2.8);

      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 256;
      this.analyser.smoothingTimeConstant = 0.78;

      this.dryGain.connect(this.compressor);
      this.convolver.connect(this.wetGain);
      this.wetGain.connect(this.compressor);
      this.compressor.connect(this.masterGain);
      this.masterGain.connect(this.analyser);
      this.analyser.connect(this.ctx.destination);
    }

    if (this.ctx.state === "suspended") {
      void this.ctx.resume();
    }

    return this.ctx;
  }

  public getAudioContext(): AudioContext {
    return this.ensureContext();
  }

  public getCurrentTime(): number {
    return this.ensureContext().currentTime;
  }

  public getAudioConfig(): {
    masterVolume: number;
    reverbMix: number;
    shaping: SoundShapingParams;
  } {
    return {
      masterVolume: this.masterVolume,
      reverbMix: this.reverbMix,
      shaping: { ...this.shaping },
    };
  }

  public getAnalyser(): AnalyserNode | null {
    return this.analyser;
  }

  public setVoice(voice: VoiceId): void {
    this.currentVoice = voice;
  }

  public setMasterVolume(volume: number): void {
    this.masterVolume = Math.max(0, Math.min(1, volume));
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(
        this.masterVolume,
        this.ctx.currentTime,
        0.02
      );
    }
  }

  public setReverbMix(mix: number): void {
    this.reverbMix = Math.max(0, Math.min(1, mix));
    if (this.wetGain && this.dryGain && this.ctx) {
      this.wetGain.gain.setTargetAtTime(this.reverbMix, this.ctx.currentTime, 0.03);
      this.dryGain.gain.setTargetAtTime(
        1 - this.reverbMix * 0.35,
        this.ctx.currentTime,
        0.03
      );
    }
  }

  public setSoundShaping(params: Partial<SoundShapingParams>): void {
    this.shaping = {
      ...this.shaping,
      ...params,
    };
  }

  public setSustainPedal(down: boolean): number[] {
    this.sustainPedalDown = down;
    if (!down) {
      const released: number[] = [];
      for (const midi of this.sustainedNotes) {
        released.push(midi);
        const voice = this.activeVoices.get(midi);
        if (voice) {
          voice.stop(false);
          this.activeVoices.delete(midi);
        }
      }
      this.sustainedNotes.clear();
      return released;
    }
    return [];
  }

  public noteOn(midi: number, velocity = 0.85, voiceOverride?: VoiceId): void {
    const ctx = this.ensureContext();
    if (!this.dryGain || !this.convolver) return;
    const voice = voiceOverride ?? this.currentVoice;

    const existing = this.activeVoices.get(midi);
    if (existing) {
      existing.stop(true);
      this.activeVoices.delete(midi);
    }
    this.sustainedNotes.delete(midi);

    const handle = renderPianoNote(ctx, {
      midi,
      velocity,
      voice,
      shaping: this.shaping,
      startTime: ctx.currentTime,
      dryTarget: this.dryGain,
      wetTarget: this.convolver,
    });

    this.activeVoices.set(midi, { midi, stop: handle.stop });
  }

  public noteOff(midi: number): void {
    if (this.sustainPedalDown) {
      if (this.activeVoices.has(midi)) {
        this.sustainedNotes.add(midi);
      }
      return;
    }

    const voice = this.activeVoices.get(midi);
    if (voice) {
      voice.stop(false);
      this.activeVoices.delete(midi);
    }
  }

  public stopAll(): void {
    this.sustainedNotes.clear();
    for (const voice of this.activeVoices.values()) {
      voice.stop(true);
    }
    this.activeVoices.clear();
    for (const voice of this.studioLiveVoices.values()) {
      voice.stop(true);
    }
    this.studioLiveVoices.clear();
    this.stopScheduledStudioNotes();
  }

  // --- Multi-track Studio Helpers ---

  public ensureTrackBus(trackId: string, gain: number): GainNode {
    const ctx = this.ensureContext();
    let bus = this.trackBuses.get(trackId);
    if (!bus && this.dryGain && this.convolver) {
      bus = ctx.createGain();
      bus.gain.setValueAtTime(Math.max(0, Math.min(1.5, gain)), ctx.currentTime);
      bus.connect(this.dryGain);
      bus.connect(this.convolver);
      this.trackBuses.set(trackId, bus);
    } else if (bus) {
      bus.gain.setTargetAtTime(Math.max(0, Math.min(1.5, gain)), ctx.currentTime, 0.015);
    }
    return bus!;
  }

  public setTrackBusGain(trackId: string, gain: number): void {
    const bus = this.trackBuses.get(trackId);
    if (bus && this.ctx) {
      bus.gain.setTargetAtTime(
        Math.max(0, Math.min(1.5, gain)),
        this.ctx.currentTime,
        0.015
      );
    }
  }

  public triggerLiveTrackNote(
    trackId: string,
    noteKey: string,
    midi: number,
    velocity: number,
    voice: VoiceId,
    busGain = 1
  ): void {
    const ctx = this.ensureContext();
    const bus = this.ensureTrackBus(trackId, busGain);
    const existing = this.studioLiveVoices.get(noteKey);
    if (existing) {
      existing.stop(true);
      this.studioLiveVoices.delete(noteKey);
    }
    const handle = renderPianoNote(ctx, {
      midi,
      velocity,
      voice,
      shaping: this.shaping,
      startTime: ctx.currentTime,
      dryTarget: bus,
      wetTarget: null,
    });
    this.studioLiveVoices.set(noteKey, handle);
  }

  public releaseLiveTrackNote(noteKey: string, immediate = false): void {
    const existing = this.studioLiveVoices.get(noteKey);
    if (existing) {
      existing.stop(immediate);
      this.studioLiveVoices.delete(noteKey);
    }
  }

  public scheduleTrackNote(
    trackId: string,
    midi: number,
    velocity: number,
    voice: VoiceId,
    startTime: number,
    durationSec: number,
    busGain = 1
  ): void {
    const ctx = this.ensureContext();
    const bus = this.ensureTrackBus(trackId, busGain);
    const handle = renderPianoNote(ctx, {
      midi,
      velocity,
      voice,
      shaping: this.shaping,
      startTime,
      durationSec,
      dryTarget: bus,
      wetTarget: null,
    });

    const entry: ScheduledVoiceHandle = {
      endTime: handle.endTime,
      cancel: () => handle.stop(true),
    };
    this.scheduledStudioVoices.add(entry);

    // Prune completed entries periodically
    const now = ctx.currentTime;
    for (const item of this.scheduledStudioVoices) {
      if (item.endTime < now - 0.5) {
        this.scheduledStudioVoices.delete(item);
      }
    }
  }

  public stopScheduledStudioNotes(): void {
    for (const item of this.scheduledStudioVoices) {
      item.cancel();
    }
    this.scheduledStudioVoices.clear();
  }

  public scheduleMetronomeClickAt(time: number, accent: boolean): void {
    const ctx = this.ensureContext();
    if (!this.dryGain) return;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = "sine";
    osc.frequency.setValueAtTime(accent ? 1320 : 880, time);
    osc.frequency.exponentialRampToValueAtTime(accent ? 660 : 440, time + 0.035);

    gain.gain.setValueAtTime(accent ? 0.35 : 0.2, time);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.045);

    osc.connect(gain);
    gain.connect(this.dryGain);
    osc.start(time);
    osc.stop(time + 0.05);
  }

  public playMetronomeClick(accent: boolean): void {
    const ctx = this.ensureContext();
    this.scheduleMetronomeClickAt(ctx.currentTime, accent);
  }
}

export const pianoEngine = new PianoAudioEngine();
