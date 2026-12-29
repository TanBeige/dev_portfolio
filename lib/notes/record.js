import { LIMIT, RATE, peaks } from "./audio.mjs";
import { decodeClip, prepareClip } from "./compare";

// Keep a separate 16 kHz mono input for the existing recognition model.
// The listening and export paths never pass through this resampler.
async function speechSamples(pcm) {
  const decoder = new OfflineAudioContext(1, Math.ceil(pcm.length / 3), 16000);
  const source = decoder.createBufferSource();
  source.buffer = decoder.createBuffer(1, pcm.length, RATE);
  source.buffer.copyToChannel(pcm, 0);
  source.connect(decoder.destination);
  source.start();
  return (await decoder.startRendering()).getChannelData(0);
}

export function recordNote({ onStart, onLevel, onStop, onClip, onProgress, onResult, onError }) {
  const controller = new AbortController();
  const { signal } = controller;
  let stream, context, recorder, capture, worker, timer, meter, inputSettings;
  let failed = false;
  let finishing = false;
  let sent = false;

  function releaseMic() {
    clearTimeout(timer);
    clearInterval(meter);
    if (recorder?.state === "recording") recorder.stop();
    if (capture) {
      capture.port.close();
      capture.disconnect();
    }
    stream?.getTracks().forEach(track => track.stop());
    context?.close();
    stream = context = capture = null;
  }

  function cancel() {
    controller.abort();
    releaseMic();
    worker?.terminate();
  }

  function fail(message) {
    if (signal.aborted) return;
    cancel();
    onError(message);
  }

  function modelError() {
    // Never interrupt the take if the optional model download fails.
    failed = true;
    if (sent) fail("Automatic transcription is unavailable. Play your note and type what you said.");
  }

  function startModel() {
    try {
      worker = new Worker(new URL("./transcribe.worker.js", import.meta.url), { type: "module" });
      worker.onerror = modelError;
      worker.onmessage = ({ data }) => {
        if (signal.aborted) return;
        if (data.error) return modelError();
        if (data.text === undefined) return onProgress(data);
        if (!data.text) return fail("No words came through. Type your note or try again.");
        cancel();
        onResult(data.text);
      };
    } catch {
      modelError();
    }
  }

  async function finish(input, fallback = false) {
    if (signal.aborted || finishing) return;
    finishing = true;
    releaseMic();
    onStop();
    timer = setTimeout(() => fail("Transcription timed out. Type your note or try again."), 60000);
    try {
      const pcm = fallback ? await decodeClip(input) : input;
      if (signal.aborted) return;
      if (!pcm.length) return fail("Nothing was recorded. Try a longer note.");
      const clip = await prepareClip(pcm, signal);
      if (signal.aborted) return;
      const { max } = peaks(pcm);
      onClip({ ...clip, inputSettings, fallback, clipped: max >= 0.999 });
      if (max < 0.001 || clip.duration < 0.6) return fail("I couldn’t hear enough speech. Type your note or try again.");
      const speech = await speechSamples(pcm);
      if (signal.aborted) return;
      sent = true;
      if (failed) return modelError();
      worker.postMessage(speech, [speech.buffer]);
    } catch {
      fail("This browser couldn’t process the recording. Type your note or try the sample.");
    }
  }

  function stop() {
    if (signal.aborted || finishing) return;
    if (capture) {
      capture.port.postMessage("stop");
      clearTimeout(timer);
      timer = setTimeout(() => fail("The microphone stopped responding. Please try again."), 1000);
    } else if (recorder?.state === "recording") {
      recorder.stop();
    }
  }

  async function start() {
    if (!navigator.mediaDevices?.getUserMedia || !window.AudioContext || !window.OfflineAudioContext) {
      return fail("Recording isn’t available here. Type a note or try the sample.");
    }
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: {
        channelCount: 1, sampleRate: RATE, echoCancellation: false,
        noiseSuppression: false, autoGainControl: false,
      } });
      if (signal.aborted) return releaseMic();
      const track = stream.getAudioTracks()[0];
      const { sampleRate, noiseSuppression, autoGainControl, echoCancellation } = track.getSettings?.() || {};
      inputSettings = { sampleRate, noiseSuppression, autoGainControl, echoCancellation };
      try {
        context = new AudioContext({ sampleRate: RATE });
      } catch {
        context = new AudioContext();
      }
      const analyser = context.createAnalyser();
      analyser.fftSize = 2048;
      context.createMediaStreamSource(stream).connect(analyser);
      if (context.audioWorklet && context.sampleRate === RATE) {
        try {
          await context.audioWorklet.addModule("/assets/audio/notes-capture.js");
          if (signal.aborted) return;
          capture = new AudioWorkletNode(context, "notes-capture", {
            channelCountMode: "explicit", channelCount: 1, outputChannelCount: [1],
            processorOptions: { frames: RATE * LIMIT },
          });
        } catch {
          // Some embedded browsers support only encoded MediaRecorder input.
        }
      }
      if (signal.aborted) return;
      const interrupted = () => fail("Recording stopped unexpectedly. Type a note or try again.");
      if (capture) {
        capture.port.onmessage = ({ data }) => {
          if (signal.aborted) return;
          if (data.samples) finish(data.samples.subarray(0, data.length));
          else onLevel(data.peak);
        };
        capture.onprocessorerror = interrupted;
        analyser.connect(capture).connect(context.destination);
        context.resume().catch(interrupted);
      } else {
        const chunks = [];
        recorder = new MediaRecorder(stream, { audioBitsPerSecond: 192000 });
        recorder.ondataavailable = ({ data }) => { if (data.size) chunks.push(data); };
        recorder.onerror = interrupted;
        recorder.onstop = () => finish(new Blob(chunks, { type: recorder.mimeType }), true);
        recorder.start();
        const block = new Float32Array(analyser.fftSize);
        meter = setInterval(() => {
          analyser.getFloatTimeDomainData(block);
          onLevel(peaks(block).max);
        }, 100);
      }
      track.onended = stop;
      timer = setTimeout(stop, LIMIT * 1000);
      onStart(analyser);
      startModel();
    } catch (error) {
      fail(error.name === "NotAllowedError"
        ? "Microphone access is off. Type a note or try the sample."
        : "Couldn’t start the microphone. Type a note or try the sample.");
    }
  }

  start();
  return { stop, cancel };
}
