import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { createSea } from "../lib/sea";
import Fleet from "./Fleet";
import { aim, loadGalleys, measureBay } from "../lib/fleet-scene";
import Phalanx from "./Phalanx";

const nextLight = { day: "sunset", sunset: "night" };
const winds = {
  breeze: { strength: .35, next: "gusts", action: "Raise the wind" },
  gusts: { strength: 1, next: "calm", action: "Calm the sea" },
  calm: { strength: 0, next: "breeze", action: "Restore the breeze" },
};

export function Water({ location, scene, onSceneChange, onSail, travel, print, widePrint = false }) {
  const { wind, paused } = scene;
  const night = location === "beach" && scene.light === "night";
  const fleetAction = !scene.fleet ? "Launch the fleet" : scene.moonlit ? "Sail back" : "Sail into the moonlight";
  const preset = winds[wind];
  const action = night ? fleetAction : preset.action;
  const ref = useRef(null);
  const surface = useRef(null);
  const breeze = useRef(preset.strength);
  const clock = useRef(0);
  useEffect(() => { breeze.current = preset.strength; }, [preset]);
  useEffect(() => {
    // Fetch the models during nightfall, before the first tap on the water.
    if (night) loadGalleys().catch(() => {}); // The fleet also has an SVG renderer.
  }, [night]);

  function stir(event) {
    if (!night) onSceneChange({ wind: preset.next });
    else {
      const sea = measureBay(event.currentTarget);
      if (event.detail) {
        onSail(aim(sea, (event.clientX - sea.left) / sea.width,
          (event.clientY - sea.top) / sea.height), "sail");
      } else {
        const home = !scene.fleet || scene.moonlit;
        onSail(aim(sea, home ? .37 : sea.moon, home ? .48 : .52), "jump");
      }
    }
    if (paused || !surface.current) return;
    // The hit area excludes the rocks and is shorter than the water canvas.
    const bounds = ref.current.getBoundingClientRect();
    const x = event.detail ? (event.clientX - bounds.left) / bounds.width : .5;
    const y = event.detail ? (event.clientY - bounds.top) / bounds.height : .5;
    surface.current.splash(x, y, print?.current, bounds);
  }

  useEffect(() => {
    if (paused) return;
    const canvas = ref.current;
    const portrait = window.matchMedia("(max-aspect-ratio: 1/1)");
    let sea, frame, previous, visible = false;
    let strength = breeze.current;

    function resize() {
      if (!sea) return;
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      if (!w || !h) return;
      const scale = Math.min(window.devicePixelRatio || 1, 2, 2250 / w);
      canvas.width = Math.round(w * scale);
      canvas.height = Math.round(h * scale);
      sea.resize(location === "beach" && !widePrint && portrait.matches);
      sea.draw(clock.current, strength, travel?.current);
    }

    function tick(now) {
      frame = requestAnimationFrame(tick);
      const elapsed = now - previous;
      // Catch the upward spray between the slower ambient wave frames.
      if (elapsed < 1000 / (sea.spraying ? 60 : 30) - 1) return;
      previous = now;
      const dt = Math.min(elapsed, 75) * .001;
      strength += (breeze.current - strength) * dt * 3;
      clock.current += dt * (.49 + strength * 1.46);
      sea.draw(clock.current, strength, travel?.current, dt);
    }

    function sync() {
      cancelAnimationFrame(frame);
      if (!visible || document.hidden) return;
      if (!sea) {
        sea = createSea(canvas, location);
        if (!sea) {
          canvas.classList.add("water-fallback");
          return;
        }
        surface.current = sea;
        canvas.classList.remove("water-fallback");
        resize();
      }
      previous = performance.now();
      frame = requestAnimationFrame(tick);
    }

    function lost(event) {
      event.preventDefault();
      cancelAnimationFrame(frame);
      surface.current = null;
      sea = null;
    }

    // Ignore the outgoing shoreline once it's covered by the fixed masthead.
    const viewport = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      sync();
    }, { rootMargin: "-88px 0px -1px" });
    const size = new ResizeObserver(resize);
    size.observe(canvas);
    viewport.observe(canvas);
    document.addEventListener("visibilitychange", sync);
    canvas.addEventListener("webglcontextlost", lost);
    canvas.addEventListener("webglcontextrestored", sync);
    return () => {
      cancelAnimationFrame(frame);
      surface.current = null;
      sea?.destroy();
      viewport.disconnect();
      size.disconnect();
      document.removeEventListener("visibilitychange", sync);
      canvas.removeEventListener("webglcontextlost", lost);
      canvas.removeEventListener("webglcontextrestored", sync);
    };
  }, [paused, location, travel, widePrint]);

  return (
    <>
      <canvas className="water" ref={ref} aria-hidden="true" style={{ "--wave-duration": `${9 - preset.strength * 6}s` }} />
      {onSceneChange && (!paused || night) && (
        <button type="button" className="sea-target" aria-label={`Waves, ${action}`} data-action={action} onClick={stir} />
      )}
    </>
  );
}

function Gulls() {
  return (
    <div className="gulls" aria-hidden="true">
      {[0, 1, 2].map(index => (
        <svg key={index} viewBox="0 0 40 20" fill="currentColor">
          <path d="M20 14 Q11 4 0 9 Q10 8 20 17Z" />
          <path d="M20 14 Q29 4 40 9 Q30 8 20 17Z" />
        </svg>
      ))}
    </div>
  );
}

export default function Seascape({ scene, dusk = false, onSceneChange, signal = 0, opening, onArmyReady }) {
  const [route, setRoute] = useState(null);
  function sail(goal, motion) {
    if (!scene.fleet || goal.moonlit !== scene.moonlit) {
      onSceneChange({ fleet: true, moonlit: goal.moonlit });
    }
    setRoute({ ...goal, motion });
  }

  const light = nextLight[scene.light];
  const travel = useRef(0);
  const art = useRef(null);
  const moonlight = useRef(null);
  const prepareNight = !dusk && scene.light !== "day";
  // Tint the static engraving once at sunset. Refiltering the entire print
  // for each moving wave is especially costly on high-density displays.
  useEffect(() => {
    if (!prepareNight) return;
    const img = art.current;
    const canvas = moonlight.current;
    const ctx = canvas.getContext("2d");
    if (!ctx || !("filter" in ctx)) return;
    function tint() {
      if (!img.naturalWidth || canvas.dataset.src === img.currentSrc) return;
      canvas.width = img.naturalWidth;
      canvas.height = img.naturalHeight;
      ctx.filter = getComputedStyle(canvas).getPropertyValue("--moonlight");
      ctx.drawImage(img, 0, 0);
      canvas.dataset.src = img.currentSrc;
    }
    if (img.complete) tint();
    img.addEventListener("load", tint);
    return () => img.removeEventListener("load", tint);
  }, [prepareNight]);
  return (
    <div className={dusk ? "dusk" : "landscape"} data-light={dusk ? "day" : scene.light} data-wind={scene.wind}>
      {dusk ? (
        <svg className="evening-star" aria-hidden="true" viewBox="0 0 100 100" fill="currentColor">
          <path d="M50 0Q54 46 89 50Q54 54 50 100Q46 54 11 50Q46 46 50 0Z" />
          <path d="M25 25L50 46L75 25L54 50L75 75L50 54L25 75L46 50Z" opacity=".75" />
        </svg>
      ) : (
        <div className="sun-path">
          <button
            type="button"
            className="solar"
            aria-label={light ? `Sun, switch to ${light}` : "Moon, restore daylight"}
            onClick={() => onSceneChange(light ? { light } : { light: "day", wind: "breeze", braced: false, fleet: false, moonlit: false })}
          >
            {opening !== null && <span className="sun-disc" aria-hidden="true" />}
          </button>
        </div>
      )}
      <div className="print">
        {dusk ? (
          <Image src="/assets/images/dusk.webp" width={2172} height={724} unoptimized alt="" />
        ) : (
          <picture>
            <source media="(max-aspect-ratio: 1/1)" srcSet="/assets/images/aegean-mobile.webp" />
            {/* Let picture choose the artwork before fetching. Next 14 priority preloads the desktop asset on phones too. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img ref={art} src="/assets/images/aegean.webp" fetchpriority="high" width="2172" height="724" alt="" />
          </picture>
        )}
        {!dusk && <canvas className="moon-print" ref={moonlight} aria-hidden="true" />}
        {!dusk && <div className="islands" aria-hidden="true" />}
        <Water location={dusk ? "harbor" : "beach"} scene={scene} onSceneChange={onSceneChange} onSail={sail} travel={travel} print={art} />
      </div>
      {!dusk && (
        <>
          {scene.fleet && route && <Fleet route={route} paused={scene.paused} onSail={sail} />}
          <Phalanx paused={scene.paused} night={scene.light === "night"} travel={travel} shore={scene.shore} braced={scene.braced}
            opening={opening} onReady={onArmyReady} />
          <button type="button" className="rider" aria-label={scene.braced ? "Rider, raise spears" : "Rider, lower spears"} aria-pressed={scene.braced}
            title={scene.braced ? "Alexander the Great · Raise spears" : "Alexander the Great · Lower spears"}
            onClick={() => onSceneChange({ braced: !scene.braced })} />
        </>
      )}
      {dusk && signal > 0 && (
        <svg key={signal} aria-hidden="true" className="lantern" viewBox="0 0 1440 480" fill="none" stroke="#ffcf7b">
          <path d="M620 313q82 70 169 41t140 13q48 31 110 0" pathLength="1" strokeWidth="2" />
          <g className="harbor-signal">
            {Array.from({ length: 12 }, (_, index) => (
              <circle key={index} cx={1050 + index * 25.3} cy={367} r="8" fill="#ffe1a3"
                style={{ "--delay": `${.76 + index * .052}s` }} />
            ))}
          </g>
          <g className="sail-star" fill="#ffe7ab">
            <circle cx="1156" cy="275" r="7" />
            {Array.from({ length: 8 }, (_, i) => (
              <polygon key={i} transform={`rotate(${i * 45 + 12} 1156 275)`}
                points="1153,266 1156,238 1159,266" />
            ))}
          </g>
        </svg>
      )}
      <Gulls />
    </div>
  );
}
