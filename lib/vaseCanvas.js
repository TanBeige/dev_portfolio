import { BREAK_AT, HEIGHT, WIDTH, SWEEP_SECONDS, fracture, launch, pose, sweepPose } from "./pottery.mjs";

const clamp = n => Math.max(0, Math.min(1, n));
const easeOut = t => 1 - (1 - t) ** 3;

function trace(ctx, points, progress = 1) {
  const end = (points.length - 1) * progress;
  ctx.beginPath();
  ctx.moveTo(points[0].x, points[0].y);
  for (let i = 1; i <= Math.ceil(end); i++) {
    const a = points[i - 1], b = points[i], t = Math.min(1, end - i + 1);
    ctx.lineTo(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t);
  }
}

// Bake each fragment once. The transparent silhouette cuts out the handles,
// and the raw terracotta edge follows the exact path of the visible crack.
function fragment(cell, image) {
  const xs = cell.outline.map(p => p.x), ys = cell.outline.map(p => p.y);
  const left = Math.floor(Math.min(...xs)), top = Math.floor(Math.min(...ys));
  const tile = document.createElement("canvas");
  tile.width = 2 * (Math.ceil(Math.max(...xs)) - left);
  tile.height = 2 * (Math.ceil(Math.max(...ys)) - top);
  const ctx = tile.getContext("2d", { willReadFrequently: true });
  ctx.setTransform(2, 0, 0, 2, -2 * left, -2 * top);
  trace(ctx, cell.outline);
  ctx.closePath();
  ctx.clip();
  ctx.drawImage(image, 0, 0, WIDTH, HEIGHT);
  ctx.globalCompositeOperation = "source-atop";
  ctx.lineJoin = "bevel";
  ctx.strokeStyle = "#5a2417";
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.strokeStyle = "#f2ac66";
  ctx.lineWidth = 1.8;
  ctx.stroke();
  // Pivot around the actual painted area, especially on the curved handles.
  const surface = [];
  let sumX = 0, sumY = 0;
  const pixels = ctx.getImageData(0, 0, tile.width, tile.height).data;
  for (let y = 2; y < tile.height; y += 6) {
    for (let x = 2; x < tile.width; x += 6) {
      if (pixels[(y * tile.width + x) * 4 + 3] <= 128) continue;
      sumX += left + x / 2;
      sumY += top + y / 2;
      surface.push({ x: left + x / 2, y: top + y / 2 });
    }
  }
  if (!surface.length) return null;
  const seed = { x: sumX / surface.length, y: sumY / surface.length };
  const edge = document.createElement("canvas");
  edge.width = tile.width;
  edge.height = tile.height;
  const side = edge.getContext("2d");
  side.drawImage(tile, 0, 0);
  side.globalCompositeOperation = "source-in";
  side.fillStyle = "#6d2f17";
  side.fillRect(0, 0, tile.width, tile.height);
  return { seed, surface, tile, edge, left: left - seed.x, top: top - seed.y };
}

function debris(ctx, pieces, time, sweep) {
  const poses = pieces.map(piece => sweep > 0 ? sweepPose(piece, time, sweep) : pose(piece, time));
  // Contact shadows follow the fragments as they land and leave the stage.
  const shadow = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
  shadow.addColorStop(0, "#4a210e");
  shadow.addColorStop(1, "#4a210e00");
  for (const { x, y } of poses) {
    if (y < HEIGHT - 95) continue;
    ctx.save();
    ctx.translate(x, HEIGHT);
    ctx.scale(50, 10);
    ctx.globalAlpha = .19 * clamp(1 - (HEIGHT - y) / 95);
    ctx.fillStyle = shadow;
    ctx.fillRect(-1, -1, 2, 2);
    ctx.restore();
  }
  for (let i = 0; i < pieces.length; i++) {
    const { x, y, roll, tilt } = poses[i];
    const { tile, edge, left, top, seed, surface } = pieces[i];
    const width = tile.width / 2, height = tile.height / 2;
    const cos = Math.cos(roll), sin = Math.sin(roll), pitch = Math.cos(tilt);
    // A turning shard can touch down on a different corner at every frame.
    let heightLimit = y;
    if (y + width + height > HEIGHT) {
      for (const p of surface) {
        const drop = ((p.x - seed.x) * sin + (p.y - seed.y) * cos) * pitch;
        heightLimit = Math.min(heightLimit, HEIGHT - drop - 2);
      }
    }
    ctx.save();
    // Reveal the thickness of the fired clay as the shard tips forward.
    ctx.transform(cos, sin * pitch, -sin, cos * pitch, x, heightLimit + 3.5 * Math.sin(tilt));
    ctx.drawImage(edge, left, top, width, height);
    ctx.restore();
    ctx.save();
    ctx.transform(cos, sin * pitch, -sin, cos * pitch, x, heightLimit);
    ctx.drawImage(tile, left, top, width, height);
    ctx.restore();
  }
}

function damage(ctx, image, mesh, hits, progress) {
  ctx.save();
  ctx.lineJoin = "bevel";
  for (const crack of mesh.cracks) {
    const width = crack.weight * (1.6 + .55 * (hits - 1));
    const length = crack.hit === hits ? easeOut(clamp((progress - crack.order * .55) / .45)) : 1;
    if (!length) continue;
    // The pale lip reads on the black slip, the dark recess on the fired clay.
    for (const lip of [true, false]) {
      ctx.save();
      if (lip) ctx.translate(.7, .75);
      trace(ctx, crack.points, length);
      ctx.lineWidth = width + (lip ? .75 : 0);
      ctx.strokeStyle = lip ? "#ffcb87dc" : "#230f09";
      ctx.stroke();
      ctx.restore();
    }
  }
  ctx.globalCompositeOperation = "destination-in";
  ctx.drawImage(image, 0, 0, WIDTH, HEIGHT);
  ctx.restore();
}

export function createVaseCanvas(canvas, image) {
  // Leave room around the object for tumbling pieces. No bitmap or animation
  // loop is allocated until the first tap.
  canvas.width = 1040;
  canvas.height = 1120;
  const ctx = canvas.getContext("2d");
  const mask = document.createElement("canvas");
  mask.width = WIDTH;
  mask.height = HEIGHT;
  const alpha = mask.getContext("2d", { willReadFrequently: true });
  alpha.drawImage(image, 0, 0, WIDTH, HEIGHT);
  const pixels = alpha.getImageData(0, 0, WIDTH, HEIGHT).data;
  const solid = ({ x, y }) => x >= 0 && x < WIDTH && y >= 0 && y < HEIGHT &&
    pixels[(Math.floor(y) * WIDTH + Math.floor(x)) * 4 + 3] > 128;
  ctx.setTransform(2, 0, 0, 2, 120, 80);
  let mesh, pieces, frame, finish, elapsed = 0;
  let hits = 0;
  let leaving = false;
  const tiles = [];

  // Spread the bitmap cuts across the cracking frames. A fast succession of
  // taps can still finish the remaining cuts synchronously on the last hit.
  function prepare(count) {
    while (count-- > 0 && tiles.length < mesh.cells.length) {
      tiles.push(fragment(mesh.cells[tiles.length], image));
    }
  }

  function render(ms, draw, paused, done) {
    cancelAnimationFrame(frame);
    const start = performance.now();
    function tick(now) {
      const t = now >= start + ms ? 1 : clamp((now - start) / ms);
      ctx.clearRect(-60, -40, 520, 560);
      draw(t);
      if (t < 1) frame = requestAnimationFrame(tick);
      else {
        finish = null;
        done?.();
      }
    }
    finish = () => {
      cancelAnimationFrame(frame);
      tick(start + ms);
    };
    if (paused) finish();
    else tick(start);
  }

  return {
    strike(x, y, paused) {
      if (hits === BREAK_AT) return hits;
      // A tap in a handle opening or transparent corner reaches the nearest
      // surface toward the belly. Keyboard activation targets the center.
      const point = { x: x * WIDTH, y: y * HEIGHT };
      for (let i = 0; i < 32 && !solid(point); i++) {
        point.x += (WIDTH / 2 - point.x) * .12;
        point.y += (HEIGHT / 2 - point.y) * .12;
      }
      mesh ??= fracture(point, solid);
      hits++;
      if (hits < BREAK_AT) {
        mesh.strike(point, hits);
        render(180, t => {
          damage(ctx, image, mesh, hits, t);
          if (hits > 1) prepare(paused ? 15 : 3);
        }, paused);
      } else {
        prepare(mesh.cells.length);
        const support = new Float32Array(WIDTH / 4).fill(HEIGHT);
        pieces = tiles.filter(Boolean).sort((a, b) => b.seed.y - a.seed.y)
          .map(tile => ({ ...tile, ...launch(tile, point, support) }))
          .sort((a, b) => a.floor - b.floor);
        const duration = Math.max(...pieces.map(piece => piece.settled));
        render(duration * 1000, t => {
          elapsed = t * duration;
          debris(ctx, pieces, elapsed);
        }, paused);
      }
      return hits;
    },
    sweep(onStart, done) {
      if (leaving) return;
      leaving = true;
      // If the project changes mid-break, keep falling at the same speed
      // until the pieces reach the base. Only then bring in the next vase.
      const start = elapsed;
      const wait = Math.max(0, .44 - start);
      const duration = wait + SWEEP_SECONDS;
      render(duration * 1000, t => {
        const dt = t * duration;
        if (dt >= wait && onStart) {
          onStart();
          onStart = null;
        }
        debris(ctx, pieces, start + dt, dt - wait);
      }, false, done);
    },
    settle() { finish?.(); },
    destroy() {
      cancelAnimationFrame(frame);
      canvas.width = canvas.height = 0;
    },
  };
}
