import Image from "next/image";
import { useEffect, useRef } from "react";
import { FiArrowLeft, FiArrowRight } from "react-icons/fi";
import { Temple, Theatre, StoryDrawing } from "./Landmarks";
import DeepSeaLife from "./DeepSeaLife";

const stories = {
  NotesBot: {
    Landmark: Theatre,
    headline: "I was my first user.",
    intro: "I wanted to follow the conversation on Discord without taking notes. So I built the first bot that could transcribe and summarize voice calls.",
    action: "How we grew NotesBot",
    steps: [
      {
        drawing: "search",
        title: "Users before launch",
        body: "People found NotesBot through Google and started using it before we officially launched.",
      },
      {
        drawing: "traffic",
        title: "From Google to AI",
        body: "Google sent us hundreds of organic clicks a day. Later, AI assistants started recommending NotesBot too.",
      },
      {
        drawing: "business",
        title: "Profitable from day one",
        body: "We tracked subscription revenue and transcription costs from the start. I cut the cost per call while keeping captions fast and reliable.",
      },
    ],
  },
  DeepVest: {
    Landmark: Temple,
    headline: "What happens after chat?",
    intro: "DeepVest’s AI agents could already analyze portfolios. I asked advisors what they did next, then built tools to handle that work.",
    action: "What advisors asked for",
    steps: [
      {
        drawing: "time",
        title: "Less time at the computer",
        body: "Even with the analysis done, advisors still had a report to write. They wanted the AI to do that work, too.",
      },
      {
        drawing: "report",
        title: "A report ready to send",
        body: "I proposed and led the development of a tool that turns in-depth analysis into clear, accurate reports for clients.",
      },
      {
        drawing: "plan",
        title: "From statements to a plan",
        body: "Our goal is for the AI to build a complete financial plan from a client’s account statements.",
      },
    ],
  },
};

const projects = Object.keys(stories);

export function approachCue({ active, viewed }) {
  const remaining = projects.filter(name => name !== active);
  if (viewed.includes(remaining[0])) remaining.reverse();
  const [primary, ...alternatives] = remaining.map(name => ({
    instruction: name === "NotesBot" ? "How did NotesBot grow?" : "What did advisors ask for?",
    target: `[data-story="${name}"]`,
  }));
  if (active) alternatives.push({ instruction: "Show both stories.", target: "[data-story=overview]" });
  return { ...primary, completed: viewed.length === projects.length, alternatives };
}

function LandmarkIntro({ project, onOpen }) {
  const { Landmark, headline, intro, action } = stories[project];
  return (
    <div className="landmark-intro" data-landmark={project}>
      <div className="landmark-print" aria-hidden="true"><Landmark /></div>
      <div className="landmark-copy">
        <span className="landmark-label">{project}</span>
        <h3 tabIndex={onOpen ? undefined : -1}>{headline}</h3>
        <p>{intro}</p>
        {onOpen && (
          <button type="button" className="story-link" data-story={project} onClick={() => onOpen(project)}>
            {action} <FiArrowRight aria-hidden="true" />
          </button>
        )}
      </div>
    </div>
  );
}

export default function Approach({ story, onChange, paused }) {
  const { active, viewed } = story;
  const other = projects.find(name => name !== active);
  const spread = useRef(null);
  const previous = useRef(null);

  function show(name) {
    onChange({ active: name, viewed: name && !viewed.includes(name) ? [...viewed, name] : viewed });
  }

  useEffect(() => {
    if (!active && !previous.current) return;
    const panel = spread.current;
    const target = panel.querySelector(active ? "h3" : `[data-story="${previous.current}"]`);
    target.focus({ preventScroll: true });
    // The second landmark moves to the top when the columns stack on phones.
    const lead = target.closest(".landmark-intro");
    const rect = (active ? panel : lead).getBoundingClientRect();
    const header = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop);
    if (rect.top < header || rect.bottom > window.innerHeight) {
      lead.scrollIntoView({ block: "start", behavior: "instant" });
    }
    previous.current = active;
  }, [active]);

  return (
    <section id="approach" className="paper-section" aria-labelledby="approach-heading"
      onKeyDown={event => { if (active && event.key === "Escape") show(null); }}>
      <span className="legacy-anchor" id="skills" />
      <div className="wrap approach">
        <h2 id="approach-heading">How I build</h2>
        <div className="landmarks" ref={spread} data-reading={active}>
          {(active ? [active] : projects).map(project => (
            <LandmarkIntro key={project} project={project} onOpen={active ? null : show} />
          ))}
          {active && (
            <>
              <ol className="story-steps" key={active + "-steps"} aria-label={stories[active].action}>
                {stories[active].steps.map(({ drawing, title, body }) => (
                  <li key={drawing}>
                    <StoryDrawing name={drawing} />
                    <div><h4>{title}</h4><p>{body}</p></div>
                  </li>
                ))}
              </ol>
              <div className="story-controls">
                <button type="button" className="story-link" data-story="overview" onClick={() => show(null)}>
                  <FiArrowLeft aria-hidden="true" /> Both stories
                </button>
                <button type="button" className="story-link" data-story={other} onClick={() => show(other)}>
                  {other} <FiArrowRight aria-hidden="true" />
                </button>
              </div>
            </>
          )}
        </div>
      </div>
      <DeepSeaLife zone="temple" paused={paused} />
      <Image className="temple-road" src="/assets/images/temple-road.webp" width={2172} height={724} unoptimized alt="" />
    </section>
  );
}
