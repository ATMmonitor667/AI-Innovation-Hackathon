import { describe, expect, it } from "vitest";
import { downsample, encodeWav, pcm16Base64ToFloat32, UtteranceDetector, type DetectorEvent } from "@/lib/tutor/audio";

const RATE = 16_000;
const FRAME = 320; // 20 ms

const frame = (amplitude: number) => Float32Array.from({ length: FRAME }, (_, i) => amplitude * Math.sin(i / 3));
function feed(detector: UtteranceDetector, amplitude: number, ms: number): DetectorEvent[] {
  const events: DetectorEvent[] = [];
  for (let t = 0; t < ms; t += 20) events.push(...detector.push(frame(amplitude)));
  return events;
}

describe("pcm16Base64ToFloat32", () => {
  it("decodes little-endian signed 16-bit samples", () => {
    const bytes = new Uint8Array([0x00, 0x00, 0xff, 0x7f, 0x00, 0x80, 0x00, 0xc0]);
    const base64 = btoa(String.fromCharCode(...bytes));
    const out = pcm16Base64ToFloat32(base64);
    expect(out[0]).toBe(0);
    expect(out[1]).toBeCloseTo(1, 3);
    expect(out[2]).toBe(-1);
    expect(out[3]).toBe(-0.5);
  });
});

describe("downsample", () => {
  it("turns 48 kHz into 16 kHz by averaging", () => {
    const out = downsample(Float32Array.from([1, 1, 1, 0, 0, 0]), 48_000, 16_000);
    expect(Array.from(out)).toEqual([1, 0]);
  });
});

describe("encodeWav", () => {
  it("writes a 44-byte PCM header and 2 bytes per sample", () => {
    const wav = encodeWav(new Float32Array(100), RATE);
    expect(wav.length).toBe(44 + 200);
    const text = (from: number) => String.fromCharCode(...wav.slice(from, from + 4));
    expect(text(0)).toBe("RIFF");
    expect(text(8)).toBe("WAVE");
    expect(new DataView(wav.buffer).getUint32(24, true)).toBe(RATE);
  });
});

describe("UtteranceDetector", () => {
  it("stays quiet on background noise", () => {
    const d = new UtteranceDetector({ sampleRate: RATE });
    expect(feed(d, 0.003, 3000)).toEqual([]);
  });

  it("reports one utterance, with the pre-roll, after speech then silence", () => {
    const d = new UtteranceDetector({ sampleRate: RATE });
    feed(d, 0.003, 1000);
    const start = feed(d, 0.3, 1000);
    expect(start.map((e) => e.type)).toEqual(["speech_start"]);
    expect(d.isSpeaking).toBe(true);

    const end = feed(d, 0.003, 1000);
    expect(end.map((e) => e.type)).toEqual(["speech_end"]);
    const utterance = end[0] as Extract<DetectorEvent, { type: "speech_end" }>;
    // About 1 s of speech plus the 300 ms pre-roll plus the trailing silence.
    expect(utterance.audio.length / RATE).toBeGreaterThan(1.2);
    expect(utterance.durationMs).toBeGreaterThanOrEqual(900);
    expect(d.isSpeaking).toBe(false);
  });

  it("drops a short click as noise", () => {
    const d = new UtteranceDetector({ sampleRate: RATE });
    feed(d, 0.003, 500);
    const events = [...feed(d, 0.3, 140), ...feed(d, 0.003, 1000)];
    expect(events.map((e) => e.type)).toEqual(["speech_start", "speech_discarded"]);
  });

  it("does not end the utterance on a short pause", () => {
    const d = new UtteranceDetector({ sampleRate: RATE });
    const events = [...feed(d, 0.3, 600), ...feed(d, 0.003, 400), ...feed(d, 0.3, 600)];
    expect(events.map((e) => e.type)).toEqual(["speech_start"]);
  });
});
