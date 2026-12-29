import { elevation, ridges } from "./ground.mjs";

export const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));
export function frame(width, height) {
  const portrait = width / height < 1.05;
  const tilt = portrait ? 1.06 : 0.724;
  const unit = portrait
    ? Math.min(width / 49, height / (86 * Math.sin(tilt)))
    : Math.min(width / 99, height / (53 * Math.sin(tilt)));
  return {
    width,
    height,
    angle: portrait ? Math.PI / 2 : -0.205,
    tilt,
    x: 0,
    z: 0,
    unit,
    base: unit,
    lens: 0,
    follow: false,
  };
}

// Frame the upper body of a fighter. Projection, picking and the WebGL
// camera must agree on the same point even on a steep ridge.
export function focusHeight(view) {
  return view.lens ? elevation(view.x, view.z) + 1.18 : 0;
}

// All caller heights are relative to the surface under the unit.
export function project(view, x, z, y = 0) {
  y += elevation(x, z) - focusHeight(view);
  const { angle, tilt, unit, width, height } = view;
  const dx = x - view.x,
    dz = z - view.z;
  const cs = Math.cos(angle),
    sn = Math.sin(angle);
  const depth = dz * cs + dx * sn;
  const scale = view.lens
    ? (unit * view.lens) / (view.lens - depth * Math.cos(tilt) - y * Math.sin(tilt))
    : unit;
  return {
    x: width / 2 + scale * (dx * cs - dz * sn),
    y: height / 2 + scale * (depth * Math.sin(tilt) - y * Math.cos(tilt)),
  };
}
export function world(view, px, py) {
  const { angle, tilt, unit, width, height } = view;
  const dy = (py - height / 2) / unit;
  const st = Math.sin(tilt),
    ct = Math.cos(tilt),
    inv = view.lens ? 1 / view.lens : 0;
  const sn = Math.sin(angle),
    cs = Math.cos(angle);
  const centerY = focusHeight(view);
  function ray(h) {
    const y = h - centerY;
    const dz = (dy * (1 - y * st * inv) + y * ct) / Math.max(0.001, st + dy * ct * inv);
    const dx = ((px - width / 2) / unit) * (1 - (dz * ct + y * st) * inv);
    return { x: view.x + dx * cs + dz * sn, z: view.z - dx * sn + dz * cs };
  }
  // March down the pointer ray first, so a shallow camera finds the near
  // face of a ridge, then refine only the intersected interval.
  const top = ridges[0].height;
  const steps = tilt < 0.48 ? 18 : 1;
  for (let i = 1; i <= steps; i++) {
    let lo = top * (1 - i / steps),
      hi = lo + top / steps;
    const p = ray(lo);
    const h = elevation(p.x, p.z);
    if (h < lo) continue;
    if (lo === h) return p;
    for (let j = 0; j < 30; j++) {
      const mid = (lo + hi) / 2,
        point = ray(mid);
      if (elevation(point.x, point.z) > mid) lo = mid;
      else hi = mid;
    }
    return ray((lo + hi) / 2);
  }
  return ray(0);
}

export function aim(view, x, z) {
  view.x = clamp(x, -39, 39);
  view.z = clamp(z, -30, 30);
}

export function zoom(view, multiplier, px = view.width / 2, py = view.height / 2) {
  const before = world(view, px, py);
  view.unit = clamp(view.unit * multiplier, view.base * 0.68, view.base * 5);
  const after = world(view, px, py);
  if (view.follow) return;
  aim(view, view.x + before.x - after.x, view.z + before.z - after.z);
}

export function pick(sim, view, x, y) {
  let nearest = null,
    best = Math.max(14, view.unit * 1.47) ** 2;
  for (const u of sim.soldiers) {
    if (u.hp <= 0) continue;
    const p = project(view, u.x, u.z, 1.1);
    if (
      view.lens &&
      (u.x - view.x) * Math.sin(view.angle) + (u.z - view.z) * Math.cos(view.angle) > view.lens
    )
      continue;
    const d = (p.x - x) ** 2 + (p.y - y) ** 2;
    if (d < best) {
      best = d;
      nearest = u.group;
    }
  }
  // Standards belong to their own regiments even when ranks have mixed.
  for (const g of sim.groups) {
    if (!g.count) continue;
    const p = project(view, g.x, g.z, 4.12);
    if (Math.abs(p.x - x) < view.unit && Math.abs(p.y - y) < view.unit * 0.84) return g;
  }
  return nearest;
}

export function follow(view) {
  view.follow = true;
  view.lens = 23;
  view.angle = 2.23;
  view.tilt = 0.414;
  view.base = view.unit = Math.min(view.height / 12.75, view.width / 10);
}

export function track(game, dt = 0, pose = game.match.sim) {
  const { sim } = game.match;
  const view = game.view;
  let group;
  for (const index of [2, 3, 1, 4, 0, 5, 6, 7]) {
    const g = sim.groups[index];
    if (g.count && game.selected & (1 << index)) {
      group = pose.groups[g.id];
      break;
    }
  }
  if (!group) return;
  const factor = dt > 0 ? 1 - Math.exp(-dt * 7) : 1;
  view.x += (group.x - view.x) * factor;
  view.z += (group.z - 0.74 - view.z) * factor;
}
