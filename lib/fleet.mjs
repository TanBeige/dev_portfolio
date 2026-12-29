// Store courses in fractions of the visible water. A metre towards the
// viewer projects to a much shorter distance than a metre across the bay.
export const FORESHORTENING = .32;
const limit = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const clamp = v => limit(v, 0, 1);
const shortestTurn = angle => Math.atan2(Math.sin(angle), Math.cos(angle));

export function waterPoint(sea, x, y, left = 0) {
  // Follow the same two slopes as the button's clip path at the headland.
  x = limit(x, left, 1);
  const [a, b, c, d] = sea.rocks;
  const coast = x < b ? c * clamp((x - a) / (b - a)) : c + (d - c) * (x - b) / (1 - b);
  return { x, y: limit(y, coast, 1) };
}

export function lengthAt(sea, depth) {
  return Math.min(107, Math.max(55, sea.width * .069), sea.height * .9) * (.53 + .57 * depth);
}

// Keep the flagship on the tap. Spread the other two across different
// depths, moving both to the open side of a tap close to either edge.
function berth(sea, goal, i) {
  if (!i) return goal;
  const gap = 1.32 * lengthAt(sea, goal.y) / sea.width;
  const edge = gap * 1.48;
  const offset = goal.x < edge ? i : goal.x > 1 - edge ? -i : i === 1 ? -1 : 1;
  const x = goal.x + offset * gap;
  const y = goal.y + (goal.y > .38 ? -1 : 1) * (i === 1 ? .125 : .225);
  return waterPoint(sea, x, Math.max(y, waterPoint(sea, x, 0).y + .08));
}

// Approach from beyond the visible water. The ship with the farthest
// berth enters first, so the hulls don't have to pass through one another.
export function createFleet(sea, point, animate = true) {
  const goal = waterPoint(sea, point.x, point.y);
  const sizes = [1, .78, .65];
  const ends = sizes.map((_, i) => berth(sea, goal, i));
  return sizes.map((size, i) => {
    const end = ends[i];
    const boat = { size, ...end, vx: 0, vy: 0, heading: -.22 + i * .23, yawRate: 0, heel: 0, voyage: null };
    if (!animate) return boat;

    const rank = ends.filter(other => other.x > end.x).length;
    const lane = goal.y > .38 ? .67 - .22 * i : .18 + .22 * i;
    boat.y = (lane + end.y) / 2;
    const clearance = Math.max(26, lengthAt(sea, boat.y) * size * .64);
    boat.x = -(clearance + rank * lengthAt(sea, .55) * 1.2) / sea.width;
    boat.voyage = crossing(sea, boat, end, rank, true);
    boat.heading = boat.voyage.heading;
    return boat;
  });
}

// How far the current momentum carries a ship, in seconds of its initial speed.
const COAST = .135;

function coast(time) {
  const drag = 2 * time / COAST, decay = Math.exp(-drag);
  return { travel: COAST * (1 - (1 + drag / 2) * decay), speed: (1 + drag) * decay };
}

// Start on the current heading and leave the circle on a tangent to the
// approach. All angles and radii are on the water plane, before projection.
function turnTo(heading, dx, dz, radius) {
  const bearing = Math.atan2(dz, dx);
  const delta = shortestTurn(bearing - heading);
  if (Math.abs(delta) < .01 || Math.hypot(dx, dz) < .5) return null;
  const r = Math.sign(delta) * Math.min(radius, .25 * Math.hypot(dx, dz));
  const cx = -r * Math.sin(heading), cz = r * Math.cos(heading);
  const exit = Math.atan2(dz - cz, dx - cx) + Math.asin(r / Math.hypot(dx - cx, dz - cz));
  // A reversal can pass 180 degrees before the tangent lines up.
  const sweep = delta + shortestTurn(exit - bearing);
  const duration = .09 * Math.abs(sweep) + .065 * Math.min(1, Math.abs(sweep) * 3);
  const speed = r * sweep / duration;
  return {
    r, cx, cz, sweep, duration,
    x: cx + r * Math.sin(exit), z: cz - r * Math.cos(exit),
    vx: speed * Math.cos(exit), vz: speed * Math.sin(exit),
  };
}

function crossing(sea, boat, end, i, entering = false) {
  const width = sea.width, depth = sea.height / FORESHORTENING;
  const x = boat.x + boat.vx * COAST, y = boat.y + boat.vy * COAST;
  const dx = (end.x - x) * width, dz = (end.y - y) * depth;
  const distance = Math.hypot(dx, dz);
  const side = y + end.y < .55 ? 1 : y + end.y > 1.45 ? -1 : i === 1 ? 1 : -1;
  const bow = side * Math.min(distance * .055, depth * .086);
  const bend = Math.sign(dx || 1) * bow / Math.max(1, distance);
  const control = waterPoint(sea, (x + end.x) / 2 - 2 * dz * bend / width,
    (y + end.y) / 2 + 2 * dx * bend / depth, Math.min(0, x));
  const aimX = (control.x - x) * width, aimZ = (control.y - y) * depth;
  const heading = entering ? Math.atan2(aimZ, aimX) : boat.heading;
  const radius = Math.min(.46 * lengthAt(sea, y) * boat.size, depth * .15);
  const arc = turnTo(heading, aimX, aimZ, radius);

  // Let the exit speed carry into the glide along the same tangent.
  const run = arc ? arc.duration / 6 + COAST : 0;
  const startX = arc ? x + (arc.x + arc.vx * run) / width : x;
  const startY = arc ? y + (arc.z + arc.vz * run) / depth : y;
  return {
    time: 0, end, x: boat.x, y: boat.y, vx: boat.vx, vy: boat.vy,
    heading, yawRate: boat.yawRate, arc, steer: distance >= .5,
    dx: end.x - startX, dy: end.y - startY,
    bendX: (control.x - (startX + end.x) / 2) / 2,
    bendY: (control.y - (startY + end.y) / 2) / 2,
    rate: (10.1 - 2.3 * Math.sqrt(distance / width) - i * .66) * (entering ? .83 : 1),
  };
}

function glide(path, width, depth) {
  const { time, arc } = path;
  const drift = coast(time);
  let x = path.x + path.vx * drift.travel, y = path.y + path.vy * drift.travel;
  let vx = path.vx * drift.speed, vy = path.vy * drift.speed;
  if (arc && time < arc.duration) {
    // As the rudder straightens, blend in the outgoing tangent. Integrating
    // t^5 gives t^6 / 6, so position and speed both match at the handoff.
    const t = time / arc.duration;
    // Blend cubic and quintic easing so a moving ship doesn't lurch
    // forward when the rudder first engages.
    const blend = t * (1 - t);
    const heading = path.heading + arc.sweep * (t * t * (3 - 2 * t) - 1.5 * blend ** 2 * (1 - 2 * t));
    const yawRate = arc.sweep * blend * (3 + 15 * blend) / arc.duration;
    const speed = arc.r * yawRate;
    const push = t ** 5, run = time * push / 6;
    return {
      x: x + (arc.cx + arc.r * Math.sin(heading) + arc.vx * run) / width,
      y: y + (arc.cz - arc.r * Math.cos(heading) + arc.vz * run) / depth,
      vx: vx + (speed * Math.cos(heading) + arc.vx * push) / width,
      vy: vy + (speed * Math.sin(heading) + arc.vz * push) / depth,
      heading, yawRate,
    };
  }
  const elapsed = time - (arc?.duration ?? 0);
  if (arc) {
    const exit = coast(elapsed);
    const run = arc.duration / 6 + exit.travel;
    x += (arc.x + arc.vx * run) / width;
    y += (arc.z + arc.vz * run) / depth;
    vx += arc.vx * exit.speed / width;
    vy += arc.vz * exit.speed / depth;
  }

  // A fast crossing with a long, gentle tail on arrival.
  const k = path.rate, u = elapsed * k;
  const tail = .55 * u;
  const fast = Math.exp(-u), slow = Math.exp(-tail);
  const progress = 1 - .88 * (1 + u + u * u / 2) * fast - .12 * (1 + tail + tail * tail / 2) * slow;
  const travel = k * (.88 * u * u * fast + .12 * .55 * tail * tail * slow) / 2;
  const curve = 4 * progress * (1 - progress);
  const tangent = 4 * (1 - 2 * progress);
  const tx = path.dx + path.bendX * tangent, ty = path.dy + path.bendY * tangent;
  // Follow the tangent as the course bends.
  const lengthSq = (tx * width) ** 2 + (ty * depth) ** 2;
  return {
    x: x + path.dx * progress + path.bendX * curve,
    y: y + path.dy * progress + path.bendY * curve,
    vx: vx + tx * travel, vy: vy + ty * travel,
    heading: path.steer ? Math.atan2(ty * depth, tx * width) : path.heading,
    yawRate: path.steer ? 8 * travel * width * depth * (ty * path.bendX - tx * path.bendY) / Math.max(1, lengthSq) : 0,
  };
}

export function setCourse(ships, sea, point, motion) {
  const goal = waterPoint(sea, point.x, point.y);
  ships.forEach((boat, i) => {
    const end = berth(sea, goal, i);
    if (motion === "sail") {
      const current = boat.voyage;
      if (current && !current.tow && current.end.x === end.x && current.end.y === end.y) return;
      boat.voyage = crossing(sea, boat, end, i);
    } else if (motion === "drag" && i) {
      // A drag tows the escorts without starting a fresh turn on every move.
      boat.voyage = { tow: true, end };
    } else {
      Object.assign(boat, end, { voyage: null, vx: 0, vy: 0, yawRate: 0, heel: 0 });
      if (motion === "jump") boat.heading = -.22 + i * .23;
    }
  });
}

export function advanceFleet(ships, sea, dt) {
  const depth = sea.height / FORESHORTENING;
  for (const boat of ships) {
    const path = boat.voyage;
    boat.heel *= Math.exp(-dt * 7);
    if (!path || !dt) continue;
    let next, finished;
    if (path.tow) {
      const k = 1 - Math.exp(-dt * 10 * boat.size);
      const dx = path.end.x - boat.x, dy = path.end.y - boat.y;
      next = { x: boat.x + dx * k, y: boat.y + dy * k };
      const distance = Math.hypot(dx * sea.width, dy * depth);
      const yaw = shortestTurn(Math.atan2(dy * depth, dx * sea.width) - boat.heading);
      const steering = clamp(distance * k / dt / (lengthAt(sea, next.y) * boat.size * .65));
      boat.yawRate += (limit(yaw * 7, -6, 6) * steering - boat.yawRate) * (1 - Math.exp(-dt * 20));
      boat.heading += boat.yawRate * dt;
      finished = distance < .2;
    } else {
      path.time += dt;
      next = glide(path, sea.width, depth);
      // Ease out any spin left from a tap halfway through a turn.
      const u = 44 * path.time, spin = path.yawRate * Math.exp(-u);
      boat.heading += shortestTurn(next.heading + spin * path.time * (1 + u) - boat.heading);
      boat.yawRate = next.yawRate + spin * (1 + u - u * u);
      // Below a fraction of a pixel even on a wide display.
      finished = (path.time - (path.arc?.duration ?? 0)) * path.rate > 32;
    }
    const { x, y } = finished ? path.end : waterPoint(sea, next.x, next.y, Math.min(0, boat.x));
    boat.vx = path.tow || x !== next.x ? (x - boat.x) / dt : next.vx;
    boat.vy = path.tow || y !== next.y ? (y - boat.y) / dt : next.vy;
    boat.heel += boat.yawRate * .018 * (1 - Math.exp(-dt * 7));
    boat.x = x;
    boat.y = y;
    if (finished) {
      boat.voyage = null;
      boat.vx = boat.vy = boat.yawRate = 0;
    }
  }
}
