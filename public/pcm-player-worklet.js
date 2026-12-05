// Plays queued Float32 audio for the voice tutor. A plain file in public/ so it
// is never bundled. Messages in:  { type: "push", samples: Float32Array }
//                                 { type: "clear" }   (barge-in: stop at once)
// Messages out: { type: "playing" } when audio starts, { type: "drained" } when the queue empties.
class PcmPlayer extends AudioWorkletProcessor {
  constructor() {
    super();
    this.queue = [];
    this.offset = 0;
    this.playing = false;
    this.port.onmessage = (e) => {
      if (e.data.type === "push") {
        this.queue.push(e.data.samples);
      } else if (e.data.type === "clear") {
        this.queue = [];
        this.offset = 0;
        if (this.playing) {
          this.playing = false;
          this.port.postMessage({ type: "drained", cleared: true });
        }
      }
    };
  }

  process(_inputs, outputs) {
    const out = outputs[0][0];
    let i = 0;
    while (i < out.length && this.queue.length > 0) {
      if (!this.playing) {
        this.playing = true;
        this.port.postMessage({ type: "playing" });
      }
      const chunk = this.queue[0];
      const n = Math.min(out.length - i, chunk.length - this.offset);
      out.set(chunk.subarray(this.offset, this.offset + n), i);
      i += n;
      this.offset += n;
      if (this.offset >= chunk.length) {
        this.queue.shift();
        this.offset = 0;
      }
    }
    out.fill(0, i);
    if (this.playing && this.queue.length === 0) {
      this.playing = false;
      this.port.postMessage({ type: "drained", cleared: false });
    }
    return true;
  }
}

registerProcessor("pcm-player", PcmPlayer);
