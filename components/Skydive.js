import Link from "next/link";
import { useEffect, useState } from "react";
import { FiArrowRight, FiBookmark, FiShuffle } from "react-icons/fi";
import { Waveform } from "./Ornaments";

export const scenes = [
  { id: "top", name: "Home" },
  { id: "deepvest", name: "DeepVest", task: "Find DeepVest’s client report." },
  { id: "notesbot", name: "NotesBot", task: "Summarize a call in NotesBot." },
  { id: "approach", name: "Approach", task: "Show me how Tan builds products." },
  { id: "work-experience", name: "Experience", task: "Trace Tan’s work experience." },
  { id: "personal-projects", name: "Projects", task: "Compare Tan’s projects." },
  { id: "overview", name: "About", task: "Find out about Tan’s background." },
  { id: "contact", name: "Contact", task: "Get Tan’s resume and draft an intro.", target: ".contact-actions" },
];

export function NextScene({ cue }) {
  const next = scenes[scenes.findIndex(scene => scene.id === cue) + 1];
  return next && (
    <a className="next-scene" href={`#${next.id}`}>
      {next.name} <FiArrowRight aria-hidden="true" />
    </a>
  );
}

// Completing a scene changes the spoken suggestion only. Skydive and
// visitors activate the same named anchor when they are ready to leave.
export default function Skydive({ cue, instruction, href, alternatives = [], completed, target, highlight, status, review }) {
  const index = scenes.findIndex(scene => scene.id === cue);
  const scene = scenes[index];
  const next = review ? { name: "Review", id: "contact", task: "Review my saved work." } : completed && scenes[index + 1];
  const [choice, setChoice] = useState(0);
  const [marked, setMarked] = useState(null);
  const [preview, setPreview] = useState(null);
  const alternate = alternatives[choice - 1];
  const selector = alternate ? alternate.target : target || scene?.target;
  const markers = alternate ? alternate.highlight || selector : highlight || selector;
  const link = Boolean(next && !alternate);

  // Suggestions only change when the visitor asks or finishes an action.
  useEffect(() => {
    setChoice(0);
    setMarked(null);
    setPreview(null);
  }, [cue, instruction, completed, review]);

  const words = alternate?.instruction || instruction;
  const destination = alternate ? alternate.href : href;

  // The same guide handles taps, pointer previews and keyboard focus.
  // Use the actual controls, so the spotlight can never intercept a click.
  const show = !link && !status && words && (preview === words || marked === words);
  useEffect(() => {
    if (!show || !markers) return;
    const controls = document.querySelectorAll(markers);
    controls.forEach(node => node.setAttribute("data-guided", ""));
    return () => controls.forEach(node => node.removeAttribute("data-guided"));
  }, [show, markers, words]);

  if (status) return <div className="skydive" data-cue={cue} role="status"><Waveform /> {status}</div>;
  return (
    <div className="skydive" data-cue={cue}>
      <span className="skydive-label">
        <Waveform />
        <span><span className="say-to">Say to </span>Skydive</span>
        {alternatives.length > 0 && (
          <button className="another" type="button" aria-label="Another Skydive task" title="Another Skydive task"
            onClick={() => {
              setMarked(null);
              setPreview(null);
              setChoice(i => (i + 1) % (alternatives.length + 1));
            }}>
            <FiShuffle aria-hidden="true" />
          </button>
        )}
      </span>
      <span className="skydive-quote" aria-live="polite" aria-atomic="true">
        {link ? (
          <a className="scene-link" href={`#${next.id}`} aria-label={next.name}>
            {review && <FiBookmark className="review-icon" aria-hidden="true" />}
            “{next.task}” <FiArrowRight aria-hidden="true" />
          </a>
        ) : destination ? (
          <Link href={destination} className="scene-link" prefetch={false}>
            “{words}” <FiArrowRight aria-hidden="true" />
          </Link>
        ) : (
          <button type="button" className="find-targets" title="Highlight the controls"
            onPointerEnter={event => { if (event.pointerType === "mouse") setPreview(words); }}
            onPointerLeave={() => setPreview(null)}
            onFocus={event => { if (event.target.matches(":focus-visible")) setPreview(words); }}
            onBlur={() => setPreview(null)}
            aria-pressed={marked === words} onClick={() => setMarked(marked === words ? null : words)}>
            <span key={words}>“{words}”</span>
          </button>
        )}
      </span>
    </div>
  );
}
