import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { FiArrowUpRight, FiPause, FiPlay, FiX } from "react-icons/fi";
import { useShortlist } from "./Shortlist";
import UnitMark from "./UnitMark";
import { Sun } from "./Ornaments";
import Skydive, { NextScene, scenes } from "./Skydive";

const sections = scenes.slice(1);

export default function Navbar({ light, paused, toggleMotion, onContact, guide }) {
  const { saved } = useShortlist();
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [prompt, setPrompt] = useState(null);
  const step = guide[prompt];
  const reviewing = step?.entry && saved.includes(step.entry.name);
  const menu = useRef(null);
  const toggle = useRef(null);
  const close = () => setOpen(false);

  useEffect(() => {
    const title = document.getElementById("name");
    const panels = sections.map(({ id }) => document.getElementById(id));
    let observer;

    // Switch the suggestion as the new section reaches the reading area.
    function observeSections() {
      observer?.disconnect();
      const visible = new Set();
      // Begin fading in the masthead as the name leaves its resting position,
      // before a quick scroll can carry it under the links.
      const topInset = title.parentElement.offsetTop - 8;
      const bottomInset = Math.round(window.innerHeight * .55);
      observer = new IntersectionObserver(entries => {
        for (const { target, isIntersecting, boundingClientRect } of entries) {
          if (target === title) {
            setScrolled(boundingClientRect.top < topInset);
          } else if (isIntersecting) {
            visible.add(target.id);
          } else {
            visible.delete(target.id);
          }
        }
        const current = sections.findLast(({ id }) => visible.has(id));
        setPrompt(current?.id);
      }, { rootMargin: `-${topInset}px 0px -${bottomInset}px`, threshold: [0, 1] });
      observer.observe(title);
      panels.forEach(panel => observer.observe(panel));
    }

    observeSections();
    window.addEventListener("resize", observeSections);
    return () => {
      window.removeEventListener("resize", observeSections);
      observer.disconnect();
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    const dismiss = (event) => {
      if (!menu.current.contains(event.target)) close();
    };
    const escape = (event) => {
      if (event.key === "Escape") {
        close();
        toggle.current.focus();
      }
    };
    document.addEventListener("pointerdown", dismiss);
    document.addEventListener("focusin", dismiss);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", dismiss);
      document.removeEventListener("focusin", dismiss);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);

  return (
    <header className={`masthead${scrolled ? " is-solid" : ""}`} data-light={light}>
      <div className="nav-start">
        <a href="#top" className="emblem" aria-label="Tan Arin" onClick={close}><Sun /></a>
        {(!scrolled || !prompt) && <Link href="/play" className="nav-game" title="Command a Greek phalanx, a Roman legion, or Hannibal’s formation" prefetch={false} aria-label="Play Hold the Line"><UnitMark /> <span>Hold the Line</span></Link>}
        {scrolled && prompt && <NextScene cue={prompt} />}
      </div>
      {scrolled && prompt && (
        <Skydive key={prompt} cue={prompt} review={reviewing} alternatives={prompt === "contact" && saved.length
          ? [{ instruction: "Collect my saved highlights.", target: ".copy-highlights" }] : []}
          {...guide[prompt]} />
      )}
      <div className="nav-actions">
        <Link href="/resume" className="resume-link" prefetch={false}>
          Resume <FiArrowUpRight aria-hidden="true" />
        </Link>
        <div className="nav-menu" ref={menu}>
          <button
            type="button"
            className="menu-toggle"
            aria-controls="portfolio-navigation"
            aria-expanded={open}
            onClick={() => setOpen(!open)}
            ref={toggle}
          >
            {open ? <>Close <FiX /></> : <>Menu <span className="menu-lines" /></>}
          </button>
          <nav id="portfolio-navigation" hidden={!open} aria-label="Portfolio">
            {sections.map(({ id, name }) => (
              <a key={id} href={`#${id}`} onClick={close}>{name}</a>
            ))}
            <Link href="/play" prefetch={false} onClick={close}>Play Hold the Line <UnitMark /></Link>
            <button type="button" aria-haspopup="dialog" onClick={() => {
              close();
              toggle.current.focus();
              onContact();
            }}>Get in touch <FiArrowUpRight /></button>
            <button className="motion-toggle" type="button" onClick={toggleMotion}>
              {paused ? <><FiPlay /> Resume motion</> : <><FiPause /> Pause motion</>}
            </button>
          </nav>
        </div>
      </div>
    </header>
  );
}
