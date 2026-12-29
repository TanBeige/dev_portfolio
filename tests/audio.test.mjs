import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { runInNewContext } from "node:vm";
import { LIMIT, RATE, compareGains, peaks, samplePauseReduction, simulateFan, wav } from "../lib/notes/audio.mjs";

test("mono WAV exports 24-bit signed PCM with a padded final chunk", async () => {
  const bytes = Buffer.from(await wav(Float32Array.of(-1.1, -.5, 0, .5, 1.1)).arrayBuffer());
  assert.equal(bytes.toString("ascii", 0, 4), "RIFF");
  assert.equal(bytes.readUInt32LE(4), bytes.length - 8);
  assert.equal(bytes.readUInt16LE(20), 1);
  assert.equal(bytes.readUInt16LE(22), 1);
  assert.equal(bytes.readUInt32LE(24), 48000);
  assert.equal(bytes.readUInt32LE(28), 144000);
  assert.equal(bytes.readUInt16LE(34), 24);
  assert.equal(bytes.readUInt32LE(40), 15);
  assert.equal(bytes.length, 60);
  assert.deepEqual([44, 47, 50, 53, 56].map(i => bytes.readIntLE(i, 3)),
    [-8388608, -4194304, 0, 4194304, 8388607]);
  assert.equal(bytes[59], 0);
});

test("a single preview interleaves the original and processed samples in sync", async () => {
  const bytes = Buffer.from(await wav([0, .25], [-.5, -.25]).arrayBuffer());
  assert.equal(bytes.readUInt16LE(22), 2);
  assert.equal(bytes.readUInt16LE(32), 6);
  assert.deepEqual([44, 47, 50, 53].map(i => bytes.readIntLE(i, 3)),
    [0, -4194304, 2097152, -2097152]);
});

test("matching respects the louder true peak, and leaves silence alone", () => {
  const raw = { lufs: -27, peak: -3.5 };
  const master = { lufs: -20.8, peak: -1.5 };
  const [a, b] = compareGains(raw, master);
  const db = x => 20 * Math.log10(x);
  assert.ok(Math.abs(raw.lufs + db(a) - (master.lufs + db(b))) < 1e-6);
  assert.ok(raw.peak + db(a) <= -1 + 1e-6);
  assert.ok(master.peak + db(b) <= -1);
  assert.deepEqual(compareGains({ lufs: -Infinity }, master), [1, 1]);
});

test("the sample reports a loudness-matched difference only over its known pause", () => {
  const original = { lufs: -22, peak: -3, pcm: new Float32Array(4 * RATE).fill(.1) };
  const enhanced = { lufs: -19, peak: -2, pcm: new Float32Array(4 * RATE).fill(.8) };
  enhanced.pcm.fill(.05, 3 * RATE, 3.4 * RATE);
  assert.ok(Math.abs(samplePauseReduction(original, enhanced) - 9.0206) < .001);
});

test("the worklet captures mono samples exactly once and honors the frame limit", async () => {
  const script = await readFile(new URL("../public/assets/audio/notes-capture.js", import.meta.url), "utf8");
  let Capture;
  const results = [];
  runInNewContext(script, {
    sampleRate: RATE,
    registerProcessor(name, ctor) { Capture = ctor; },
    AudioWorkletProcessor: class { port = { postMessage: message => results.push(message) }; },
  });
  const processor = new Capture({ processorOptions: { frames: 4801 } });
  const block = new Float32Array(128).fill(.125);
  block[70] = -.875;
  for (let i = 0; i < 37; i++) assert.equal(processor.process([[block]]), true);
  assert.equal(processor.process([[block]]), false);
  processor.port.onmessage();
  assert.equal(results.length, 2);
  assert.equal(results[0].peak, .875);
  assert.equal(results[1].length, 4801);
  assert.equal(results[1].samples[70], -.875);
  assert.equal(results[1].samples[4800], .125);
  const short = new Capture({ processorOptions: { frames: RATE * LIMIT } });
  short.process([[block]]);
  short.port.onmessage();
  assert.equal(results.at(-1).length, 128);
});

test("the shipped WASM handles fan noise, protects transients and retains pause timing", async () => {
  const clean = new Float32Array(RATE * 2 + 13);
  for (let i = 0; i < clean.length; i++) {
    if (i % RATE < RATE / 2) clean[i] = .14 * Math.sin(2 * Math.PI * 240 * i / RATE);
  }
  clean[1000] = .94;
  const noisy = simulateFan(clean);
  assert.equal(clean[RATE - 1], 0);
  assert.deepEqual(simulateFan(clean), noisy);
  assert.ok(peaks(noisy).max > .9);
  const wasm = await readFile(new URL("../lib/notes/voice.wasm", import.meta.url));
  const { instance } = await WebAssembly.instantiate(wasm);
  const { memory, allocate, enhance } = instance.exports;
  const ptr = allocate(noisy.length);
  new Float32Array(memory.buffer, ptr + 20, noisy.length).set(noisy);
  enhance();
  const [raw, rawPeak, lufs, peak, mix] = new Float32Array(memory.buffer, ptr, 5);
  assert.ok([raw, rawPeak, lufs, peak, mix].every(Number.isFinite));
  assert.ok(peak <= -1.49 && mix > 0 && mix <= .89);
  const processed = new Float32Array(memory.buffer, ptr + 20, noisy.length);
  const pause = x => 10 * Math.log10(x.slice(.7 * RATE, .98 * RATE).reduce((e, v) => e + v * v, 0));
  assert.ok(pause(processed) - lufs < pause(noisy) - raw - 3);
  assert.ok(processed.every(x => Number.isFinite(x) && Math.abs(x) < 1));
});
