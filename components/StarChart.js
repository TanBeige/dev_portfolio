import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState } from "react";

const HalftoneNebula = dynamic(() => import("@/components/ui/halftone-nebula"), { ssr: false });

// Each line is a chain of stars in a 100 × 80 piece of sky.
const shapes = {
  Shields: [
    [[50,5],[70,12],[82,29],[82,49],[70,65],[50,73],[30,65],[18,49],[18,29],[30,12],[50,5]],
    [[50,15],[56,33],[74,39],[56,45],[50,63],[44,45],[26,39],[44,33],[50,15]],
    [[30,12],[44,33],[56,45],[70,65]], [[70,12],[56,33],[44,45],[30,65]],
  ],
  Fleet: [
    [[10,48],[28,54],[89,54],[73,69],[27,69],[10,48]],
    [[47,54],[47,6],[77,42],[47,42]], [[39,17],[17,42],[39,42],[39,17]],
    [[34,60],[25,74]], [[48,60],[39,74]], [[62,60],[53,74]],
  ],
  DeepVest: [
    [[24,69],[76,69],[62,62],[57,34],[65,28],[50,18],[35,28],[43,34],[38,62],[24,69]],
    [[35,28],[65,28]], [[43,34],[57,34]], [[38,62],[62,62]],
    [[15,15],[50,9],[86,15]], [[50,9],[50,18]],
  ],
};

// Index shared vertices once so the fine lines always follow their stars.
const drawings = Object.entries(shapes).map(([name, lines]) => {
  const stars = [];
  const indices = new Map();
  const chains = lines.map(line => line.map(point => {
    const key = point.join();
    if (!indices.has(key)) {
      indices.set(key, stars.length);
      stars.push(point);
    }
    return indices.get(key);
  }));
  return { name, stars, chains };
});

function trace(chains, points) {
  return chains.map(chain => "M" + chain.map(i => points[i]).join(" ")).join("");
}

function Constellation({ drawing: { name, stars, chains } }) {
  return (
    <svg viewBox="0 0 100 80" aria-hidden="true">
      <defs>
        <radialGradient id={`halo-${name}`}>
          <stop stopColor="#e0f4ff" />
          <stop offset=".26" stopColor="#90d2ff" stopOpacity=".44" />
          <stop offset="1" stopColor="#6aafff" stopOpacity="0" />
        </radialGradient>
      </defs>
      <path className="star-trace" d={trace(chains, stars)} />
      {stars.map((point, i) => (
        <g key={point.join()} transform={`translate(${point})`}>
          {i % 6 === 0 && <>
            <circle r="6" fill={`url(#halo-${name})`} />
            <path className="star-rays" style={{ animationDelay: `${-i * .35}s` }}
              d="M0-7 .32-.32 7 0 .32 .32 0 7 -.32 .32 -7 0 -.32-.32Z" />
          </>}
          <circle r={i % 6 === 0 ? 1 : .43 + i % 4 * .15} />
        </g>
      ))}
    </svg>
  );
}

export default function StarChart({ active, paused }) {
  const chart = useRef(null);
  const moveStars = useCallback((x, y, strength, _dt, { lensRadius, lensPush }) => {
    if (!chart.current) return;
    const sky = chart.current.getBoundingClientRect();
    const pointer = new DOMPoint(sky.left + x, sky.top + y);
    // Project the sky's lens into each rotated drawing before writing any positions.
    const groups = Array.from(chart.current.children, node => {
      const svg = node.firstElementChild;
      const matrix = svg.getScreenCTM();
      return { svg, cursor: pointer.matrixTransform(matrix.inverse()), scale: Math.hypot(matrix.a, matrix.b) };
    });
    groups.forEach(({ svg, cursor, scale }, index) => {
      const { stars, chains } = drawings[index];
      const near = strength * Math.exp(-((cursor.x - 50) ** 2 + (cursor.y - 40) ** 2) / 56 ** 2);
      const radius = lensRadius / scale;
      const nodes = svg.querySelectorAll("g");
      const points = stars.map(([sx, sy], i) => {
        const dx = sx - cursor.x, dy = sy - cursor.y;
        const glow = strength * Math.exp(-(dx * dx + dy * dy) / (radius * radius));
        // Use the two quieter depths of the surrounding star field.
        const push = glow * lensPush * (i % 2 ? .3 : .7);
        const point = [(sx + dx * push).toFixed(2), (sy + dy * push).toFixed(2)];
        nodes[i].setAttribute("transform", `translate(${point})`);
        nodes[i].style.setProperty("--glow", glow.toFixed(3));
        return point;
      });
      const tracePath = svg.querySelector(".star-trace");
      tracePath.setAttribute("d", trace(chains, points));
      tracePath.style.setProperty("--near", near.toFixed(3));
    });
  }, []);
  // Keep the last frame in place as the sky fades back to day.
  const [nightVisible, setNightVisible] = useState(active);
  useEffect(() => {
    if (paused) setNightVisible(active);
  }, [active, paused]);
  return (
    <div className="nightfall" aria-hidden="true" data-active={active} data-fading={active !== nightVisible}
      onTransitionEnd={event => {
        if (event.target === event.currentTarget) setNightVisible(active);
      }}>
      {(active || nightVisible) && (
        <HalftoneNebula className="night-sky" preset="aegean" height="var(--sky-height)" maxDpr={1.5}
          paused={paused || !active} onPointerFrame={moveStars}>
          <div ref={chart} className="relative h-full w-full">
            {drawings.map(drawing => (
              <div key={drawing.name} className="constellation"><Constellation drawing={drawing} /></div>
            ))}
          </div>
        </HalftoneNebula>
      )}
    </div>
  );
}
