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

  const isSustainedVoice =
    voice === "organ" ||
    voice === "pipe_organ" ||
    voice === "synth_pad" ||
    voice === "violin_ensemble" ||
    voice === "brass_horn" ||
    voice === "synth_lead";

  const registerOsc = (
    type: OscillatorType,
    ratio: number,
    detuneFactor: number,
    partialGain: number,
    baseDecaySec: number,
    attackOverride?: number
  ) => {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq * ratio, now);
    osc.detune.setValueAtTime(detuneFactor * detuneSpread, now);

    const effAttack = attackOverride ?? attackSec;
    const finalDecay = Math.max(0.12, baseDecaySec * decayMultiplier);

    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(partialGain * vel, now + effAttack);
    if (isSustainedVoice) {
      g.gain.exponentialRampToValueAtTime(
        Math.max(0.0005, partialGain * vel * 0.85),
        now + effAttack + 0.16
      );
    } else {
      g.gain.exponentialRampToValueAtTime(0.0005, now + effAttack + finalDecay);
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
  } else if (voice === "wurlitzer") {
    // Punchy electric reed piano with mid bark and subtle reed overtone
    const startCutoff = Math.min(13000, freq * (4.8 + vel * 4.0) * brightMult);
    const endCutoff = Math.max(freq * 1.3, freq * 2.2 * brightMult);
    noteFilter.Q.value = 1.1 + brightness * 0.8;
    noteFilter.frequency.setValueAtTime(startCutoff, now);
    noteFilter.frequency.exponentialRampToValueAtTime(
      endCutoff,
      now + 0.55 * decayMultiplier
    );

    registerOsc("triangle", 1, -0.35, 0.52, 2.8 * registerScale);
    registerOsc("square", 1, 0.35, 0.14 * (0.45 + vel * 0.55), 1.4 * registerScale);
    registerOsc("sine", 3, 0, 0.13 * (0.4 + brightness * 0.7), 0.65 * registerScale);
    if (attack > 0.2) {
      triggerHammerTransientNode(ctx, now, freq * 1.3, vel * 0.11 * attack, noteFilter);
    }
  } else if (voice === "clavinet") {
    // Snappy plucked electro-mechanical funk timbre
    noteFilter.Q.value = 1.4 + brightness * 0.9;
    noteFilter.frequency.setValueAtTime(
      Math.min(16000, freq * (8.5 + vel * 3.5) * brightMult),
      now
    );
    noteFilter.frequency.exponentialRampToValueAtTime(
      Math.max(freq * 1.5, freq * 2.4 * brightMult),
      now + 0.45 * decayMultiplier
    );

    registerOsc("sawtooth", 1, -0.3, 0.34, 1.35 * registerScale);
    registerOsc("square", 2, 0.3, 0.18 * (0.5 + brightness * 0.6), 0.85 * registerScale);
    registerOsc("sawtooth", 3, 0, 0.08 * brightness, 0.45 * registerScale);
    triggerHammerTransientNode(ctx, now, freq * 1.6, vel * 0.16 * (0.4 + attack * 0.6), noteFilter);
  } else if (voice === "celesta") {
    // Pure bell-like felt-struck steel plate chime
    noteFilter.frequency.setValueAtTime(
      Math.min(16000, freq * 8.0 * brightMult),
      now
    );
    noteFilter.frequency.exponentialRampToValueAtTime(
      Math.max(freq * 1.8, freq * 3.5 * brightMult),
      now + 1.2 * decayMultiplier
    );

    registerOsc("sine", 1, -0.25, 0.56, 2.6 * registerScale);
    registerOsc("sine", 2, 0.25, 0.22 * (0.5 + brightness * 0.6), 1.4 * registerScale);
    registerOsc("sine", 4, 0, 0.11 * (0.3 + brightness * 0.8), 0.55);
    registerOsc("sine", 6.02, 0, 0.05 * attack, 0.22);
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
  } else if (voice === "pipe_organ") {
    // Rich cathedral pipe ranks (16', 8', 4', 2', mixture)
    noteFilter.frequency.setValueAtTime(
      Math.min(14000, freq * 6.8 * brightMult),
      now
    );
    const pipeAttack = Math.max(attackSec, 0.028);
    registerOsc("triangle", 0.5, -0.25, 0.24, 8, pipeAttack);
    registerOsc("sawtooth", 1, 0.2, 0.24, 8, pipeAttack);
    registerOsc("sine", 1, -0.15, 0.28, 8, pipeAttack);
    registerOsc("triangle", 2, 0.3, 0.18 * (0.4 + brightness * 0.7), 8, pipeAttack);
    registerOsc("sine", 3, -0.2, 0.1 * brightness, 8, pipeAttack);
    registerOsc("sine", 4, 0.1, 0.08 * brightness, 8, pipeAttack);
  } else if (voice === "nylon_guitar") {
    // Warm finger-plucked classical nylon guitar
    noteFilter.Q.value = 1.0 + brightness * 0.4;
    noteFilter.frequency.setValueAtTime(
      Math.min(10000, freq * 4.5 * brightMult),
      now
    );
    noteFilter.frequency.exponentialRampToValueAtTime(
      Math.max(freq * 1.15, freq * 1.55 * brightMult),
      now + 0.65 * decayMultiplier
    );

    const fingerAttack = Math.max(attackSec, 0.008);
    registerOsc("triangle", 1, -0.35, 0.48, 2.5 * registerScale, fingerAttack);
    registerOsc("sine", 1, 0.35, 0.36, 2.6 * registerScale, fingerAttack);
    registerOsc("sine", 2, 0, 0.18 * (0.4 + brightness * 0.6), 1.25 * registerScale, fingerAttack);
    registerOsc("sine", 3, 0, 0.07 * brightness, 0.65 * registerScale, fingerAttack);
    if (attack > 0.25) {
      triggerHammerTransientNode(ctx, now, freq * 1.1, vel * 0.07 * attack, noteFilter);
    }
  } else if (voice === "steel_guitar") {
    // Crisp shimmering steel-string acoustic guitar
    noteFilter.Q.value = 1.1 + brightness * 0.7;
    noteFilter.frequency.setValueAtTime(
      Math.min(16000, freq * (7.2 + vel * 2.5) * brightMult),
      now
    );
    noteFilter.frequency.exponentialRampToValueAtTime(
      Math.max(freq * 1.4, freq * 2.2 * brightMult),
      now + 0.9 * decayMultiplier
    );

    registerOsc("sawtooth", 1, -0.45, 0.24, 2.6 * registerScale);
    registerOsc("triangle", 1, 0.45, 0.38, 2.9 * registerScale);
    registerOsc("sine", 2, 0.2, 0.2 * (0.4 + brightness * 0.7), 1.8 * registerScale);
    registerOsc("sine", 3, -0.15, 0.11 * brightness, 1.05 * registerScale);
    registerOsc("sine", 4, 0, 0.06 * brightness, 0.55 * registerScale);
    if (attack > 0.15) {
      triggerHammerTransientNode(ctx, now, freq * 2.0, vel * 0.13 * attack, noteFilter);
    }
  } else if (voice === "clean_electric_guitar") {
    // Smooth hollowbody / jazz clean electric guitar
    noteFilter.Q.value = 1.3 + brightness * 0.6;
    noteFilter.frequency.setValueAtTime(
      Math.min(11500, freq * 4.8 * brightMult),
      now
    );
    noteFilter.frequency.exponentialRampToValueAtTime(
      Math.max(freq * 1.25, freq * 1.85 * brightMult),
      now + 0.75 * decayMultiplier
    );

    registerOsc("triangle", 1, -0.25, 0.48, 3.2 * registerScale);
    registerOsc("sine", 1, 0.25, 0.28, 3.3 * registerScale);
    registerOsc("sawtooth", 2, 0.1, 0.11 * (0.4 + brightness * 0.6), 1.6 * registerScale);
    if (attack > 0.2) {
      triggerHammerTransientNode(ctx, now, freq * 1.5, vel * 0.08 * attack, noteFilter);
    }
  } else if (voice === "concert_harp") {
    // Luminous plucked orchestral harp
    noteFilter.frequency.setValueAtTime(
      Math.min(14000, freq * 5.8 * brightMult),
      now
    );
    noteFilter.frequency.exponentialRampToValueAtTime(
      Math.max(freq * 1.25, freq * 2.1 * brightMult),
      now + 1.3 * decayMultiplier
    );

    const harpAttack = Math.max(attackSec, 0.007);
    registerOsc("sine", 1, -0.3, 0.52, 4.4 * registerScale, harpAttack);
    registerOsc("triangle", 1, 0.3, 0.24, 3.8 * registerScale, harpAttack);
    registerOsc("sine", 2, 0.15, 0.18 * (0.4 + brightness * 0.7), 2.4 * registerScale, harpAttack);
    registerOsc("sine", 3, 0, 0.07 * brightness, 1.1 * registerScale, harpAttack);
  } else if (voice === "violin_ensemble") {
    // Bowed orchestral string ensemble with slow bloom & wide chorus
    const strCutoff = Math.min(10500, Math.max(360, freq * 4.4 * brightMult));
    noteFilter.frequency.setValueAtTime(Math.max(240, strCutoff * 0.45), now);
    noteFilter.frequency.exponentialRampToValueAtTime(strCutoff, now + 0.32);

    const bowAttack = Math.max(attackSec, 0.085 + (1 - attack) * 0.22);
    registerOsc("sawtooth", 1, -1.0, 0.22, 8, bowAttack);
    registerOsc("sawtooth", 1, 0.0, 0.2, 8, bowAttack);
    registerOsc("sawtooth", 1, 1.0, 0.22, 8, bowAttack);
    registerOsc("triangle", 0.5, -0.2, 0.18, 8, bowAttack);
    registerOsc("sine", 2, 0.35, 0.1 * brightness, 8, bowAttack);
  } else if (voice === "upright_bass") {
    // Deep woody pizzicato acoustic bass
    noteFilter.Q.value = 0.9 + brightness * 0.4;
    noteFilter.frequency.setValueAtTime(
      Math.min(6000, freq * 3.8 * brightMult),
      now
    );
    noteFilter.frequency.exponentialRampToValueAtTime(
      Math.max(freq * 1.05, freq * 1.25 * brightMult),
      now + 0.42 * decayMultiplier
    );

    const pluckAttack = Math.max(attackSec, 0.01);
    registerOsc("sine", 1, -0.2, 0.58, 2.4 * registerScale, pluckAttack);
    registerOsc("triangle", 1, 0.2, 0.3, 1.8 * registerScale, pluckAttack);
    registerOsc("sine", 2, 0, 0.15 * (0.3 + brightness * 0.6), 0.75 * registerScale, pluckAttack);
    if (attack > 0.2) {
      triggerHammerTransientNode(ctx, now, Math.max(180, freq * 1.15), vel * 0.11 * attack, noteFilter);
    }
  } else if (voice === "synth_bass") {
    // Punchy resonant analog synth bass
    noteFilter.Q.value = 2.2 + brightness * 1.8;
    noteFilter.frequency.setValueAtTime(
      Math.min(10000, freq * (6.2 + vel * 2.0) * brightMult),
      now
    );
    noteFilter.frequency.exponentialRampToValueAtTime(
      Math.max(freq * 1.05, freq * 1.45 * brightMult),
      now + 0.32 * decayMultiplier
    );

    registerOsc("sawtooth", 1, -0.35, 0.42, 1.6 * registerScale);
    registerOsc("square", 0.5, 0.2, 0.24, 1.9 * registerScale);
    registerOsc("sawtooth", 1, 0.35, 0.22, 1.5 * registerScale);
  } else if (voice === "vibraphone") {
    // Metallic mallet bar with natural shimmer & 4:1 overtone
    noteFilter.frequency.setValueAtTime(
      Math.min(15000, freq * 6.5 * brightMult),
      now
    );
    noteFilter.frequency.exponentialRampToValueAtTime(
      Math.max(freq * 1.4, freq * 2.5 * brightMult),
      now + 1.5 * decayMultiplier
    );

    const malletAttack = Math.max(attackSec, 0.006);
    registerOsc("sine", 1, -0.35, 0.48, 4.8 * registerScale, malletAttack);
    registerOsc("sine", 1, 0.35, 0.34, 4.8 * registerScale, malletAttack);
    registerOsc("sine", 4, 0, 0.1 * (0.3 + brightness * 0.7), 0.65, malletAttack);
    if (attack > 0.25) {
      triggerHammerTransientNode(ctx, now, freq * 1.8, vel * 0.05 * attack, noteFilter);
    }
  } else if (voice === "marimba") {
    // Warm wooden rosewood bar with fast 4:1 overtone drop
    noteFilter.frequency.setValueAtTime(
      Math.min(12000, freq * 5.2 * brightMult),
      now
    );
    noteFilter.frequency.exponentialRampToValueAtTime(
      Math.max(freq * 1.15, freq * 1.55 * brightMult),
      now + 0.35 * decayMultiplier
    );

    registerOsc("sine", 1, -0.2, 0.58, 1.45 * registerScale);
    registerOsc("triangle", 1, 0.2, 0.24, 1.1 * registerScale);
    registerOsc("sine", 4, 0, 0.14 * (0.4 + brightness * 0.6), 0.16);
    triggerHammerTransientNode(ctx, now, freq * 1.5, vel * 0.12 * (0.4 + attack * 0.6), noteFilter);
  } else if (voice === "brass_horn") {
    // Warm sustained French horn / brass swell
    const brassAttack = Math.max(attackSec, 0.045 + (1 - attack) * 0.08);
    const startCut = Math.max(180, freq * 1.25);
    const peakCut = Math.min(11000, freq * (4.6 + vel * 2.2) * brightMult);
    noteFilter.Q.value = 1.1 + brightness * 0.7;
    noteFilter.frequency.setValueAtTime(startCut, now);
    noteFilter.frequency.exponentialRampToValueAtTime(peakCut, now + brassAttack + 0.12);

    registerOsc("sawtooth", 1, -0.35, 0.34, 8, brassAttack);
    registerOsc("triangle", 1, 0.35, 0.3, 8, brassAttack);
    registerOsc("sine", 2, 0, 0.16 * (0.4 + brightness * 0.7), 8, brassAttack);
  } else if (voice === "synth_lead") {
    // Crisp expressive analog synth lead
    noteFilter.Q.value = 1.6 + brightness * 1.2;
    noteFilter.frequency.setValueAtTime(
      Math.min(14000, freq * 6.5 * brightMult),
      now
    );
    noteFilter.frequency.exponentialRampToValueAtTime(
      Math.max(freq * 1.8, freq * 3.4 * brightMult),
      now + 0.35 * decayMultiplier
    );

    registerOsc("sawtooth", 1, -0.55, 0.34, 8);
    registerOsc("square", 1, 0.55, 0.2, 8);
    registerOsc("sine", 2, 0, 0.14 * brightness, 8);
  } else if (voice === "synth_pad") {
    // Lush detuned analog pad with slow attack bloom
    const padCutoff = Math.min(9000, Math.max(320, freq * 3.8 * brightMult));
    noteFilter.frequency.setValueAtTime(Math.max(220, padCutoff * 0.45), now);
    noteFilter.frequency.exponentialRampToValueAtTime(padCutoff, now + 0.38);

    const padAttack = Math.max(attackSec, 0.075 + (1 - attack) * 0.22);
    registerOsc("sawtooth", 1, -0.9, 0.26, 8, padAttack);
    registerOsc("sawtooth", 1, 0.9, 0.26, 8, padAttack);
    registerOsc("triangle", 0.5, 0, 0.22, 8, padAttack);
    registerOsc("sine", 2, 0.45, 0.12 * (0.4 + brightness * 0.7), 8, padAttack);
  } else {
    // Chamber Organ
    noteFilter.frequency.setValueAtTime(
      Math.min(12000, freq * 5.0 * brightMult),
      now
    );
    registerOsc("sine", 1, -0.2, 0.44, 8);
    registerOsc("sine", 2, 0.25, 0.28 * (0.4 + brightness * 0.7), 8);
    registerOsc("triangle", 3, -0.3, 0.14 * brightness, 8);
    registerOsc("sine", 4, 0, 0.1 * brightness, 8);
  }

  const peakRampTime =
    voice === "synth_pad"
      ? now + Math.max(0.06, 0.075 + (1 - attack) * 0.2)
      : voice === "violin_ensemble"
      ? now + Math.max(0.07, 0.085 + (1 - attack) * 0.2)
      : voice === "brass_horn"
      ? now + Math.max(0.04, 0.045 + (1 - attack) * 0.08)
      : now + Math.min(0.02, attackSec);
  masterNoteGain.gain.setValueAtTime(0.001, now);
  masterNoteGain.gain.linearRampToValueAtTime(0.75, peakRampTime);

  const releaseTail =
    voice === "synth_pad"
      ? 0.28 + decay * 0.9
      : voice === "violin_ensemble"
      ? 0.22 + decay * 0.72
      : voice === "brass_horn"
      ? 0.14 + decay * 0.45
      : voice === "organ" || voice === "pipe_organ" || voice === "synth_lead"
      ? 0.08 + decay * 0.28
      : 0.08 + decay * 0.55;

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
