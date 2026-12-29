import Image from "next/image";
import { FiArrowUpRight } from "react-icons/fi";
import { notesBotAudio, notesBotStats, personalProjects } from "../lib/catalog";
import FishSchools from "./FishSchools";
import DeepSeaLife from "./DeepSeaLife";
import { SaveWork } from "./Shortlist";
import VoiceNote from "./VoiceNote";

const notesBot = personalProjects[0];

export function notesCue(view) {
  const [instruction, target] = {
    ready: ["Play the sample call.", ".sample-play"],
    requesting: ["Cancel the mic request.", ".note-reset"],
    recording: ["Finish the voice note.", ".note-stop"],
    processing: ["Cancel transcription.", ".note-reset"],
    transcript: ["Show me the action items.", ".sample-summary"],
    editing: ["Summarize my note.", ".note-submit"],
    summary: ["Find the task in the transcript.", ".note-detail"],
  }[view];
  return {
    entry: notesBot,
    completed: view === "summary",
    instruction,
    target,
    alternatives: [
      ...(view === "ready" ? [{ instruction: "Record a 15-second update.", target: ".note-record" }] : []),
      ...(view === "summary" ? [{ instruction, target }] : []),
      { instruction: "Save NotesBot for our call.", target: "#notesbot .save-work" },
    ],
  };
}

// The threads of the voice trace settle onto the architect's measuring line.
// The dividers occupy the last 270 × 180 units, with their point at (1108,144).
function DraftingWave() {
  return (
    <div className="drafting-wave" aria-hidden="true">
      <svg viewBox="0 0 1200 180" fill="none" stroke="currentColor">
        <g strokeWidth="1.1">
          {Array.from({ length: 25 }, (_, i) => {
            const t = i / 24;
            return (
              <path key={i} opacity={.39 + t * .52} d={`M0 108
                C70 108 ${76 + 8 * t} ${52 + 83 * t} ${128 + 28 * t} ${52 + 83 * t}
                S${213 + 75 * t} ${154 - 142 * t} ${272 + 75 * t} ${154 - 142 * t}
                S${390 + 65 * t} ${57 + 93 * t} ${446 + 65 * t} ${57 + 93 * t}
                S${535 + 46 * t} ${137 - 42 * t} ${580 + 36 * t} ${137 - 42 * t}
                S660 144 711 144`} />
            );
          })}
        </g>
        <g strokeWidth="1" opacity=".62">
          <path d="M711 144H934M711 77V170M862 114V170" />
          <path d="M663 113H955M755 91V168M824 106V162" strokeDasharray="2 5" />
          <path d="M681 144a105 105 0 0 1 201-42M711 144a75 75 0 0 1 150 0" opacity=".47" />
          {Array.from({ length: 20 }, (_, i) => (
            <path key={i} d={`M${722 + 10 * i} 144v-${i % 5 ? 5 : 11}`} />
          ))}
        </g>
        <circle cx="711" cy="144" r="4.5" fill="var(--sun)" stroke="none" />
      </svg>
      <Image src="/assets/images/architect.webp" width={960} height={640} unoptimized alt="" />
    </div>
  );
}

export default function NotesBot({ view, onView, scene }) {
  return (
    <section className="paper-section feature notes" id="notesbot" data-light={scene.light} aria-labelledby="notesbot-heading">
      <FishSchools paused={scene.paused} />
      <div className="wrap">
        <div className="notes-story">
          <div className="feature-heading">
            <div className="byline">Co-founder &amp; engineer · Discord voice notes</div>
            <h2 id="notesbot-heading"><a href={notesBot.link} target="_blank" rel="noreferrer">NotesBot <FiArrowUpRight aria-hidden="true" /></a></h2>
            <SaveWork entry={notesBot} />
          </div>
          <p className="premise">I built the first Discord note-taking bot that transcribes and summarizes voice calls.</p>
          <p>{notesBotAudio}</p>
          <p>
            Anyone who missed the call can see what the team decided and which tasks are theirs.
            NotesBot runs on an optimized server and has transcribed{" "}
            <strong className="whitespace-nowrap">{notesBotStats.hours} hours of calls</strong> with{" "}
            <strong className="whitespace-nowrap">{notesBotStats.uptime} uptime</strong>.
          </p>
        </div>
        <VoiceNote view={view} onView={onView} paused={scene.paused} />
        <dl className="feature-numbers">
          {notesBot.results.map(([value, label]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
        </dl>
      </div>
      <div className="seabed">
        <DeepSeaLife zone="ruins" paused={scene.paused} />
        <DraftingWave />
      </div>
    </section>
  );
}
