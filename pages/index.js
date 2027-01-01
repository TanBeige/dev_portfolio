import { useEffect, useRef, useState } from "react";
import Head from "next/head";
import { workExperience } from "../lib/catalog";
import { OPENING_MS } from "../lib/march";
import { ShortlistProvider } from "../components/Shortlist";
import Hero, { Profile } from "../components/Hero";
import Navbar from "../components/Navbar";
import DeepVest, { deepVestCue } from "../components/DeepVest";
import NotesBot, { notesCue } from "../components/NotesBot";
import Approach, { approachCue } from "../components/Approach";
import WorkExperience from "../components/WorkExperience";
import PersonalProjects, { projectCue } from "../components/PersonalProjects";
import Contact from "../components/Contact";
import ContactForm, { inbox } from "../components/ContactForm";

const defaultScene = { light: "day", wind: "breeze", paused: false, braced: false, fleet: false };
const title = "Tan Arin — Product engineer & founder";
const description = "I build products from scratch, from advisor reports and native iOS at DeepVest to NotesBot, a profitable Discord voice notes business I co-founded.";

const jsonLd = {
  "@context": "https://schema.org",
  "@type": "Person",
  name: "Tan Arin",
  jobTitle: "Head of Frontend",
  description,
  url: "https://tanarin.dev",
  sameAs: [
    "https://www.linkedin.com/in/tanarin12",
    "https://github.com/tanBeige",
  ],
  email: `mailto:${inbox}`,
  worksFor: {
    "@type": "Organization",
    name: "DeepVest",
    url: "https://deepvest.ai",
  },
  alumniOf: { "@type": "CollegeOrUniversity", name: "Florida State University" },
  knowsAbout: ["Product design", "Full-stack engineering", "AI reliability", "Data visualization"],
};

export default function App() {
  const [deepVestPrompts, setDeepVestPrompts] = useState([0]);
  const [notesView, setNotesView] = useState("ready");
  const [story, setStory] = useState({ active: null, viewed: [] });
  const [background, setBackground] = useState(false);
  const [work, setWork] = useState(0);
  const [project, setProject] = useState(0);
  const [goal, setGoal] = useState(null);
  const [comparison, setComparison] = useState(null);
  const [downloaded, setDownloaded] = useState(false);
  const drafts = useRef({});
  const [contact, setContact] = useState(null);
  const [settings, setSettings] = useState(defaultScene);
  const [reducedMotion, setReducedMotion] = useState(false);
  const shore = useRef(null);

  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReducedMotion(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);

  const scene = { ...settings, paused: settings.paused || reducedMotion };
  const updateScene = patch => setSettings(current => ({ ...current, ...patch }));

  function openContact(type) {
    setContact({ type, draft: drafts.current[type] });
  }

  return (
    <ShortlistProvider>
      <Head>
        <title>{title}</title>
        <meta name="theme-color" content={scene.light === "night" ? "#061022" : "#faf7ef"} />
        <link rel="icon" href="/helmet.svg" type="image/svg+xml" />
        <link rel="preload" as="image" href="/assets/images/phalangite.webp" />
        <link rel="preload" as="image" href="/assets/images/cavalry.webp" />
        <meta name="description" content={description} />
        <meta property="og:title" content={title} />
        <meta property="og:description" content={description} />
        <meta property="og:type" content="website" />
        <meta property="og:image" content="/assets/images/tanpic.JPG" />
        <meta name="twitter:card" content="summary_large_image" />
        <meta name="twitter:title" content={title} />
        <meta name="twitter:description" content={description} />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      </Head>

      <a className="skip-link" href="#top">Skip to content</a>
      <Navbar
        light={scene.light}
        guide={{
          deepvest: deepVestCue(deepVestPrompts),
          notesbot: notesCue(notesView),
          approach: approachCue(story),
          "work-experience": {
            entry: workExperience[work],
            instruction: "Trace Tan’s career back to the start.",
            target: ".career .folio-tabs",
            completed: work === workExperience.length - 1,
            highlight: ".career .entry-logo",
            alternatives: [
              { instruction: `Shortlist ${workExperience[work].name}.`, target: ".career .entry:not([hidden]) .save-work" },
              { instruction: "Find what changed for users.", target: `#work-experience-panel-${work} summary` },
            ],
          },
          "personal-projects": projectCue(project, goal, comparison),
          overview: {
            completed: background,
            target: ".bio summary",
            instruction: "Find Tan’s education and goals.",
            alternatives: [
              { instruction: "Draft an intro call request.", target: ".profile-links button" },
            ],
          },
          contact: {
            instruction: downloaded ? "Draft a call request." : "Download the resume and draft an intro.",
            highlight: downloaded ? ".contact-actions button" : ".contact-actions > :is(a,button)",
          },
        }}
        onContact={() => openContact("note")}
        paused={scene.paused}
        toggleMotion={() => updateScene({ paused: !settings.paused })}
      />

      <main data-paused={scene.paused} style={{ "--opening-duration": `${OPENING_MS}ms` }}>
        <Hero scene={scene} shoreRef={shore} onSceneChange={updateScene} />
        <DeepVest scene={scene} shoreRef={shore} history={deepVestPrompts} onSend={index => setDeepVestPrompts(previous => [...previous.filter(id => id !== index), index])} />
        <NotesBot view={notesView} onView={setNotesView} scene={scene} />
        <Approach story={story} onChange={setStory} paused={scene.paused} />
        <WorkExperience active={work} setActive={setWork} paused={scene.paused} />
        <PersonalProjects active={project} setActive={setProject} goal={goal} setGoal={setGoal} comparison={comparison} onCompare={setComparison} paused={scene.paused} />
        <Profile onBackground={setBackground} scene={scene} onDownload={() => setDownloaded(true)} onContact={() => openContact("intro")} />
      </main>
      <Contact scene={scene} onDownload={() => setDownloaded(true)} onContact={() => openContact("note")} />
      {contact && <ContactForm draft={contact.draft} onDraft={text => { drafts.current[contact.type] = text; }} intro={contact.type === "intro"} onClose={() => setContact(null)} />}
    </ShortlistProvider>
  );
}
