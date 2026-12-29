import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { BREAK_AT } from "../lib/pottery.mjs";
import { createVaseCanvas } from "../lib/vaseCanvas";
import { Sun } from "./Ornaments";

export function VaseImage({ vase, className = "project-vase", imageRef }) {
  return (
    <Image ref={imageRef} src={vase.src} width={798} height={996} unoptimized alt=""
      className={className} draggable={false} />
  );
}

export default function ProjectVase({ entry: { name, vase }, paused }) {
  const image = useRef(null);
  const canvas = useRef(null);
  const engine = useRef(null);
  const [hits, setHits] = useState(0);
  const [sweeping, setSweeping] = useState(false);
  const broken = hits === BREAK_AT;

  useEffect(() => () => engine.current?.destroy(), []);
  useEffect(() => {
    if (paused) engine.current?.settle();
  }, [paused]);

  useEffect(() => {
    const current = engine.current;
    if (!current || current.vase === vase || sweeping) return;
    function clear() {
      current.destroy();
      engine.current = null;
      setHits(0);
      setSweeping(false);
    }
    // The new vase can appear behind the outgoing debris. Rapid selections
    // update the image without restarting the sweep.
    if (broken && !paused) {
      current.sweep(() => setSweeping(true), clear);
    } else clear();
  }, [vase, broken, paused, sweeping]);

  function strike(event) {
    if ((broken && !sweeping) || !image.current?.naturalWidth) return;
    if (sweeping) engine.current.settle();
    const rect = event.currentTarget.getBoundingClientRect();
    const x = event.detail ? (event.clientX - rect.left) / rect.width : .5;
    const y = event.detail ? (event.clientY - rect.top) / rect.height : .5;
    engine.current ??= { vase, ...createVaseCanvas(canvas.current, image.current) };
    const count = engine.current.strike(x, y, paused);
    setHits(count);
    const surface = event.currentTarget;
    surface.getAnimations().forEach(animation => animation.cancel());
    if (!paused && count < BREAK_AT) {
      const angle = (x < .5 ? 1 : -1) * (.4 + count * .05);
      surface.animate([
        { transform: "rotate(0)" },
        { transform: `rotate(${angle}deg)`, offset: .16 },
        { transform: `rotate(${-.3 * angle}deg)`, offset: .5 },
        { transform: "rotate(0)" },
      ], { duration: 180, easing: "ease-out" });
    }
  }

  return (
    <div className="project-plate" data-hits={hits} data-broken={broken} data-sweeping={sweeping}>
      <button type="button" className="vase-tap" onClick={strike}
        aria-label={`Tap the ${name} vase`} aria-disabled={broken && !sweeping} aria-describedby="project-vase-description">
        <span className="vase-art">
          <VaseImage key={vase.src} vase={vase} imageRef={image} />
        </span>
        <canvas ref={canvas} width="0" height="0" aria-hidden="true" />
      </button>
      <span id="project-vase-description" hidden>{vase.alt}</span>
      <span role="status" className={broken ? "vase-message" : "sr-only"}>
        {broken ? (
          <><Sun /><span className="sr-only">Vase shattered. </span>Choose another vase</>
        ) : hits ? `Cracked. ${hits} of ${BREAK_AT} taps.` : null}
      </span>
    </div>
  );
}
