import Image from "next/image";
import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import { FiArrowLeft, FiArrowRight, FiArrowUpRight, FiArrowDownRight, FiShield, FiColumns } from "react-icons/fi";
import ProjectVase, { VaseImage } from "./ProjectVase";
import { SaveWork } from "./Shortlist";
import { More, Sun } from "./Ornaments";
import DeepSeaLife from "./DeepSeaLife";

const HalftoneNebula = dynamic(() => import("./ui/halftone-nebula"), { ssr: false });
const projectSky = { stars: 1.6, sparkles: 12, starDrift: .16, bandOffset: -.3, bandWidth: .22 };

function ProjectSky({ paused }) {
  const sky = useRef(null);
  const [ready, setReady] = useState(false);

  // Defer the second WebGL scene until the wreck is close. Once
  // mounted, the nebula handles visibility and suspension itself.
  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      setReady(true);
    }, { rootMargin: "900px 0px" });
    observer.observe(sky.current);
    return () => observer.disconnect();
  }, []);

  return (
    <div className="project-sky" ref={sky} aria-hidden="true">
      {ready && <HalftoneNebula preset="aegean" params={projectSky} height="100%" maxDpr={1.25}
        paused={paused} interactive={false} />}
    </div>
  );
}

const monthYear = new Intl.DateTimeFormat("en-US", {
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

function Dates({ entry }) {
  return (
    <span className="entry-dates">
      {monthYear.format(entry.startDate)} – {entry.endDate ? monthYear.format(entry.endDate) : "Present"}
      {entry.beforeAI && <span className="before-ai">Before AI</span>}
    </span>
  );
}

function EntryLink({ href, children }) {
  return (
    <a href={href} target="_blank" rel="noreferrer" className="text-link">
      {children} <FiArrowUpRight aria-hidden="true" />
    </a>
  );
}

const marks = { up: FiArrowUpRight, down: FiArrowDownRight, shield: FiShield, FiColumns };

function Results({ results }) {
  return (
    <dl className="results">
      {results.map(([value, label, direction]) => {
        const Mark = marks[direction];
        return (
          <div key={label}>
            <dt>{label}</dt>
            <dd>
              {Mark && <Mark aria-hidden="true" />}
              {direction === "down" && <span className="sr-only">Reduced by </span>}
              {direction === "up" && <span className="sr-only">{value === "2×" ? "Increased to " : "Increased by "}</span>}
              {value}
            </dd>
          </div>
        );
      })}
    </dl>
  );
}

function Entry({ entry }) {
  const { name, role, description, impact, github, link, results, vase } = entry;
  return (
    <>
      <div className="entry-body">
        <div className="entry-title">
          <h3>{vase ? name : role}</h3>
          <SaveWork entry={entry} />
        </div>
        <div className="entry-credit">
          <span>{vase ? role : name}</span>
          <Dates entry={entry} />
        </div>
        <p>{description}</p>
        {vase && <Results results={results} />}
        <More label="More about the work">
          <ul className="outcomes">
            {impact.map((outcome) => <li key={outcome}>{outcome}</li>)}
          </ul>
        </More>
        <div className="entry-links">
          {link !== github && <EntryLink href={link}>{vase ? "View live" : name}</EntryLink>}
          {github && <EntryLink href={github}>View code</EntryLink>}
        </div>
      </div>
      {!vase && <Results results={results} />}
    </>
  );
}

function Comparison({ entries, active, onSelect, view, setView }) {
  return (
    <div className="comparison" role="group" aria-label="Compare projects">
      <div className="comparison-views" role="group" aria-label="Compare by">
        {["Problems", "Roles", "Results"].map(label => (
          <button type="button" key={label} onClick={() => setView(label)} aria-pressed={view === label}>
            {label}
          </button>
        ))}
      </div>
      <div className="comparison-row" data-view={view}>
        {entries.map(({ name, vase, results, role, purpose }, index) => (
          <button type="button" key={name} onClick={() => onSelect(index)} style={{ "--order": index }}>
            <strong>{name}</strong>
            <span className="project-plate"><VaseImage vase={vase} /></span>
            <span key={view} className="comparison-detail">
              {view === "Results" ? (
                <><span className="comparison-stat">{results[0][0]}</span>{results[0][1]}</>
              ) : view === "Roles" ? role : purpose}
            </span>
          </button>
        ))}
      </div>
      <button type="button" className="text-link" onClick={() => onSelect(active)}>
        <FiArrowLeft aria-hidden="true" /> Back to projects
      </button>
    </div>
  );
}

export default function PortfolioList({ id, title, description, entries, active, setActive, comparison, onCompare, goal = null, setGoal, paused }) {
  const tabs = useRef(null);
  const scrub = useRef(null);
  const projects = id === "personal-projects";
  const comparing = Boolean(comparison);
  const [vertical, setVertical] = useState(projects);
  const section = useRef(null);
  const focusComparison = useRef(false);
  const lastStep = useRef(0);
  const lastIndex = entries.length - 1;
  const touring = goal !== null;

  useEffect(() => {
    if (!projects) return;
    const wide = window.matchMedia("(min-width: 1001px)");
    const sync = () => setVertical(wide.matches);
    sync();
    wide.addEventListener("change", sync);
    return () => wide.removeEventListener("change", sync);
  }, [projects]);

  // A voice agent may send every arrow in one burst. Keep the short stops
  // visible while still advancing immediately for individual key presses.
  useEffect(() => {
    if (goal === null || comparing) return;
    const advance = goal > active;
    if (!advance && active !== lastIndex) return;
    const delay = advance ? Math.max(0, lastStep.current + 260 - performance.now()) : 430;
    const timer = setTimeout(() => {
      if (advance) {
        lastStep.current = performance.now();
        setActive(active + 1);
        if (tabs.current.contains(document.activeElement)) {
          tabs.current.children[active + 1].focus({ preventScroll: true });
        }
      } else {
        // Hidden tabs lose focus immediately in Safari and Firefox.
        focusComparison.current = section.current.contains(document.activeElement);
        onCompare("Problems");
      }
    }, delay);
    return () => clearTimeout(timer);
  }, [active, goal, comparing, lastIndex, onCompare, setActive]);

  useEffect(() => {
    if (comparing && focusComparison.current) {
      section.current.querySelector(".comparison-row button").focus({ preventScroll: true });
    }
  }, [comparing]);

  function select(index, start = false) {
    setActive(index);
    if (projects) setGoal(start ? 0 : null);
    if (comparing) {
      onCompare(null);
      requestAnimationFrame(() => tabs.current?.children[index].focus({ preventScroll: true }));
    } else {
      tabs.current.children[index].focus({ preventScroll: true });
    }
  }

  function advanceTour() {
    setGoal(current => Math.min(lastIndex, current + 1));
  }

  function startScrub(event) {
    if (!event.isPrimary || event.button !== 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    const { left, width } = tabs.current.getBoundingClientRect();
    scrub.current = { start: event.clientX, left, width };
  }

  function scrubTimeline(event) {
    const drag = scrub.current;
    if (!drag || !event.currentTarget.hasPointerCapture(event.pointerId)) return;
    if (!drag.moved && Math.abs(drag.start - event.clientX) < 9) return;
    drag.moved = true;
    const index = Math.floor((event.clientX - drag.left) / drag.width * entries.length);
    const current = Math.max(0, Math.min(index, lastIndex));
    if (current !== active) setActive(current);
  }

  function move(event) {
    const count = entries.length;
    const next = (active + 1) % count;
    const prev = (active + count - 1) % count;
    const keys = { ArrowLeft: prev, ArrowRight: next, Home: 0, End: count - 1 };
    if (vertical) {
      keys.ArrowDown = next;
      keys.ArrowUp = prev;
    }
    const index = keys[event.key];
    if (typeof index !== "number") return;
    event.preventDefault();
    if (touring && event.key === "ArrowRight") {
      advanceTour();
    } else {
      select(index);
    }
  }

  const tabList = (
    <div
      ref={tabs}
      style={projects ? undefined : { "--position": active }}
      className="folio-tabs"
      role="tablist"
      aria-labelledby={`${id}-heading`}
      aria-orientation={vertical ? "vertical" : "horizontal"}
      onKeyDown={move}
    >
      {entries.map((entry, index) => (
        <button
          type="button"
          role="tab"
          id={`${id}-tab-${index}`}
          aria-selected={active === index}
          aria-controls={`${id}-panel-${index}`}
          aria-label={entry.name}
          tabIndex={active === index ? 0 : -1}
          data-seen={touring && index <= active}
          onPointerDown={projects ? undefined : startScrub}
          onPointerMove={projects ? undefined : scrubTimeline}
          onPointerCancel={() => { scrub.current = null; }}
          onDragStart={event => event.preventDefault()}
          onClick={event => {
            const target = event.detail && scrub.current?.moved ? active : index;
            scrub.current = null;
            select(target, target === 0);
          }}
          key={entry.name}
        >
          {projects
            ? <VaseImage vase={entry.vase} className="vase-thumbnail" />
            : <Image src={entry.image} alt="" width={48} height={48} className="entry-logo" />}
          <span className="tab-label">{entry.name}</span>
          {projects ? <FiArrowRight aria-hidden="true" /> : <><Dates entry={entry} /><Sun /></>}
        </button>
      ))}
    </div>
  );

  return (
    <section id={id} ref={section} className={`paper-section ${projects ? "gallery" : "career"}`}
      aria-labelledby={`${id}-heading`}
      onKeyDown={event => {
        if (event.key === "Escape" && (touring || comparing)) select(active);
      }}
    >
      {projects ? <ProjectSky paused={paused} /> : <DeepSeaLife zone="experience" paused={paused} />}
      <div className="wrap portfolio-list">
        <div className="section-intro">
          <h2 id={`${id}-heading`}>
            {projects && <Sun />}
            {title}
            {projects && <Sun />}
          </h2>
          <p>{description}</p>
        </div>
        {projects ? (
          <div className="project-index" hidden={comparing}>
            {tabList}
            {!touring ? (
              <button type="button" className="project-steps text-link" onClick={() => {
                focusComparison.current = true;
                onCompare("Problems");
              }}>
                <FiColumns aria-hidden="true" /> Compare all
              </button>
            ) : (
              <button type="button" className="project-steps" aria-label="Next project"
                onClick={event => {
                  event.currentTarget.focus({ preventScroll: true });
                  advanceTour();
                }} onKeyDown={move}>
                {entries.slice(1).map(({ name }, index) => (
                  <kbd key={name} aria-hidden="true" data-hit={index < active}><FiArrowRight /></kbd>
                ))}
              </button>
            )}
          </div>
        ) : (
          <>
            {tabList}
            <DeepSeaLife zone="timeline" paused={paused} />
          </>
        )}
        {projects && !comparing && <ProjectVase entry={entries[active]} paused={paused} />}
        {entries.map((entry, index) => (
          <div
            className="entry"
            role="tabpanel"
            id={`${id}-panel-${index}`}
            aria-labelledby={`${id}-tab-${index}`}
            tabIndex={0}
            key={entry.name}
            hidden={comparing || active !== index}
          >
            <Entry entry={entry} />
          </div>
        ))}
        {comparing && <Comparison active={active} entries={entries} onSelect={select} view={comparison} setView={onCompare} />}
      </div>
      {projects ? (
        <div className="morning" aria-hidden="true">
          <Image className="dawn" src="/assets/images/aegean-dawn.webp" width={2172} height={724} unoptimized alt="" />
          <Image className="messenger" src="/assets/images/olive-messenger.webp" width={768} height={384} unoptimized alt="" />
        </div>
      ) : (
        <div className="abyss" aria-hidden="true">
          <Image src="/assets/images/aegean-abyss.webp" width={2172} height={724} unoptimized alt="" />
          <DeepSeaLife zone="wreck" paused={paused} />
        </div>
      )}
    </section>
  );
}
