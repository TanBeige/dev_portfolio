import { useEffect, useRef } from "react";

// Start in the shafts of light, the gap between columns and the open water
// above the sand. Speed is in pixels per second at full scale.
const schools = [
  { name: "surface", start: .93, speed: -17, span: 284, count: 39, size: 10, opacity: .22 },
  { name: "shield", start: .09, speed: 21, span: 396, count: 62, size: 15, opacity: .29 },
  { name: "current", start: .49, speed: -12, span: 302, count: 42, size: 11, opacity: .21 },
  { name: "ruins", start: .58, speed: -24, span: 470, count: 74, size: 17, opacity: .25 },
];

// Paint the incised gill, eye and chevrons once. Only the forked tail
// foreshortens as it sweeps from side to side.
function fishStrip(tileWidth) {
  const strip = document.createElement("canvas");
  strip.width = tileWidth * 9;
  strip.height = Math.round(tileWidth * 20 / 48);
  const ctx = strip.getContext("2d");
  if (!ctx) return;
  ctx.scale(tileWidth / 48, strip.height / 20);
  const body = new Path2D("M9 10Q16 9 22 6L19 3Q25 3 30 5Q40 4 46 10Q39 16 31 15L25 18L27 14Q18 11 9 11Z");
  const cuts = new Path2D("M36 5Q31 10 36 15M30 6L26 10L30 14M24 7L20 10L24 13M38 12L44 11");
  const ridge = new Path2D("M12 10Q19 8 24 6Q39 3 45 10M25 5L22 4M29 5L27 4");
  const scales = new Path2D("M33 7L30 10L33 13M27 7L24 10L27 13M21 8L19 10L21 12");
  for (let step = 0; step <= 8; step++) {
    ctx.fillStyle = "#6db2bd";
    ctx.fill(new Path2D(`M13 10L${1 + step} 3L${5 + step * .65} 10L${1 + step} 17Z`));
    ctx.fill(body);
    ctx.strokeStyle = "#0b435e";
    ctx.lineWidth = 1.8;
    ctx.stroke(cuts);
    ctx.beginPath();
    ctx.arc(39, 9, 1.7, 0, 2 * Math.PI);
    ctx.fillStyle = "#082c48";
    ctx.fill();
    ctx.strokeStyle = "#f2d6a0";
    ctx.lineWidth = 1.6;
    ctx.stroke(ridge);
    ctx.strokeStyle = "#d2c399";
    ctx.lineWidth = 1;
    ctx.stroke(scales);
    ctx.translate(48, 0);
  }
  return strip;
}

function formation({ count, size }, narrow) {
  let seed = count;
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const total = narrow ? Math.round(count * .55) : count;
  return Array.from({ length: total }, (_, i) => {
    const u = 2 * (i + random()) / total - 1;
    const depth = random();
    return {
      x: .5 + .43 * u + .014 * Math.sin(u * 2 * Math.PI),
      y: (((i * .618) % 1) - .5 + .42 * (random() - .5)) * Math.sqrt(1 - u * u),
      length: size * (.54 + .46 * depth),
      light: .42 + .58 * depth,
      phase: random() * Math.PI * 2,
      beat: 4 + random() * 3,
    };
  });
}

const clamp = x => Math.max(0, Math.min(1, x));

function drawSchool(ctx, strip, school, fish, width, scale, time) {
  const { span, speed, name, start, opacity } = school;
  const dir = Math.sign(speed);
  const length = span * scale;
  const route = width + length;
  const travel = (start * width + length / 2 + time * speed * scale) % route;
  const left = (travel + route) % route - length;
  const canvas = ctx.canvas;
  // The band of water above the sand gets shallower on small screens.
  const rise = name === "ruins" ? Math.min(1, width / (3.2 * length)) : 1;
  // Move the small canvas in whole pixels. Draw the fractional travel
  // into it so the slow glide doesn't snap to the compositor's pixel grid.
  const origin = Math.round(left);
  canvas.style.transform = `translate(${origin}px, -50%)`;
  ctx.resetTransform();
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  const tile = strip.width / 9;
  const ratio = canvas.width / span;
  for (const f of fish) {
    // Each turn runs from the leader to the stragglers. Pitch follows
    // the slope of that same curve, with a little freedom to change lanes.
    const drift = time * (.5 + .06 * f.beat) + f.phase;
    const x = f.x * span + 5 * Math.sin(drift);
    const worldX = left + (dir > 0 ? x : span - x) * scale;
    const screenX = worldX / width;
    if (screenX < -.03 || screenX > 1.03) continue;
    const turn = x / span * 6 + time * .43 + start * 12;
    const bend = turn * 1.58 - time * .17;
    const wave = .052 * Math.sin(turn) + .019 * Math.sin(bend);
    const spread = .135 + .032 * Math.cos(turn);
    const y = rise * (span * (wave + f.y * spread) + 3 * Math.sin(drift * 1.37));
    const pitch = rise * (.31 * Math.cos(turn) + .18 * Math.cos(bend)) + .09 * Math.cos(drift * 1.37);
    const beat = time * f.beat + f.phase;
    const tail = Math.round(4 + 4 * Math.sin(beat));
    // Disappear into the ruins and recede behind the text column.
    let light = 1;
    if (name === "ruins") light = clamp((.37 - Math.abs(screenX - .48)) * 8);
    else if (width > 900) light = .12 + .88 * clamp((Math.abs(screenX - .73) - .18) * 12);
    if (!light) continue;
    ctx.globalAlpha = opacity * light * f.light * (.86 + .14 * Math.cos(beat * .4));
    const unit = ratio * f.length / 48;
    const c = unit * Math.cos(pitch);
    const s = unit * Math.sin(pitch);
    ctx.setTransform(dir * c, s, -dir * s, c, (worldX - origin) * canvas.width / length, canvas.height / 2 + y * ratio);
    ctx.drawImage(strip, tail * tile, 0, tile, strip.height, -24, -10, 48, 20);
  }
}

export default function FishSchools({ paused }) {
  const root = useRef(null);
  const clock = useRef(0);
  useEffect(() => {
    const layer = root.current;
    let strip, width, scale, visible, frame, last;
    let groups = [];

    function draw(now) {
      if (!paused) frame = requestAnimationFrame(draw);
      if (last && now - last < 15) return;
      if (last) clock.current += Math.min(now - last, 64) / 1000;
      last = now;
      for (const { ctx, school, fish } of groups) {
        drawSchool(ctx, strip, school, fish, width, scale, clock.current);
      }
    }

    function sync() {
      cancelAnimationFrame(frame);
      if (!visible || document.hidden) return;
      last = null;
      if (!strip || width !== layer.clientWidth) {
        width = layer.clientWidth;
        scale = Math.min(1.15, Math.max(.58, width / 1360));
        const density = Math.min(2, window.devicePixelRatio);
        // Rasterize near display size. High-quality resampling on every
        // drawImage is especially costly on high-density WebKit canvases.
        strip = fishStrip(Math.round(24 * scale * density));
        if (!strip) return;
        groups = [];
        schools.forEach((school, i) => {
          const canvas = layer.children[i];
          if (width <= 900 && school.name === "current") return;
          const ctx = canvas.getContext("2d");
          if (!ctx) return;
          canvas.style.width = `${school.span * scale}px`;
          canvas.width = Math.round(school.span * scale * density);
          canvas.height = Math.round(canvas.width * .4);
          groups.push({ ctx, school, fish: formation(school, width <= 900) });
        });
      }
      frame = requestAnimationFrame(draw);
    }
    const viewport = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      sync();
    });
    const size = new ResizeObserver(sync);
    viewport.observe(layer.parentElement);
    size.observe(layer);
    document.addEventListener("visibilitychange", sync);
    return () => {
      cancelAnimationFrame(frame);
      viewport.disconnect();
      size.disconnect();
      document.removeEventListener("visibilitychange", sync);
    };
  }, [paused]);

  return (
    <div className="fish-schools" ref={root} aria-hidden="true">
      {schools.map(({ name }) => <canvas key={name} className={`fish-${name}`} />)}
    </div>
  );
}
