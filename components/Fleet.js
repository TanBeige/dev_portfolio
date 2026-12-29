import { memo, useLayoutEffect, useRef } from "react";
import { aim, measureBay, mountFleet } from "../lib/fleet-scene";

// The lighthouse and the night crossing share the same engraved boats.
export const Trireme = memo(function Trireme({ index, insignia }) {
  return (
    <svg viewBox="0 0 160 100" aria-hidden="true" className="galley" style={{ "--ship": index }}>
      {insignia && (
        <path className="sail-reflection" stroke="#fff1d9" strokeWidth="1.6" strokeLinecap="round" opacity=".52"
          d="M46 101h71m-52 4h41m-58 0h8m16 4h14m8 0h22m-62 5h50m-33 4h15m-34 4h42" />
      )}
      <g className="wake" fill="none" stroke="#fff0cd" strokeLinecap="round">
        <path d={insignia ? "M-50 91Q32 90 45 89L156 89M-17 94L20 94" : "M1 91Q32 90 45 89L156 89M7 94L20 94"} />
        <path d="M30 94L73 93M90 93L137 93M32 97H50M53 98H109M123 96H147" />
        <path d="M4 89L29 88Q32 85 38 87L112 88L151 85L138 90H28Z" fill="#fff0cd" />
      </g>
      <g className="hull" stroke="#fbe6bd" strokeLinejoin="round" strokeWidth="1.35">
        <path fill="none" d="M76 78V5M36 67L47 18L132 72M19 69L76 7L132 69M41 18H111" />
        <path fill="#ffb265" stroke="none" d="M76 4 Q62 2 51 11Q62 6 76 11Z" />
        <path fill="#fff1d7" d="M46 18Q58 43 42 63Q82 52 110 62Q123 47 106 18Z" />
        <path fill="none" stroke="#53678b" strokeWidth="1" d="M52 19Q64 43 50 61M60 19Q72 43 58 59M68 19Q81 43 68 58M77 19Q90 42 78 58M86 19Q99 42 89 58M95 19Q108 42 99 59M104 19Q117 42 108 61" />
        {insignia && (
          <g transform="translate(79 39)" stroke="none" fill="#173f80">
            {Array.from({ length: 8 }, (_, i) => <path key={i} transform={`rotate(${i * 45})`} d="M0 -16L2 -4L0 -3L-2 -4Z" />)}
            <circle r="2.8" />
          </g>
        )}
        <path fill="#08245a" d="M19 47Q8 43 13 59Q19 86 39 88L130 87L153 79L138 78Q144 69 144 60Q125 76 49 71Q15 68 18 55Q25 58 24 52Z" />
        <path fill="none" d="M20 68Q47 87 139 71M28 78L39 84H128L142 80" />
        <g fill="#ffbd76" strokeWidth=".9">
          {Array.from({ length: 11 }, (_, i) => <circle key={i} r="2.5" cx={35 + 8.5 * i} cy={65 + Math.sin(i * .28) * 3} />)}
          <circle cx="136" cy="74" r="1.6" />
        </g>
        <g className="oars">
          {Array.from({ length: 11 }, (_, i) => <path key={i} d={`M${42 + 8 * i} 78l-15 14`} />)}
        </g>
      </g>
    </svg>
  );
});

export default function Fleet({ route, paused, onSail }) {
  const root = useRef(null);
  const simulation = useRef(null);
  const track = useRef(null);

  useLayoutEffect(() => {
    const fleet = mountFleet(root.current);
    simulation.current = fleet;
    return () => fleet.dispose();
  }, []);
  useLayoutEffect(() => {
    simulation.current.steer(route, paused);
  }, [route, paused]);

  function grab(event) {
    if (!event.isPrimary || event.button !== 0) return;
    const handle = event.currentTarget;
    const sea = measureBay(handle);
    const box = handle.getBoundingClientRect();
    const x = box.left + box.width * .5;
    const y = box.top + box.height * .8;
    track.current = { sea, x: event.clientX, y: event.clientY, dx: x - event.clientX, dy: y - event.clientY };
    handle.setPointerCapture(event.pointerId);
  }

  function steer(event) {
    if (!track.current || !event.currentTarget.hasPointerCapture(event.pointerId)) return;
    const { sea, x, y, dx, dy } = track.current;
    if (!track.current.dragging && Math.hypot(event.clientX - x, event.clientY - y) < 4) return;
    track.current.dragging = true;
    onSail(aim(sea, (event.clientX + dx - sea.left) / sea.width,
      (event.clientY + dy - sea.top) / sea.height), "drag");
  }

  function release(event) {
    if (!track.current || !event.isPrimary) return;
    const { sea, dragging } = track.current;
    track.current = null;
    // The moving hit area can pass underneath a repeat tap on the water.
    if (!dragging) onSail(aim(sea, (event.clientX - sea.left) / sea.width,
      (event.clientY - sea.top) / sea.height), "sail");
  }

  function navigate(event) {
    const sea = measureBay(root.current);
    const { x, y } = route;
    const positions = {
      Home: [.37, .48], End: [sea.moon, .52],
      ArrowRight: [x + .05, y], ArrowLeft: [x - .05, y],
      ArrowUp: [x, y - .1], ArrowDown: [x, y + .1],
    };
    if (!Object.hasOwn(positions, event.key)) return;
    event.preventDefault();
    onSail(aim(sea, ...positions[event.key]), "jump");
  }

  const horizontal = Math.round(route.x * 100);
  const depth = Math.round(route.y * 100);
  return (
    <div className="night-fleet" ref={root}>
      <canvas className="wakes" aria-hidden="true" />
      <canvas className="vessels" aria-hidden="true" />
      {[0, 1, 2].map(i => <Trireme key={i} index={i} />)}
      <div className="fleet" role="slider" aria-label="Flagship. Use the arrow keys to steer across the bay."
        aria-valuemin={0} aria-valuemax={100} aria-valuenow={horizontal}
        aria-valuetext={`${horizontal}% across, ${depth}% from the horizon${route.moonlit ? ", in the moonlight" : ""}`}
        title="Drag the ship or tap the water to steer" tabIndex={0}
        onKeyDown={navigate} onPointerDown={grab} onPointerMove={steer}
        onPointerUp={release} onLostPointerCapture={() => { track.current = null; }} />
    </div>
  );
}
