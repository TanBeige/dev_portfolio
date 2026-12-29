// Coordinates match the aspect ratio of all five plates. Keeping the mesh in
// object space lets the same fractures survive viewport and pixel ratio changes.
export const WIDTH = 400;
export const HEIGHT = 500;
export const BREAK_AT = 5;
export const SWEEP_SECONDS = .54;

const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const mix = (a, b, t) => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });

// Clip to the side of the bisector containing the seed. Intersecting these
// half-planes gives a Voronoi cell without requiring a triangulation library.
function bisect(polygon, seed, other) {
  const mid = mix(seed, other, .5);
  const side = p => (p.x - mid.x) * (seed.x - other.x) + (p.y - mid.y) * (seed.y - other.y);
  const result = [];
  let a = polygon.at(-1);
  for (const b of polygon) {
    const u = side(a), v = side(b);
    if ((u >= 0) !== (v >= 0)) result.push(mix(a, b, u / (u - v)));
    if (v >= 0) result.push(b);
    a = b;
  }
  return result;
}

function fissure(a, b, random) {
  if (a.x === b.x && (a.x === 0 || a.x === WIDTH)) return [a, b];
  if (a.y === b.y && (a.y === 0 || a.y === HEIGHT)) return [a, b];
  const points = [a];
  const steps = Math.ceil(distance(a, b) / 7);
  for (let i = 1; i < steps; i++) {
    const p = mix(a, b, i / steps);
    const offset = (random() - .5) * .085;
    points.push({ x: p.x + (a.y - b.y) * offset, y: p.y + (b.x - a.x) * offset });
  }
  points.push(b);
  return points;
}

export function fracture(origin, solid, random = Math.random) {
  // Three equidistant sites place the first junction exactly at the tap.
  const phase = random() * Math.PI;
  const seeds = [0, 1, 2].map(i => {
    const angle = phase + i * 2 * Math.PI / 3;
    return { x: origin.x + Math.cos(angle) * 24, y: origin.y + Math.sin(angle) * 24 };
  });
  for (let i = 0; i < 400 && seeds.length < 45; i++) {
    const p = { x: random() * WIDTH, y: random() * HEIGHT };
    if (solid(p) && seeds.every(s => distance(s, p) > 44)) seeds.push(p);
  }

  const bounds = [{ x: 0, y: 0 }, { x: WIDTH, y: 0 }, { x: WIDTH, y: HEIGHT }, { x: 0, y: HEIGHT }];
  const edges = new Map();
  const vertex = p => [Math.round(p.x * 100), Math.round(p.y * 100)].join(",");
  const cells = seeds.map(seed => {
    let polygon = bounds;
    for (const other of seeds) {
      if (seed !== other && polygon.length) polygon = bisect(polygon, seed, other);
    }
    // A seam is roughened once, then traversed backwards by the other shard.
    const outline = [];
    let a = polygon.at(-1);
    for (const b of polygon) {
      const from = vertex(a), to = vertex(b);
      const key = [from, to].sort().join("/");
      const shared = edges.get(key);
      if (shared) {
        shared.internal = true;
        outline.push(...shared.points.slice(1).reverse());
      } else {
        const points = fissure(a, b, random);
        edges.set(key, { from, to, points, center: mix(a, b, .5), weight: .72 + random() * .55 });
        outline.push(...points.slice(0, -1));
      }
      a = b;
    }
    return { seed, outline };
  }).filter(cell => cell.outline.length > 2);

  const seams = [...edges.values()].filter(e => e.internal && e.points.length >= 3 && e.points.some(solid));
  const tips = new Set();
  const cracks = [];
  function strike(point, hit) {
    // Prefer branches that touch an existing crack, but a distant impact can
    // start a separate network. Each subsequent blow exposes more of the mesh.
    const count = Math.min(seams.length, 3 + (hit - 1) * 6);
    const score = edge => distance(point, edge.center) - (tips.has(edge.from) || tips.has(edge.to) ? 42 : 0);
    for (let i = 0; i < count; i++) {
      const next = seams.reduce((a, b) => score(a) < score(b) ? a : b);
      seams.splice(seams.indexOf(next), 1);
      const points = next.points;
      const reverse = tips.has(next.to) || (!tips.has(next.from) && distance(points.at(-1), point) < distance(points[0], point));
      cracks.push({ points: reverse ? [...points].reverse() : points, hit, weight: next.weight, order: i / count });
      tips.add(next.from);
      tips.add(next.to);
    }
  }
  return { cells, cracks, strike };
}

export const GRAVITY = 2650;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

// Use the painted area as a proxy for mass. The impulse radiates from the
// last tap, reaching the rim a little later than the nearest fragments.
export function launch({ seed, surface }, impact, support, random = Math.random) {
  const { x, y } = seed;
  const range = distance(seed, impact);
  const delay = range / 7000;
  const mass = clamp(Math.sqrt(surface.length / 300), .55, 1.5);
  const impulse = 255 / (mass + range / 200);
  const vx = impulse * (x - impact.x) / (range + 18) + (random() - .5) * 200;
  const lift = clamp(55 + random() * 120 + impulse * (impact.y - y) / (range + 18), 35, 320);
  const fall = (lift + Math.sqrt(lift ** 2 + 2 * GRAVITY * (HEIGHT - y))) / GRAVITY;
  // Soften the range near the edges of the stage without a visible wall.
  const room = Math.max(1, (vx < 0 ? x : WIDTH - x) - 22);
  const landing = x + room * Math.tanh(vx * fall / room);
  const roll = (Math.sign(vx) || 1) * (2 + random() * 4) * fall / mass;
  const tilt = .65 + random() * .55;

  // Accumulate the support profile bottom up using the rotated silhouettes.
  const cos = Math.cos(roll), sin = Math.sin(roll), pitch = Math.cos(tilt);
  let bottom = -Infinity, contact = Infinity;
  const footprint = surface.map(p => {
    const u = landing + (p.x - x) * cos - (p.y - y) * sin;
    const v = ((p.x - x) * sin + (p.y - y) * cos) * pitch;
    const column = clamp(Math.floor(u / 4), 0, support.length - 1);
    bottom = Math.max(bottom, v);
    contact = Math.min(contact, support[column] - v);
    return { column, v };
  });
  const depth = (1 - ((landing - WIDTH / 2) / (WIDTH / 2)) ** 2) * (1 - y / HEIGHT);
  const ground = HEIGHT - bottom - 2;
  const floor = clamp(contact + 10, ground - (65 + random() * 48) * depth, ground);
  for (const { column, v } of footprint) support[column] = Math.min(support[column], floor + v);
  const speed = Math.sqrt(lift ** 2 + 2 * GRAVITY * Math.max(0, y - floor));
  const flight = (speed + Math.sqrt(speed ** 2 + 2 * GRAVITY * (floor - y))) / GRAVITY;
  const rebound = (GRAVITY * flight - speed) * (.14 + .08 * random());
  const frictionTime = .1 + .16 * Math.min(1, Math.abs(vx) / 200);
  const settled = delay + flight + Math.max(frictionTime, 2.5 * rebound / GRAVITY);
  const push = 1020 + 210 / mass + random() * 180;
  const hop = (265 + random() * 155) / Math.sqrt(mass);
  return { x, y, landing, floor, ground, delay, speed, flight, rebound, frictionTime, settled, roll, tilt, push, hop };
}

function bounce(speed, t) {
  // The second bounce retains a quarter of the first impact velocity.
  const contact = 2 * speed / GRAVITY;
  if (t > contact) {
    t -= contact;
    speed *= .25;
  }
  return Math.max(0, t * (speed - GRAVITY * t / 2));
}

// Use absolute time. The two bounces share one friction clock so neither
// landing can rewind the horizontal slide or the rotation.
export function pose(shard, time) {
  const { x, y, landing, floor, delay, speed, flight, roll, tilt, rebound, frictionTime } = shard;
  const t = Math.max(0, time - delay);
  if (!t) return { x, y, roll: 0, tilt: 0 };
  if (time >= shard.settled) return { x: landing, y: floor, roll, tilt };
  const after = Math.max(0, t - flight);
  const height = t < flight ? y + t * (GRAVITY * t / 2 - speed) : floor - bounce(rebound, after);
  // Integrate the decelerating slide after contact, including angular drag.
  const slide = Math.min(after, frictionTime);
  const travel = Math.min(t, flight) + slide * (1 - slide / (2 * frictionTime));
  const progress = travel / (flight + frictionTime / 2);
  return { x: x + (landing - x) * progress, y: height, roll: roll * progress, tilt: tilt * progress };
}

// The sweep catches pieces from left to right. Continue any fall already in
// progress, adding a short push and a low, gravity-driven skip across the floor.
export function sweepPose(shard, time, elapsed) {
  const state = pose(shard, time);
  const t = Math.max(0, elapsed - state.x / 1850);
  const ramp = .07;
  const travel = t < ramp ? t * t / (2 * ramp) : t - ramp / 2;
  const dx = shard.push * travel;
  const lift = bounce(shard.hop, travel);
  state.x += dx;
  state.y += Math.min(shard.ground - shard.floor, GRAVITY * travel ** 2 / 2) - lift;
  state.roll += dx / 95;
  state.tilt *= 1 - Math.min(.7, lift / 54);
  return state;
}
