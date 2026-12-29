import { LIMIT, RATE, peaks, wav, compareGains } from "./audio.mjs";

// No microphone input ever enters the playback graph. The two files share
// one playhead, so even repeated switches mid-syllable remain synchronized.
export function monitor(element) {
  const context = new AudioContext();
  const source = context.createMediaElementSource(element);
  const splitter = context.createChannelSplitter(2);
  source.connect(splitter);
  const gains = [0, 1].map(channel => {
    const node = context.createGain();
    node.gain.value = 0;
    splitter.connect(node, channel);
    node.connect(context.destination);
    return node.gain;
  });
  return {
    context,
    select(clip, enhanced, match) {
      const tracks = clip?.enhanced && match ? compareGains(clip.original, clip.enhanced) : [1, 1];
      const time = context.currentTime;
      const selected = clip?.enhanced && enhanced ? 1 : 0;
      gains.forEach((gain, index) => {
        const target = index === selected ? tracks[index] : 0;
        gain.cancelScheduledValues(time);
        gain.setValueAtTime(element.paused ? target : gain.value, time);
        gain.linearRampToValueAtTime(target, time + 0.015);
      });
    },
  };
}

export async function prepareClip(pcm, signal) {
  const clip = await new Promise(resolve => {
    let worker, timeout;
    function done(value) {
      clearTimeout(timeout);
      worker?.terminate();
      signal.removeEventListener("abort", cancel);
      resolve(value);
    }
    const cancel = () => done(null);
    if (signal.aborted) return cancel();
    try {
      worker = new Worker(new URL("./audio.worker.js", import.meta.url), { type: "module" });
      signal.addEventListener("abort", cancel, { once: true });
      timeout = setTimeout(cancel, 10000);
      worker.onmessage = event => done(event.data);
      worker.onerror = cancel;
      worker.postMessage(pcm);
    } catch {
      cancel();
    }
  });
  if (signal.aborted) return null;
  // Preserve the unprocessed take on browsers where WebAssembly fails.
  if (clip) return clip;
  const { bins, max } = peaks(pcm);
  return { duration: pcm.length / RATE, preview: wav(pcm), original: { pcm, peaks: bins.map(v => v / (max || 1)) } };
}

export async function decodeClip(blob) {
  const decoder = new OfflineAudioContext(1, 1, RATE);
  const buffer = await decoder.decodeAudioData(await blob.arrayBuffer());
  return buffer.getChannelData(0).slice(0, RATE * LIMIT);
}
