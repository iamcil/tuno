import type { StudioProject } from "../types/piano";
import {
  createRoomImpulseBuffer,
  renderPianoNote,
  type SoundShapingParams,
} from "./pianoEngine";

function encodeWavFromAudioBuffer(buffer: AudioBuffer): Blob {
  const numChannels = buffer.numberOfChannels;
  const sampleRate = buffer.sampleRate;
  const length = buffer.length;
  const bytesPerSample = 2; // 16-bit PCM
  const blockAlign = numChannels * bytesPerSample;
  const dataByteLength = length * blockAlign;
  const arrayBuffer = new ArrayBuffer(44 + dataByteLength);
  const view = new DataView(arrayBuffer);

  const writeString = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeString(0, "RIFF");
  view.setUint32(4, 36 + dataByteLength, true);
  writeString(8, "WAVE");
  writeString(12, "fmt ");
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true); // PCM format
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * blockAlign, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, 16, true); // bits per sample
  writeString(36, "data");
  view.setUint32(40, dataByteLength, true);

  const channels: Float32Array[] = [];
  for (let ch = 0; ch < numChannels; ch++) {
    channels.push(buffer.getChannelData(ch));
  }

  let offset = 44;
  for (let i = 0; i < length; i++) {
    for (let ch = 0; ch < numChannels; ch++) {
      const sample = Math.max(-1, Math.min(1, channels[ch][i]));
      const int16 = sample < 0 ? sample * 0x8000 : sample * 0x7fff;
      view.setInt16(offset, int16, true);
      offset += 2;
    }
  }

  return new Blob([arrayBuffer], { type: "audio/wav" });
}

export async function exportStudioProjectToWav(
  project: StudioProject,
  shaping: SoundShapingParams,
  masterVolume: number,
  reverbMix: number
): Promise<Blob> {
  const sampleRate = 44100;
  const secondsPerBeat = 60 / project.bpm;

  const anySolo = project.tracks.some((t) => t.solo);
  const audibleTracks = project.tracks.filter((t) =>
    anySolo ? t.solo : !t.mute
  );

  // Determine active mix duration (respect loop range if loopEnabled, else full arrangement through last note or totalBars)
  let startBeat = 0;
  let endBeat = project.totalBars * project.beatsPerBar;

  if (project.loopEnabled) {
    startBeat = project.loopStartBar * project.beatsPerBar;
    endBeat = project.loopEndBar * project.beatsPerBar;
  } else {
    let maxNoteEndBeat = 0;
    for (const track of audibleTracks) {
      for (const note of track.notes) {
        maxNoteEndBeat = Math.max(
          maxNoteEndBeat,
          note.startBeat + note.durationBeats
        );
      }
    }
    const minBarsBeats = Math.max(project.beatsPerBar, Math.ceil(maxNoteEndBeat / project.beatsPerBar) * project.beatsPerBar);
    endBeat = maxNoteEndBeat > 0 ? Math.min(endBeat, Math.max(minBarsBeats, maxNoteEndBeat)) : endBeat;
  }

  const musicalDurationSec = Math.max(0.5, (endBeat - startBeat) * secondsPerBeat);
  const tailSec = 2.6;
  const totalSec = musicalDurationSec + tailSec;
  const totalSamples = Math.ceil(totalSec * sampleRate);

  const offlineCtx = new OfflineAudioContext(2, totalSamples, sampleRate);

  const compressor = offlineCtx.createDynamicsCompressor();
  compressor.threshold.value = -14;
  compressor.knee.value = 18;
  compressor.ratio.value = 4;
  compressor.attack.value = 0.003;
  compressor.release.value = 0.25;

  const masterGain = offlineCtx.createGain();
  masterGain.gain.value = masterVolume;

  const dryGain = offlineCtx.createGain();
  dryGain.gain.value = 1 - reverbMix * 0.35;

  const wetGain = offlineCtx.createGain();
  wetGain.gain.value = reverbMix;

  const convolver = offlineCtx.createConvolver();
  convolver.buffer = createRoomImpulseBuffer(offlineCtx, 1.9, 2.8);

  dryGain.connect(compressor);
  convolver.connect(wetGain);
  wetGain.connect(compressor);
  compressor.connect(masterGain);
  masterGain.connect(offlineCtx.destination);

  for (const track of audibleTracks) {
    const trackBus = offlineCtx.createGain();
    trackBus.gain.value = track.volume;
    trackBus.connect(dryGain);
    trackBus.connect(convolver);

    for (const note of track.notes) {
      if (note.startBeat + note.durationBeats <= startBeat || note.startBeat >= endBeat) {
        continue;
      }
      const clampedStartBeat = Math.max(startBeat, note.startBeat);
      const clampedEndBeat = Math.min(endBeat, note.startBeat + note.durationBeats);
      const noteStartSec = (clampedStartBeat - startBeat) * secondsPerBeat;
      const noteDurationSec = Math.max(
        0.04,
        (clampedEndBeat - clampedStartBeat) * secondsPerBeat
      );

      renderPianoNote(offlineCtx, {
        midi: note.midi,
        velocity: note.velocity,
        voice: track.voice,
        shaping,
        startTime: noteStartSec + 0.02,
        durationSec: noteDurationSec,
        dryTarget: trackBus,
        wetTarget: null,
      });
    }
  }

  const renderedBuffer = await offlineCtx.startRendering();
  return encodeWavFromAudioBuffer(renderedBuffer);
}
