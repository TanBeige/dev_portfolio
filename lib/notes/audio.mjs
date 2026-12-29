export const RATE = 48000;
export const LIMIT = 15;

// A repeatable listening test, applied to the bundled sample only.
// Mix low-passed noise and a 50 Hz hum before either version is processed.
export function simulateFan(clean) {
  let seed = 7199, air = 0;
  return clean.map((sample, i) => {
    seed = (seed * 16807) % 2147483647;
    air = .975 * air + .025 * (2 * seed / 2147483647 - 1);
    return sample + .08 * air + .012 * Math.sin(2 * Math.PI * 50 * i / RATE);
  });
}

export function peaks(pcm) {
  const bins = new Float32Array(96);
  let max = 0;
  for (let i = 0; i < pcm.length; i++) {
    const bin = Math.floor(i * bins.length / pcm.length);
    const value = Math.abs(pcm[i]);
    bins[bin] = Math.max(value, bins[bin]);
    max = Math.max(value, max);
  }
  return { bins, max };
}

// A mono file for export, or two sample-aligned channels for instant A/B
// playback. The latter is routed through a splitter, never to headphones directly.
export function wav(...channels) {
  const stride = channels.length * 3;
  const size = stride * channels[0].length;
  const buffer = new ArrayBuffer(44 + size + size % 2);
  const view = new DataView(buffer);
  const bytes = new Uint8Array(buffer);
  function tag(offset, label) {
    for (let i = 0; i < label.length; i++) bytes[offset + i] = label.charCodeAt(i);
  }
  tag(0, "RIFF");
  view.setUint32(4, buffer.byteLength - 8, true);
  tag(8, "WAVEfmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, channels.length, true);
  view.setUint32(24, RATE, true);
  view.setUint32(28, RATE * stride, true);
  view.setUint16(32, stride, true);
  view.setUint16(34, 24, true);
  tag(36, "data");
  view.setUint32(40, size, true);
  for (let c = 0; c < channels.length; c++) {
    const pcm = channels[c];
    for (let i = 0, p = 44 + c * 3; i < pcm.length; i++, p += stride) {
      const sample = Math.max(-8388608, Math.min(8388607, Math.round(pcm[i] * 8388608)));
      bytes[p] = sample;
      bytes[p + 1] = sample >> 8;
      bytes[p + 2] = sample >> 16;
    }
  }
  return new Blob([buffer], { type: "audio/wav" });
}

// Allow the reference to come up only as far as its true peaks permit.
// This gain belongs to the monitor, never to the downloaded master.
export function compareGains(original, enhanced) {
  if (!Number.isFinite(original.lufs) || !Number.isFinite(enhanced.lufs)) return [1, 1];
  const target = Math.min(enhanced.lufs, original.lufs - 1 - original.peak);
  return [original, enhanced].map(track => Math.pow(10, (target - track.lufs) / 20));
}

// The bundled speaker pauses from 3.0 to 3.4 s. Only measure this known
// interval on the fan test, never assume a visitor's voice is silent there.
export function samplePauseReduction(original, enhanced) {
  const [dry, wet] = compareGains(original, enhanced);
  function energy({ pcm }) {
    let sum = 0;
    for (let i = RATE * 3; i < RATE * 3.4; i++) sum += pcm[i] * pcm[i];
    return sum;
  }
  return 10 * Math.log10(energy(original) * dry * dry / (energy(enhanced) * wet * wet));
}
