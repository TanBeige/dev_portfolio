import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { FiArrowRight, FiCheck, FiCopy, FiCornerUpLeft, FiEdit3, FiLock, FiMic, FiPause, FiPlay, FiRotateCcw, FiSquare } from "react-icons/fi";
import { LIMIT, samplePauseReduction, simulateFan, wav } from "../lib/notes/audio.mjs";
import { decodeClip, monitor, prepareClip } from "../lib/notes/compare";
import { recordNote } from "../lib/notes/record";
import { summarizeNote } from "../lib/notes/brief.mjs";
import { Sun } from "./Ornaments";
import VoiceWave from "./VoiceWave";
import AudioReview, { InputLevel } from "./AudioReview";

const sample = {
  example: true,
  text: "People keep missing their tasks in the transcript. Let’s put action items first. Maya will test the new layout by Friday.",
  src: "/assets/audio/notesbot.mp3",
  duration: 9.4,
  words: [.17, .54, .79, 1.14, 1.38, 2.04, 2.17, 2.34, 3.45, 3.72, 3.97, 4.36, 4.82, 5.84, 6.45, 6.61, 6.95, 7.1, 7.29, 8.25, 8.49],
  peaks: Array.from("1188a1637698829gb0001c99bd228501000de486xx3666a622d811100004lqa81685q163438766000000zgcf57300000", ch => parseInt(ch, 36) / 35),
};

function clock(seconds) {
  return "0:" + String(Math.floor(seconds)).padStart(2, "0");
}

function NoteResult({ view, onView, note, time, playing, seek, paused }) {
  const panels = useRef(null);
  const [selection, setSelection] = useState(null);
  const [copy, setCopy] = useState("Copy summary");
  const summary = view === "summary";
  const { details, score } = useMemo(() => summarizeNote(note.text), [note.text]);
  const words = useMemo(() => Array.from(note.text.matchAll(/\S+/g)), [note.text]);
  const active = note.words?.findLastIndex(start => start <= time);

  if (selection !== null && (playing || summary)) setSelection(null);
  if (!summary && copy !== "Copy summary") setCopy("Copy summary");

  async function copySummary() {
    const lines = details.filter(item => item.text).map(item => item.label + " — " + item.text);
    try {
      await navigator.clipboard.writeText(lines.join("\n"));
      setCopy("Copied");
    } catch {
      setCopy("Select text to copy");
    }
  }

  // Keep both layouts measurable so each extracted phrase can travel from
  // its position in the actual transcript, even after line wrapping.
  useLayoutEffect(() => {
    if (!summary || paused) return;
    const animations = [];
    const root = panels.current;
    root.querySelectorAll("[data-answer]").forEach(node => {
      const word = root.querySelector('[data-phrase="' + node.dataset.answer + '"]');
      if (!word) return;
      const from = word.getBoundingClientRect();
      const to = node.getBoundingClientRect();
      animations.push(node.animate([
        { transform: "translate(" + (from.left - to.left) + "px," + (from.top - to.top) + "px)", opacity: .35 },
        { transform: "translate(0,0)", opacity: 1 },
      ], { duration: 520, delay: Number(node.dataset.answer) * 75, easing: "cubic-bezier(.2,.75,.24,1)", fill: "backwards" }));
    });
    return () => animations.forEach(animation => animation.cancel());
  }, [summary, paused]);

  const lower = " " + note.text.toLowerCase();
  const ranges = details.map(({ source }) => {
    if (!source) return null;
    const start = lower.lastIndexOf(" " + source.toLowerCase());
    if (start < 0) return null;
    return [start, start + source.length];
  });

  return (
    <>
      <div className="note-switch" role="group" aria-label="View note">
        <button type="button" aria-pressed={!summary} onClick={() => onView("transcript")}>Transcript</button>
        <button type="button" className="sample-summary" aria-pressed={summary} onClick={() => onView("summary")}>Summary</button>
        {summary && (
          <span className="note-score" aria-label={score + " of 3 details found"}>
            {[1, 2, 3].map(n => <Sun key={n} className={n <= score ? "earned" : ""} />)}
            {score}/3
          </span>
        )}
      </div>
      <div className="note-panels" ref={panels}>
        <div className="note-transcript" aria-hidden={summary}>
          {words.map(({ 0: word, index: offset }, i) => {
            const key = ranges.findIndex(range => range && range[0] <= offset && offset < range[1]);
            const highlight = playing ? active === i : key === selection;
            return (
              <span key={i} style={{ "--word": Math.min(i, 35) }} data-phrase={key < 0 ? undefined : key}
                className={highlight ? "speaking" : playing && i > active ? "upcoming" : ""}>
                {word}{" "}
              </span>
            );
          })}
        </div>
        <div className="note-brief" aria-hidden={!summary}>
          {details.map(({ label, text }, i) => (
            <button type="button" key={label} className="note-detail" disabled={!text}
              title={text ? "Show in transcript" : undefined}
              onClick={() => {
                const start = ranges[i]?.[0] || 0;
                const index = note.text.slice(0, start).split(" ").length - 1;
                setSelection(i);
                if (note.words) seek(note.words[index]);
                else onView("transcript");
              }}>
              <span>{label}</span>
              <strong data-answer={i}>{text || "Not mentioned"}</strong>
              {text && <FiCornerUpLeft aria-hidden="true" />}
            </button>
          ))}
        </div>
      </div>
      <div className="note-footer">
        {note.example ? (
          <button type="button" onClick={() => onView("ready")}>Try your own <FiArrowRight aria-hidden="true" /></button>
        ) : (
          <button type="button" onClick={() => onView("editing")}><FiEdit3 aria-hidden="true" /> Edit transcript</button>
        )}
        {summary ? (
          <button type="button" onClick={copySummary} aria-live="polite">
            {copy === "Copied" ? <FiCheck aria-hidden="true" /> : <FiCopy aria-hidden="true" />} {copy}
          </button>
        ) : <button type="button" onClick={() => onView("summary")}>Summarize <FiArrowRight aria-hidden="true" /></button>}
      </div>
    </>
  );
}

export default function VoiceNote({ view, onView, paused }) {
  const root = useRef(null);
  const player = useRef(null);
  const graph = useRef(null);
  const sampleRequest = useRef(null);
  const recording = useRef(null);
  const keyboard = useRef(false);
  const [analyser, setAnalyser] = useState(null);
  const [note, setNote] = useState({ text: "" });
  const [enhanced, setEnhanced] = useState(true);
  const [matched, setMatched] = useState(true);
  const [level, setLevel] = useState({ peak: 0, clipped: false });
  const track = enhanced && note.enhanced ? note.enhanced : note.original;
  const [time, setTime] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [progress, setProgress] = useState(null);
  const [message, setMessage] = useState("");
  const [reveal, setReveal] = useState(false);
  const capture = view === "recording";
  const waiting = view === "requesting";
  const processing = view === "processing";
  const editing = view === "editing";
  const result = editing || view === "transcript" || view === "summary" || (processing && Boolean(note.src));

  function openMonitor() {
    try {
      graph.current ??= monitor(player.current);
      return graph.current;
    } catch {
      return null;
    }
  }

  function attach(clip, info = { text: "" }) {
    const mix = openMonitor();
    if (!mix && clip.enhanced) {
      clip = { ...clip, enhanced: null, preview: wav(clip.original.pcm) };
    }
    const src = URL.createObjectURL(clip.preview);
    // Start a fan test on the noisy reference so the visitor can clean it up.
    const wet = !info.fan;
    mix?.select(clip, wet, true);
    if (!info.example) mix?.context.suspend().catch(() => {});
    player.current.src = src;
    setEnhanced(wet);
    setMatched(true);
    setNote({ ...info, ...clip, src });
  }

  function select(wet, match) {
    graph.current.select(note, wet, match);
    setEnhanced(wet);
    setMatched(match);
  }

  function reset() {
    recording.current?.cancel();
    recording.current = null;
    sampleRequest.current?.abort();
    sampleRequest.current = null;
    player.current.pause();
    player.current.removeAttribute("src");
    player.current.load();
    setNote({ text: "" });
    setMessage("");
    setAnalyser(null);
    setTime(0);
    setProgress(null);
    setReveal(false);
    onView("ready");
  }

  // Keyboard activation often removes the focused button. Follow the step
  // without pulling focus back from visitors who have moved on.
  useEffect(() => {
    const demo = root.current;
    if (!keyboard.current || (document.activeElement !== document.body && !demo.contains(document.activeElement))) return;
    const selector = {
      ready: ".note-record",
      requesting: ".note-reset",
      recording: ".note-stop",
      processing: ".note-reset",
      transcript: ".sample-play, .note-switch button",
      summary: ".sample-summary",
      editing: "textarea",
    }[view];
    demo.querySelector(selector)?.focus({ preventScroll: true });
  }, [view]);

  useEffect(() => {
    const el = player.current;
    const leave = () => {
      keyboard.current = false;
      el.pause();
      if (view === "requesting" || view === "recording" || sampleRequest.current) {
        sampleRequest.current?.abort();
        sampleRequest.current = null;
        recording.current?.cancel();
        recording.current = null;
        setNote({ text: "" });
        setAnalyser(null);
        onView("ready");
      }
    };
    const visibility = () => { if (document.hidden) leave(); };
    const observer = new IntersectionObserver(([entry]) => { if (!entry.isIntersecting) leave(); });
    observer.observe(root.current);
    document.addEventListener("visibilitychange", visibility);
    window.addEventListener("pagehide", leave);
    return () => {
      observer.disconnect();
      document.removeEventListener("visibilitychange", visibility);
      window.removeEventListener("pagehide", leave);
    };
  }, [view, onView]);

  useEffect(() => () => {
    recording.current?.cancel();
    sampleRequest.current?.abort();
    graph.current?.context.close();
  }, []);
  const recordingUrl = note.src?.startsWith("blob:") ? note.src : null;
  useEffect(() => {
    if (recordingUrl) return () => URL.revokeObjectURL(recordingUrl);
  }, [recordingUrl]);

  useEffect(() => {
    if (!capture) return;
    const start = performance.now();
    const timer = setInterval(() => setTime(Math.min(LIMIT, (performance.now() - start) / 1000)), 100);
    return () => clearInterval(timer);
  }, [capture]);

  useEffect(() => {
    if (!reveal || view !== "transcript") return;
    const next = setTimeout(() => {
      setReveal(false);
      onView("summary");
    }, note.example ? 650 : 2400);
    return () => clearTimeout(next);
  }, [reveal, view, note, onView]);

  function record() {
    setTime(0);
    setMessage("");
    setProgress(null);
    setLevel({ peak: 0, clipped: false });
    onView("requesting");
    function finish(text, error = "") {
      recording.current = null;
      setNote(previous => ({ ...previous, text: text.replace(/\s+/g, " ") }));
      setMessage(error);
      setAnalyser(null);
      setReveal(!error && player.current.paused);
      onView(error ? "editing" : "transcript");
    }
    recording.current = recordNote({
      onStart: input => { setAnalyser(input); onView("recording"); },
      onLevel: peak => setLevel(prev => ({ peak, clipped: prev.clipped || peak >= .999 })),
      onStop: () => { setTime(0); setAnalyser(null); onView("processing"); },
      onClip: attach,
      onProgress: setProgress,
      onResult: finish,
      onError: error => finish("", error),
    });
  }

  function changeView(next) {
    if (next === "ready") return reset();
    if (sampleRequest.current) sampleRequest.current.autoplay = false;
    player.current.pause();
    setReveal(false);
    onView(next);
  }

  function seek(seconds) {
    player.current.pause();
    if (note.src) player.current.currentTime = seconds;
    setTime(seconds);
    if (!editing && !processing) changeView("transcript");
  }

  function startPlayer() {
    player.current.play().catch(error => {
      if (error.name !== "AbortError") setMessage("Playback is unavailable. You can still read the transcript.");
    });
  }

  async function playSample(fan = false) {
    const request = new AbortController();
    request.autoplay = true;
    sampleRequest.current = request;
    const { signal } = request;
    const el = player.current;
    el.pause();
    const mix = openMonitor();
    mix?.context.resume().catch(() => {});
    setNote({ ...(note.example ? note : sample), loading: true });
    setMessage("");
    setTime(0);
    setReveal(false);
    onView("transcript");
    try {
      let clean = note.clean;
      if (!clean) {
        const response = await fetch("/assets/audio/notesbot.flac", { signal });
        if (!response.ok) throw new Error("Sample unavailable");
        clean = await decodeClip(await response.blob());
      }
      const clip = await prepareClip(fan ? simulateFan(clean) : clean, signal);
      if (signal.aborted) return;
      const reduction = fan && clip.enhanced ? samplePauseReduction(clip.original, clip.enhanced) : null;
      attach(clip, { ...sample, fan, clean, reduction });
    } catch {
      if (signal.aborted) return;
      mix?.select(null, false, false);
      el.src = sample.src;
      setNote(sample);
    }
    sampleRequest.current = null;
    if (request.autoplay) startPlayer();
  }

  function play() {
    if (view === "ready" || (editing && !note.src)) return playSample();
    const el = player.current;
    setReveal(false);
    if (!el.paused) return el.pause();
    graph.current?.context.resume().catch(() => {});
    if (!editing && !processing) onView("transcript");
    startPlayer();
  }

  const status = waiting ? "Allow microphone access to start" : capture ? "Recording" :
    processing ? (progress?.ready ? "Transcribing your voice…" : "Loading the speech model…") : "Turn your voice into notes";

  return (
    <div ref={root} className="note-demo" data-view={view} data-result={result} role="group" aria-label="NotesBot voice demo"
      onPointerDownCapture={() => { keyboard.current = false; }}
      onKeyDownCapture={() => { keyboard.current = true; }}>
      <span className="sr-only" role="status">
        {view === "transcript" && "Transcript ready."}
        {view === "summary" && "Summary ready. Select a detail to find it in the transcript."}
      </span>
      <audio ref={player} preload="metadata"
        onPlay={() => setPlaying(true)} onPause={event => {
          setPlaying(false);
          if (event.currentTarget.paused && !sampleRequest.current) graph.current?.context.suspend().catch(() => {});
        }}
        onTimeUpdate={event => { if (result) setTime(event.currentTarget.currentTime); }}
        onEnded={() => { setPlaying(false); if (!editing && !processing) setReveal(true); }} />
      <VoiceWave compact={result} paused={paused} analyser={analyser} processing={processing && !result}
        peaks={track?.peaks || note.peaks} player={player} duration={note.duration} />
      {!result ? (
        <div className="note-prompt">
          <h3><span role="status">{status}</span>{capture && <time> {clock(time)} / 0:{LIMIT}</time>}</h3>
          <p>{processing ? (progress?.ready ? "Finding the key details." :
            "First use only" + (progress?.mb ? " · " + progress.mb + " MB loaded" : ""))
            : capture ? "Name the owner, the task and the deadline." : "In 15 seconds, say who’s doing what and by when."}</p>
          <div className="note-actions">
            {view === "ready" ? (
              <>
                <button type="button" className="action note-record" onClick={record} aria-describedby="note-privacy"
                  title="Audio stays on your device. The first recording downloads a speech model.">
                  <FiMic aria-hidden="true" /> Record a note
                </button>
                <button type="button" className="sample-play" onClick={play}><FiPlay aria-hidden="true" /> Play sample</button>
              </>
            ) : (
              <>
                {capture && <button type="button" className="action note-stop" onClick={() => recording.current.stop()}><FiSquare aria-hidden="true" /> Finish note</button>}
                <button type="button" className="note-reset" onClick={reset}>Cancel</button>
              </>
            )}
          </div>
          <div className="note-privacy">
            {capture ? <InputLevel {...level} /> : <span id="note-privacy"><FiLock aria-hidden="true" />
              {view === "ready" ? "English · On-device · ~40 MB first use" : "Your audio stays on this device"}
            </span>}
            {view === "ready" && <button type="button" onClick={() => {
              setNote({ text: "" });
              changeView("editing");
            }}>Type instead</button>}
          </div>
        </div>
      ) : (
        <div className="note-result">
          <div className="note-top">
            <h3>{note.example ? "Sample call" : note.src ? "Your recording" : "Your note"}</h3>
            {note.example && note.enhanced && (
              <label className="note-fan" title="Replay the sample with or without simulated fan noise">
                <input type="checkbox" checked={note.fan} disabled={note.loading}
                  onChange={event => playSample(event.target.checked)} /> Simulate fan
              </label>
            )}
            <button type="button" className="note-reset" onClick={reset}><FiRotateCcw aria-hidden="true" /> Start over</button>
          </div>
          {note.src && (
            <div className="note-transport">
              <button type="button" className="sample-play" disabled={note.loading} aria-label={note.loading ? "Preparing sample" : playing ? "Pause" : "Play"} onClick={play}>
                {playing ? <FiPause aria-hidden="true" /> : <FiPlay aria-hidden="true" />}
              </button>
              <input type="range" min="0" max={note.duration} step=".01" aria-label="Seek recording" disabled={note.loading}
                aria-valuetext={clock(time) + " of " + clock(note.duration)} value={Math.min(time, note.duration)}
                onChange={event => seek(event.currentTarget.valueAsNumber)} />
              <span>{clock(time)} / {clock(note.duration)}</span>
            </div>
          )}
          {note.original && <AudioReview note={note} enhanced={enhanced} matched={matched} select={select} />}
          {message && <p className="note-message" role="status">{message}</p>}
          {processing ? (
            <p className="note-message" role="status">{status} {!progress?.ready && progress?.mb ? progress.mb + " MB loaded" : ""}</p>
          ) : editing ? (
            <form className="note-editor" onSubmit={event => {
              event.preventDefault();
              const text = event.currentTarget.elements.transcript.value.trim().replace(/\s+/g, " ");
              if (!text) return;
              setNote({ ...note, text });
              setMessage("");
              changeView("summary");
            }}>
              <label htmlFor="note-text">Transcript</label>
              <textarea id="note-text" name="transcript" required maxLength={400} defaultValue={note.text}
                onInput={event => event.target.setCustomValidity(event.target.value.trim() ? "" : "Enter a note first.")}
                placeholder="Maya will test the new layout by Friday." />
              <div className="note-actions">
                <button type="submit" className="action note-submit"><FiCheck aria-hidden="true" /> Summarize</button>
                {!note.src && <button type="button" className="sample-play" onClick={play}><FiPlay aria-hidden="true" /> Play sample</button>}
              </div>
            </form>
          ) : (
            <NoteResult note={note} view={view} onView={changeView} playing={playing} time={time} seek={seek} paused={paused} />
          )}
        </div>
      )}
    </div>
  );
}
