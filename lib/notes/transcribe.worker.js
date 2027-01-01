import { env, pipeline } from "@huggingface/transformers";

// Load ONNX from the local app bundle. Only the model files come
// from the Hub. Audio arrives as mono 16 kHz PCM and never leaves this worker.
env.allowLocalModels = false;
env.backends.onnx.wasm.numThreads = 1;
env.backends.onnx.wasm.wasmPaths = {
  mjs: new URL("onnxruntime-web/ort-wasm-simd-threaded.mjs", import.meta.url).href,
  wasm: new URL("onnxruntime-web/ort-wasm-simd-threaded.wasm", import.meta.url).href,
};

let received = 0;
function progress({ status, loaded }) {
  if (status !== "progress_total") return;
  const mb = Math.floor(loaded / 1e6);
  if (mb > received) {
    received = mb;
    self.postMessage({ mb });
  }
}

async function prepare() {
  try {
    const transcribe = await pipeline("automatic-speech-recognition", "onnx-community/moonshine-tiny-ONNX", {
      revision: "a6da1241cd305dcd64eab1edbd615f2bb9aabb95",
      device: "wasm",
      dtype: "q8",
      progress_callback: progress,
    });
    self.postMessage({ ready: true });
    return transcribe;
  } catch {
    self.postMessage({ error: true });
  }
}

const model = prepare();
self.onmessage = async ({ data }) => {
  try {
    const transcribe = await model;
    if (transcribe) {
      const { text } = await transcribe(data);
      self.postMessage({ text: text.trim() });
    }
  } catch {
    self.postMessage({ error: true });
  }
};
