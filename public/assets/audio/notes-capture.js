// The render thread writes directly to one bounded buffer. Outputs stay
// silent so the microphone cannot feed back into the speakers.
class NotesCapture extends AudioWorkletProcessor {
  constructor({ processorOptions }) {
    super();
    this.samples = new Float32Array(processorOptions.frames);
    this.offset = 0;
    this.peak = 0;
    this.next = sampleRate / 10;
    this.port.onmessage = () => this.finish();
  }

  finish() {
    if (!this.samples) return;
    this.port.postMessage({ samples: this.samples, length: this.offset }, [this.samples.buffer]);
    this.samples = null;
  }

  process(inputs) {
    if (!this.samples) return false;
    const block = inputs[0]?.[0];
    if (!block) return true;
    const count = Math.min(block.length, this.samples.length - this.offset);
    for (let i = 0; i < count; i++) {
      this.samples[this.offset++] = block[i];
      this.peak = Math.max(this.peak, Math.abs(block[i]));
    }
    if (this.offset >= this.next) {
      this.port.postMessage({ peak: this.peak });
      this.peak = 0;
      this.next += sampleRate / 10;
    }
    if (this.offset === this.samples.length) this.finish();
    return Boolean(this.samples);
  }
}

registerProcessor("notes-capture", NotesCapture);
