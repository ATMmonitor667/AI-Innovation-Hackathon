/**
 * Pure audio helpers for the voice client: decoding Live API audio, resampling
 * microphone audio, WAV encoding, and a small energy-based utterance detector.
 * No browser APIs here, so all of it is unit-tested.
 */

/** Base64 little-endian 16-bit PCM (Live API output) → Float32 samples in [-1, 1]. */
export function pcm16Base64ToFloat32(base64: string): Float32Array {
  const binary = atob(base64);
  const samples = new Float32Array(binary.length >> 1);
  for (let i = 0; i < samples.length; i++) {
    const lo = binary.charCodeAt(2 * i);
    const hi = binary.charCodeAt(2 * i + 1);
    let value = (hi << 8) | lo;
    if (value >= 0x8000) value -= 0x10000;
    samples[i] = value / 0x8000;
  }
  return samples;
}

/** Average-based downsampling, e.g. 48 kHz microphone audio → 16 kHz. */
export function downsample(input: Float32Array, fromRate: number, toRate: number): Float32Array {
  if (toRate >= fromRate) return input;
  const ratio = fromRate / toRate;
  const out = new Float32Array(Math.floor(input.length / ratio));
  for (let i = 0; i < out.length; i++) {
    const start = Math.floor(i * ratio);
    const end = Math.min(input.length, Math.floor((i + 1) * ratio));
    let sum = 0;
    for (let j = start; j < end; j++) sum += input[j];
    out[i] = sum / Math.max(1, end - start);
  }
  return out;
}

/** Mono Float32 samples → a 16-bit PCM WAV file. */
export function encodeWav(samples: Float32Array, sampleRate: number): Uint8Array {
  const buffer = new ArrayBuffer(44 + samples.length * 2);
  const view = new DataView(buffer);
  const write = (offset: number, text: string) => {
    for (let i = 0; i < text.length; i++) view.setUint8(offset + i, text.charCodeAt(i));
  };
  write(0, "RIFF");
  view.setUint32(4, 36 + samples.length * 2, true);
  write(8, "WAVE");
  write(12, "fmt ");
  view.setUint32(16, 16, true); // fmt chunk size
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true); // byte rate
  view.setUint16(32, 2, true); // block align
  view.setUint16(34, 16, true); // bits per sample
  write(36, "data");
  view.setUint32(40, samples.length * 2, true);
  for (let i = 0; i < samples.length; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(44 + i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true);
  }
  return new Uint8Array(buffer);
}

export function rms(frame: Float32Array): number {
  let sum = 0;
  for (let i = 0; i < frame.length; i++) sum += frame[i] * frame[i];
  return Math.sqrt(sum / Math.max(1, frame.length));
}

export interface UtteranceDetectorOptions {
  sampleRate: number;
  /** Minimum loudness counted as speech, whatever the background noise. */
  minLevel?: number;
  /** Speech must be this many times louder than the background noise. */
  noiseFactor?: number;
  /** Loud audio must last this long before it counts as speech. */
  startMs?: number;
  /** Quiet this long ends the utterance. */
  endSilenceMs?: number;
  /** Audio kept from just before speech started, so first syllables aren't cut. */
  preRollMs?: number;
  /** Utterances shorter than this are dropped as noise (a cough, a tap). */
  minSpeechMs?: number;
  /** Utterances are cut at this length. */
  maxMs?: number;
}

export type DetectorEvent =
  | { type: "speech_start" }
  | { type: "speech_end"; audio: Float32Array; durationMs: number }
  | { type: "speech_discarded" };

/**
 * Splits a microphone stream into utterances. Feed it frames of any size;
 * it reports when speech starts, and the full utterance audio when it ends.
 */
export class UtteranceDetector {
  private readonly o: Required<UtteranceDetectorOptions>;
  private noise = 0.005;
  private speaking = false;
  private loudMs = 0;
  private quietMs = 0;
  private preRoll: Float32Array[] = [];
  private preRollMs = 0;
  private chunks: Float32Array[] = [];
  private utteranceMs = 0;
  /** Pre-roll audio at the start of the utterance; not counted as speech. */
  private leadInMs = 0;

  constructor(options: UtteranceDetectorOptions) {
    this.o = {
      minLevel: 0.015,
      noiseFactor: 3,
      startMs: 120,
      endSilenceMs: 800,
      preRollMs: 300,
      minSpeechMs: 300,
      maxMs: 30_000,
      ...options,
    };
  }

  get isSpeaking(): boolean {
    return this.speaking;
  }

  push(frame: Float32Array): DetectorEvent[] {
    const events: DetectorEvent[] = [];
    const frameMs = (frame.length / this.o.sampleRate) * 1000;
    const level = rms(frame);
    const loud = level > Math.max(this.o.minLevel, this.noise * this.o.noiseFactor);

    if (!this.speaking) {
      // Track background noise only while nobody is talking.
      if (!loud) this.noise = this.noise * 0.95 + level * 0.05;
      this.preRoll.push(frame);
      this.preRollMs += frameMs;
      while (this.preRoll.length > 1 && this.preRollMs - this.frameMs(this.preRoll[0]) >= this.o.preRollMs) {
        this.preRollMs -= this.frameMs(this.preRoll.shift()!);
      }
      this.loudMs = loud ? this.loudMs + frameMs : 0;
      if (this.loudMs >= this.o.startMs) {
        this.speaking = true;
        this.quietMs = 0;
        this.chunks = this.preRoll;
        this.utteranceMs = this.preRollMs;
        // The pre-roll includes the loud frames that triggered the start.
        this.leadInMs = this.preRollMs - this.loudMs;
        this.preRoll = [];
        this.preRollMs = 0;
        events.push({ type: "speech_start" });
      }
      return events;
    }

    this.chunks.push(frame);
    this.utteranceMs += frameMs;
    this.quietMs = loud ? 0 : this.quietMs + frameMs;

    if (this.quietMs >= this.o.endSilenceMs || this.utteranceMs >= this.o.maxMs) {
      const speechMs = this.utteranceMs - this.leadInMs - this.quietMs;
      const audio = concat(this.chunks);
      this.reset();
      events.push(
        speechMs >= this.o.minSpeechMs
          ? { type: "speech_end", audio, durationMs: speechMs }
          : { type: "speech_discarded" },
      );
    }
    return events;
  }

  reset(): void {
    this.speaking = false;
    this.loudMs = 0;
    this.quietMs = 0;
    this.chunks = [];
    this.utteranceMs = 0;
    this.leadInMs = 0;
  }

  private frameMs(frame: Float32Array): number {
    return (frame.length / this.o.sampleRate) * 1000;
  }
}

export function concat(chunks: Float32Array[]): Float32Array {
  const out = new Float32Array(chunks.reduce((n, c) => n + c.length, 0));
  let offset = 0;
  for (const c of chunks) {
    out.set(c, offset);
    offset += c.length;
  }
  return out;
}
