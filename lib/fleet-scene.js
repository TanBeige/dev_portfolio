import { advanceFleet, createFleet, FORESHORTENING, lengthAt, setCourse, waterPoint } from "./fleet.mjs";

export const loadGalleys = () => import("./galley");

export function measureBay(element) {
  const landscape = element.closest(".landscape");
  const bounds = landscape.querySelector(".sea-target").getBoundingClientRect();
  const sun = landscape.querySelector(".solar").getBoundingClientRect();
  // Wide prints extend off the left edge on some tablets.
  const width = Math.min(bounds.width, window.innerWidth);
  const left = bounds.right - width;
  const across = x => (bounds.left + x * bounds.width - left) / width;
  const portrait = matchMedia("(max-aspect-ratio: 1/1)").matches;
  return {
    width, left, height: bounds.height, top: bounds.top,
    moon: (sun.left + sun.width / 2 - left) / width,
    rocks: portrait ? [across(.73), across(.76), .21, .25] : [across(.82), across(.86), .22, .26],
  };
}

export function aim(sea, x, y) {
  return { ...waterPoint(sea, x, y), moonlit: Math.abs(x - sea.moon) < .05 };
}

// Sample the actual track so the foam follows the stern on a tight turn.
// Old samples widen and fade independently of the current steering input.
function paintWater(ctx, boat, sea, time, length) {
  const { x, y, heading, trail } = boat;
  const px = x * sea.width, py = y * sea.height;
  const dx = Math.cos(heading), dz = Math.sin(heading);
  if (boat.speed > .05 && (!trail.length || time - trail.at(-1).time >= .024)) {
    trail.push({ x, y, dx, dz, time, length });
  }
  while (trail.length && time - trail[0].time > 1.05) trail.shift();
  for (let i = 1; i < trail.length; i++) {
    const age = (time - trail[i].time) / 1.05;
    ctx.strokeStyle = `rgba(172,225,255,${.66 * (1 - age) ** 2})`;
    ctx.lineWidth = 1.5 - .8 * age;
    for (const side of [-1,1]) {
      ctx.beginPath();
      for (const p of [trail[i-1], trail[i]]) {
        const drift = side * (.07 + .17 * (time - p.time));
        ctx.lineTo(p.x * sea.width - (p.dx * .34 + p.dz * drift) * p.length,
          p.y * sea.height + (p.dx * drift - p.dz * .34) * p.length * FORESHORTENING);
      }
      ctx.stroke();
    }
  }
  ctx.save();
  ctx.translate(px, py);
  ctx.scale(length / 100, length / 100);
  ctx.save();
  ctx.scale(1, FORESHORTENING);
  ctx.rotate(heading);
  ctx.fillStyle = "#021131c9";
  ctx.beginPath();
  ctx.ellipse(0, 0, 48, 11, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#bbdefdce";
  ctx.lineWidth = 2.3;
  ctx.beginPath();
  ctx.ellipse(0, 0, 50, 12, 0, -.55 * Math.PI, .55 * Math.PI);
  ctx.stroke();
  ctx.restore();
  // Broken, horizontal glints below the sail, like those under the moon.
  ctx.fillStyle = boat.light > .5 ? "#ffcf77" : "#ffefd2";
  for (let i = 0; i < 7; i++) {
    const w = (30 - i * 3) * (1 + .3 * Math.sin(2 * time + 4 * i));
    ctx.globalAlpha = (.38 - i * .05) * (1 - boat.speed * .7);
    ctx.fillRect(5 * Math.sin(3 * i + time * 2) - w / 2, 4 + i * 2.6, w, 1.15);
  }
  ctx.restore();
}

export function mountFleet(root) {
  const canvas = root.querySelector(".vessels");
  const wakes = root.querySelector(".wakes");
  const ctx = wakes.getContext("2d");
  const handle = root.querySelector(".fleet");
  const prints = root.querySelectorAll(".galley");
  let ships = [], ready = false;
  let sea, ratio, renderer, frame, previous, destination;
  let disposed = false, visible = false, paused = false, time = 0;

  function paint(dt) {
    advanceFleet(ships, sea, dt);
    time += dt;
    ctx.clearRect(0, -sea.height, sea.width, sea.height * 2.25);
    ships.forEach((boat, i) => {
      const length = lengthAt(sea, boat.y) * boat.size;
      const speed = Math.hypot(boat.vx * sea.width, boat.vy * sea.height / FORESHORTENING);
      boat.speed = Math.tanh(speed / (length * 3));
      boat.light = Math.exp(-(((boat.x - sea.moon) / .07) ** 2));
      boat.phase = i * 2.15 + time * (1.26 + i * .18);
      boat.bob = paused ? 0 : 1.15 * Math.sin(boat.phase);
      paintWater(ctx, boat, sea, time, length);
      const offset = `translate3d(${boat.x * sea.width}px,${boat.y * sea.height}px,0)`;
      if (!i) {
        handle.style.transform = offset;
        handle.style.width = Math.max(44, length) + "px";
      }
      if (!renderer) {
        const print = prints[i];
        // Project the illustrated hull along the same heading as the wake.
        // Keep a little beam visible when the bow faces the viewer.
        const across = Math.cos(boat.heading), ahead = Math.sin(boat.heading);
        const facing = (across < 0 ? -1 : 1) * Math.hypot(across, .26 * ahead);
        print.style.width = length + "px";
        print.style.transform = offset + ` translate(-50%,-88%) matrix(${facing},${ahead * FORESHORTENING},0,1,0,0)`;
        print.toggleAttribute("data-lit", boat.light > .5);
      }
    });
    renderer?.draw(sea);
  }

  function tick(now) {
    frame = requestAnimationFrame(tick);
    const elapsed = now - previous;
    if (elapsed < (ships.some(boat => boat.voyage) ? 0 : 32)) return;
    previous = now;
    paint(Math.min(.08, elapsed / 1000));
  }

  function sync() {
    cancelAnimationFrame(frame);
    if (!visible || document.hidden || !ready) return;
    paint(0);
    previous = performance.now();
    if (!paused) frame = requestAnimationFrame(tick);
  }

  function resize() {
    sea = measureBay(root);
    ratio = Math.min(devicePixelRatio, 2, 3200 / sea.width);
    wakes.width = Math.round(sea.width * ratio);
    wakes.height = Math.round(sea.height * 2.25 * ratio);
    ctx.setTransform(ratio, 0, 0, ratio, 0, sea.height * ratio);
    renderer?.resize(sea, ratio);
    if (destination) setCourse(ships, sea, destination, !paused && ships.some(b => b.voyage) ? "sail" : "jump");
    for (const boat of ships) boat.trail.length = 0;
    sync();
  }

  function lost(event) {
    event.preventDefault();
    renderer?.dispose();
    renderer = null;
    root.removeAttribute("data-three");
    sync();
  }
  async function enable3D() {
    try {
      const { createGalleys } = await loadGalleys();
      if (disposed) return;
      renderer = createGalleys(canvas, ships);
      if (renderer) {
        renderer.resize(sea, ratio);
        root.setAttribute("data-three", "");
      }
    } catch {
      renderer?.dispose();
      renderer = null;
      root.removeAttribute("data-three");
    } finally {
      // Start the clock with the chosen renderer. Loading must never
      // skip the entrance or swap hulls partway across the bay.
      ready = true;
      if (!disposed) sync();
    }
  }

  const viewport = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    sync();
  });
  const size = new ResizeObserver(() => {
    if (root.clientWidth !== Math.round(sea.width) || root.clientHeight !== Math.round(sea.height)) resize();
  });
  resize();
  viewport.observe(root);
  size.observe(root);
  document.addEventListener("visibilitychange", sync);
  canvas.addEventListener("webglcontextlost", lost);
  canvas.addEventListener("webglcontextrestored", enable3D);
  return {
    steer(goal, still) {
      const changedPause = paused !== still;
      paused = still;
      if (!destination) {
        destination = goal;
        ships = createFleet(sea, goal, !paused);
        for (const boat of ships) boat.trail = [];
        paint(0);
        enable3D();
        return;
      }
      const motion = paused || destination === goal ? "jump" : goal.motion;
      destination = goal;
      if (motion === "jump") for (const boat of ships) boat.trail.length = 0;
      setCourse(ships, sea, goal, motion);
      // Keep the running animation clock. Rescheduling it on every click
      // loses the time since the last frame, especially during rapid input.
      if (changedPause) sync();
      else if (motion !== "sail" && visible) paint(0);
    },
    dispose() {
      disposed = true;
      cancelAnimationFrame(frame);
      viewport.disconnect();
      size.disconnect();
      document.removeEventListener("visibilitychange", sync);
      canvas.removeEventListener("webglcontextlost", lost);
      canvas.removeEventListener("webglcontextrestored", enable3D);
      renderer?.dispose();
    },
  };
}
