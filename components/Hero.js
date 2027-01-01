import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { FiArrowUpRight, FiDownload } from "react-icons/fi";
import { FaGithub, FaLinkedin } from "react-icons/fa";
import { resumePdf } from "../lib/resume";
import Seascape, { Water } from "./Seascape";
import StarChart from "./StarChart";
import Skydive from "./Skydive";
import { More } from "./Ornaments";

function coastCue({ light, paused, wind, braced, fleet, moonlit }) {
  const work = { instruction: "Find DeepVest’s client report.", highlight: ".hero-content [href='#deepvest']" };
  const notes = { instruction: "Summarize a call with NotesBot.", highlight: ".hero-content [href='#notesbot']" };
  if (light === "night") {
    const alternatives = [work, { instruction: "Bring back daylight.", highlight: ".landscape .solar" }];
    if (fleet && !moonlit) alternatives.unshift({ instruction: "Sail into the moonlight.", highlight: ".fleet, .landscape .solar" });
    return {
      completed: braced && fleet,
      instruction: braced ? "Launch the fleet under the moon." : fleet ? "Have the rider rally the troops." : "Mobilize the shields and fleet.",
      highlight: braced ? ".landscape .sea-target" : fleet ? ".rider" : ".rider, .landscape .sea-target",
      alternatives,
    };
  }
  const waves = !paused && wind === "breeze";
  const rider = { instruction: "Have the rider rally the troops.", highlight: ".rider" };
  if (braced) return {
    instruction: "Rally the fleet by nightfall.",
    highlight: ".landscape .solar",
    alternatives: [work, rider, notes],
  };
  return {
    instruction: "Build me a Greek phalanx.",
    href: "/play?formation=phalanx",
    alternatives: [
      rider,
      { instruction: "Build me a Roman legion.", href: "/play?formation=legion" },
      { instruction: "Use Hannibal’s formation.", href: "/play?formation=hannibal" },
      {
        instruction: waves ? "Raise the wind and sail at night." : "Launch the fleet at night.",
        highlight: waves ? ".landscape .solar, .sea-target" : ".landscape .solar",
      },
      work,
      notes,
    ],
  };
}

export default function Hero({ scene, shoreRef, onSceneChange }) {
  const hero = useRef(null);
  const [armyReady, setArmyReady] = useState(null);
  const [opening, setOpening] = useState("waiting");

  // The original print already contains a sun and an army. Keep it behind
  // the dawn sky until the moving foreground has painted its first frame.
  useEffect(() => {
    if (opening === null) return;
    if (scene.paused || armyReady === false ||
        !window.matchMedia("(prefers-reduced-motion: no-preference) and (scripting: enabled)").matches ||
        (window.location.hash && window.location.hash !== "#top") || window.scrollY > 0) {
      // Browser motion preferences and restored scroll position are only available after hydration.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setOpening(null);
      return;
    }
    if (opening !== "waiting") return;
    let cancelled = false;
    let frame;
    const skip = () => { if (!cancelled) setOpening(null); };
    const timeout = setTimeout(skip, 1500);
    if (armyReady) {
      const print = hero.current.querySelector("picture img");
      Promise.all([print.decode(), document.fonts.ready]).then(() => {
        if (cancelled) return;
        frame = requestAnimationFrame(now => setOpening(window.scrollY ? null : now));
      }, skip);
    }
    return () => {
      cancelled = true;
      clearTimeout(timeout);
      cancelAnimationFrame(frame);
    };
  }, [armyReady, opening, scene.paused]);

  return (
    <section id="top" className="hero" aria-labelledby="name" ref={hero}
      data-opening={typeof opening === "number" ? "playing" : opening}
      onAnimationEnd={event => {
        if (event.animationName === "daybreak") setOpening(null);
      }}>
      <StarChart active={scene.light === "night"} paused={scene.paused} />
      <div className="hero-content">
        <h1 id="name">Tan Arin</h1>
        <p>Product engineer &amp; founder</p>
        <p className="hero-work">
          I built <a href="#deepvest">DeepVest</a>’s web interface and iOS app from scratch.
          {" "}I also co-founded <a href="#notesbot">NotesBot</a>.
        </p>
        <Skydive cue="top" {...coastCue(scene)} />
      </div>
      <Seascape scene={scene} shoreRef={shoreRef} onSceneChange={onSceneChange} opening={opening} onArmyReady={setArmyReady} />
    </section>
  );
}

export function Profile({ scene, onContact, onDownload, onBackground }) {
  return (
    <section id="overview" aria-label="About Tan" className="paper-section">
      <div className="grove" aria-hidden="true">
        <picture>
          <source media="(max-width: 760px)" srcSet="/assets/images/olive-inlet.webp" />
          <Image src="/assets/images/olive-bay.webp" width={2172} height={724} unoptimized alt="" />
        </picture>
        <Water scene={scene} location="grove" />
      </div>
      <div className="wrap profile">
        <div className="portrait">
          <Image src="/assets/images/tanpic.JPG" alt="Tan Arin" width={2185} height={2435}
            sizes="(max-width: 760px) 56vw, 420px" />
        </div>
        <div className="bio">
          <h2 className="lead">I like starting from zero. I care even more about what people keep using.</h2>
          <p>I design interfaces, build the systems behind them, and run a business. Before I sketch a screen, I want to know how someone handles the job today and where they get stuck.</p>
          <p>I build reusable harnesses for AI coding agents so I can try different designs quickly and check the results. As models improve, I want to be able to swap them out without making people relearn the product.</p>
          <More label="Background" onToggle={event => onBackground(event.currentTarget.open)}>
            <p>I studied computer science at Florida State University and earned my B.S. in August 2020. I’m interested in Staff+ and founding engineering roles on product teams.</p>
          </More>
          <div className="profile-links">
            <button type="button" className="action" aria-haspopup="dialog" onClick={onContact}>
              Request an intro call <FiArrowUpRight />
            </button>
            <a className="text-link" href={resumePdf} download onClick={onDownload}>
              Download resume <FiDownload />
            </a>
            <div className="socials">
              <a href="https://github.com/tanBeige" target="_blank" rel="noreferrer" aria-label="Open GitHub"><FaGithub /></a>
              <a href="https://www.linkedin.com/in/tanarin12" target="_blank" rel="noreferrer" aria-label="Open LinkedIn"><FaLinkedin /></a>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
