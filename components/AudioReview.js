import { FiDownload } from "react-icons/fi";
import { wav } from "../lib/notes/audio.mjs";

function reading(value) {
  return Number.isFinite(value) ? value.toFixed(1).replace("-", "−") : "−∞";
}

function captureDetails(note) {
  if (note.example) return "The sample is a synthesized voice stored in lossless FLAC.";
  const { sampleRate, noiseSuppression, autoGainControl, echoCancellation } = note.inputSettings;
  const enabled = [noiseSuppression && "noise suppression", autoGainControl && "automatic gain",
    echoCancellation && "echo cancellation"].filter(Boolean);
  return [
    note.fallback ? "This browser used compressed audio capture." : "An AudioWorklet captured 32-bit float PCM.",
    sampleRate && "The browser reported a " + sampleRate / 1000 + " kHz input.",
    enabled.length && "The browser kept " + enabled.join(" and ") + " on.",
  ].filter(Boolean).join(" ");
}

export function InputLevel({ peak, clipped }) {
  const db = 20 * Math.log10(peak);
  const label = clipped ? "Clip risk · move back" : reading(db) + " dBFS";
  return (
    <div className="note-meter">
      <span>Mic</span>
      <div role="meter" aria-label="Mic peak" aria-valuemin="-60" aria-valuemax="0"
        aria-valuenow={Math.round(Math.min(0, Math.max(-60, db)))} aria-valuetext={label}>
        <div style={{ transform: "scaleX(" + Math.min(1, Math.max(0, 1 + db / 60)) + ")" }} />
      </div>
      <span data-hot={clipped}>{label}</span>
    </div>
  );
}

export default function AudioReview({ note, enhanced, matched, select }) {
  const current = enhanced && note.enhanced ? note.enhanced : note.original;
  const version = current === note.enhanced ? "Enhanced" : "Original";
  function download() {
    const url = URL.createObjectURL(wav(current.pcm));
    const link = document.createElement("a");
    link.href = url;
    link.download = "NotesBot-" + (note.fan ? "fan-" : "") + version.toLowerCase() + ".wav";
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  }

  return (
    <div className="note-review">
      <div className="note-mix">
        {note.enhanced ? (
          <>
            <div className="note-versions" role="group" aria-label="Compare audio">
              {[false, true].map(wet => (
                <button type="button" key={String(wet)} aria-pressed={wet === enhanced}
                  onClick={() => select(wet, matched)}>{wet ? "Enhanced" : "Original"}</button>
              ))}
            </div>
            <label title="Listen at equal loudness. Downloads keep their original levels.">
              <input type="checkbox" aria-label="Match loudness" checked={matched} onChange={event => select(enhanced, event.target.checked)} />
              <span>Match <span className="note-unit">loudness</span></span>
            </label>
          </>
        ) : <span>Original audio</span>}
        <button type="button" className="note-download" onClick={download}
          title={"Download " + version.toLowerCase() + " audio as a 24-bit WAV"}
          aria-label={"Download " + version.toLowerCase() + " WAV"}>
          <FiDownload aria-hidden="true" /> <span>WAV</span>
        </button>
      </div>
      <details className="note-levels">
        <summary>
          <span className="sr-only">Audio details for the {version.toLowerCase()} file</span>
          <span>48 kHz mono</span>
          {note.enhanced && <>
            <span>{reading(current.lufs)} LUFS</span>
            <span>{reading(current.peak)} dBTP</span>
          </>}
        </summary>
        <p>{captureDetails(note)}{" "}
          {note.fan && "Both versions start with the same simulated fan noise. "}
          {note.enhanced ? <>The enhanced track uses a 65 Hz high-pass filter, gentle compression and a peak limiter.
          {" "}{note.mix ? "It blends in " + Math.round(note.mix * 100) + "% denoised audio." : "The denoiser skipped this take."}
          {" "}The readings show file levels. Matching affects playback only.</> :
          "Enhancement is unavailable. You can still listen to the original."}
        </p>
      </details>
      {Number.isFinite(note.reduction) && <p className="note-reduction">
        At matched loudness, the pause at 0:03 is <strong>{note.reduction.toFixed(1)} dB quieter</strong> after enhancement.
      </p>}
      {note.clipped && <p className="note-warning">The mic reached full scale. Try moving back a little.</p>}
    </div>
  );
}
