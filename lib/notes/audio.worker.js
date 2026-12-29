import { RATE, peaks, wav } from "./audio.mjs";

self.onmessage = async ({ data: original }) => {
  try {
    const response = await fetch(new URL("./voice.wasm", import.meta.url));
    if (!response.ok) throw new Error("Unavailable voice engine");
    const { instance } = await WebAssembly.instantiate(await response.arrayBuffer());
    const { memory, allocate, enhance } = instance.exports;
    const ptr = allocate(original.length);
    const start = ptr + 5 * Float32Array.BYTES_PER_ELEMENT;
    new Float32Array(memory.buffer, start, original.length).set(original);
    enhance();
    // Creating the neural model can grow memory and detach earlier views.
    const [rawLufs, rawPeak, lufs, peak, mix] = new Float32Array(memory.buffer, ptr, 5);
    const processed = new Float32Array(memory.buffer, start, original.length).slice();
    const a = peaks(original);
    const b = peaks(processed);
    const max = Math.max(a.max, b.max) || 1;
    for (const bins of [a.bins, b.bins]) {
      for (let i = 0; i < bins.length; i++) bins[i] /= max;
    }
    self.postMessage({
      duration: original.length / RATE,
      preview: wav(original, processed),
      mix,
      original: { pcm: original, peaks: a.bins, lufs: rawLufs, peak: rawPeak },
      enhanced: { pcm: processed, peaks: b.bins, lufs, peak },
    }, [original.buffer, processed.buffer]);
  } catch {
    self.postMessage(null);
  }
};
