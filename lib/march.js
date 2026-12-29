// A tracking shot. World coordinates are measured in hundredths of a
// soldier's height. One stride is two steps, from heel strike to heel strike.
const STRIDE = 44;
const HORSE_STRIDE = 68;
const PERIOD = 1.38;
export const OPENING_MS = 2500;
const TAU = 2 * Math.PI;
const INK = "#12366b";
const BLUE = "#426699";
const IVORY = "#ffeece";

function buffer(width, height) {
  const surface = document.createElement("canvas");
  surface.width = width;
  surface.height = height;
  return surface.getContext("2d");
}

// The blades and hooves reuse the same outlines at every angle.
const outlines = new Map();
function shape(ctx, path, color) {
  if (!outlines.has(path)) outlines.set(path, new Path2D(path));
  ctx.fillStyle = color;
  ctx.fill(outlines.get(path));
}

function line(ctx, x1, y1, x2, y2, width, color) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

function oval(ctx, x, y, rx, ry, fill) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, TAU);
  ctx.fill();
}

// The planted foot travels exactly as far as the ground. Ease into and
// out of the return stroke at that same velocity, lifting the heel first.
function step(phase, stride) {
  const stance = .6;
  const t = phase % 1;
  if (t < stance) return [(stance / 2 - t) * stride, 0, 0];
  const u = (t - stance) / (1 - stance);
  const swing = u * u * (3 - 2 * u);
  return [
    (swing - u * (1 - stance) - stance / 2) * stride,
    Math.sin(Math.PI * u),
    Math.sin(TAU * u),
  ];
}

// Solve the two limb segments from their hip and ankle, bending the
// knee forward. The horse's rear hock bends in the opposite direction.
function joint(x, y, endX, endY, upper, lower, bend = 1) {
  const dx = endX - x, dy = endY - y;
  const d2 = dx * dx + dy * dy;
  const along = (d2 + upper * upper - lower * lower) / (2 * d2);
  const across = bend * Math.sqrt(Math.max(0, upper * upper / d2 - along * along));
  return [x + dx * along + dy * across, y + dy * along - dx * across];
}

function leg(ctx, phase, rise, near) {
  const [x, lift, toe] = step(phase, STRIDE);
  const y = -3 - lift * 3.2;
  const hip = -41.15 + rise;
  const [kx, ky] = joint(0, hip, x, y, 19.8, 21.3);
  ctx.lineCap = "round";
  line(ctx, 0, hip, kx, ky, 11, INK);
  line(ctx, kx, ky, x, y, 7, INK);
  line(ctx, kx, ky, (x + kx) / 2, (y + ky) / 2, 9.4, INK);
  line(ctx, -1, hip, kx, ky, 7.5, near ? "#d9cfbd" : BLUE);
  line(ctx, kx, ky, x, y, 4.5, near ? BLUE : "#244d86");
  if (near) {
    line(ctx, kx + 1, ky, x + 1.2, y - 2, 1.8, IVORY);
    oval(ctx, kx, ky, 5, 4.5, INK);
    oval(ctx, kx + 1, ky - .6, 2.5, 1.6, "#bdc6c7");
  }
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(toe * .10 + lift * .045);
  shape(ctx, "M-4-3H3Q5 0 12 0L14 3H-4Z", INK);
  if (near) line(ctx, -1, -.7, 9, 1, 1.3, IVORY);
  ctx.restore();
}

function bob(t) {
  return .62 * Math.cos(2 * TAU * (t - .05));
}

// Bake just one stride into a small atlas. All files share these poses,
// so neither the illustration nor the leg rig is rebuilt on every frame.
const FRAMES = 36;
const TILE = 224;
const SPACING = 56;
const MAX_RANKS = 11;
const MAX_FILES = 4;
export function makeInfantry(image) {
  const ctx = buffer(TILE * 6, TILE * 6);
  const tunic = new Path2D("M0 0H233V163H144L127 159L106 170L78 165L52 155H0Z");
  for (let i = 0; i < FRAMES; i++) {
    const t = i / FRAMES;
    const rise = bob(t);
    ctx.setTransform(2, 0, 0, 2, (i % 6) * TILE + 100, Math.floor(i / 6) * TILE + 208);
    oval(ctx, -7, 0, 37, 2.4, "#14387040");
    leg(ctx, t + .5, rise, false);
    leg(ctx, t, rise, true);
    ctx.save();
    ctx.translate(-41, -100 + rise);
    ctx.scale(100 / 256, 100 / 256);
    ctx.clip(tunic);
    ctx.drawImage(image, 0, 0, 233, 256);
    ctx.restore();
  }
  return ctx.canvas;
}

export function pike(ctx, x, y, angle, reach) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-angle);
  line(ctx, -21, 0, reach - 9, 0, 2.1, INK);
  line(ctx, -21, -.7, reach - 9, -.7, .7, "#91a5ba");
  ctx.translate(reach, 0);
  shape(ctx, "M0 0L-13 3L-19 0L-13-3Z", INK);
  shape(ctx, "M-3 0L-15-.3L-13-2Z", "#becbd3");
  ctx.restore();
}

// The leading rank is on the right. Measure penetration into the formation
// in rank spacings, using the same projection as the soldiers' feet.
const SWEEP = 3.6;
function commandDepth(x, y, ranks, narrow) {
  const front = (ranks - 1) * SPACING;
  if (y > 20 || y < -258 || x < -74 || x > front + (narrow ? 95 : 132)) return 0;
  return SWEEP + Math.min(ranks - 1, Math.max(0, (front + 18 - x) / SPACING));
}

function pikeAngle(order, file, ranks, depth) {
  // Each soldier takes a fraction of a stride to level the shaft. The next
  // rank starts before he finishes, with a slight delay across the files.
  const t = Math.max(0, Math.min(1, (depth - order - file * .1) / SWEEP));
  const lowered = t * t * (3 - 2 * t);
  const carry = 83 - file * .45;
  // Only the front ranks project level blades. Those behind fan upwards.
  const level = ranks === 7 ? 2 : 3;
  const slope = Math.max(0, (order - level) / (ranks - 1 - level));
  const brace = 65 * Math.pow(slope, .75);
  return (carry + (brace - carry) * lowered) * Math.PI / 180;
}

// Critically damp each shaft around the soldier's grip. Keep its angular
// velocity when the pointer reverses, even halfway through a sweep.
const RESPONSE = 17;
function turnPike(pose, target, dt, decay) {
  const offset = pose.angle - target;
  if (!dt || (Math.abs(offset) < .0005 && Math.abs(pose.velocity) < .01)) {
    pose.velocity = 0;
    pose.angle = target;
    return;
  }
  const drift = (pose.velocity + RESPONSE * offset) * dt;
  pose.angle = target + (offset + drift) * decay;
  pose.velocity = (pose.velocity - RESPONSE * drift) * decay;
}

export function footSoldier(ctx, atlas, phase, x, y) {
  const pose = Math.floor((phase % 1) * FRAMES);
  ctx.drawImage(atlas, pose % 6 * TILE, Math.floor(pose / 6) * TILE, TILE, TILE,
    x - 50, y - 104, 112, 112);
  return pose;
}

function battalion(ctx, atlas, time, narrow, glint, ranks, unit, dt) {
  const rows = narrow ? 3 : MAX_FILES;
  const reach = narrow ? 154 : 162;
  const decay = Math.exp(-RESPONSE * dt);
  let moving = false;
  for (let file = rows - 1; file >= 0; file--) {
    const offset = time + file * .065;
    const left = -file * 10;
    const ground = -file * (narrow ? 15 : 11);
    // A heel leaves its mark at the end of contact. The next footfall
    // is half a stride away, even as the marks fade behind the unit.
    for (let age = (offset + .4) % .5; age < 1.6; age += .5) {
      const x = left - (age + .3) * STRIDE;
      oval(ctx, x, ground, 9, 1.6, `rgba(107,73,50,${.24 - age * .15})`);
    }
    // Keep the grip attached to the hand through the walking cycle.
    for (let rank = 0; rank < ranks; rank++) {
      const t = offset + rank * .013;
      const height = ground - 51 + bob(t);
      const tilt = .007 * Math.sin(TAU * t);
      const order = ranks - 1 - rank;
      const target = pikeAngle(order, file, ranks, unit.depth);
      const pose = unit.pikes[file * MAX_RANKS + order];
      turnPike(pose, target, dt, decay);
      const angle = pose.angle;
      if (angle !== target) moving = true;
      // In profile, a level shaft hides the shorter projections behind it.
      const visible = order === 0 ? 1 : Math.min(1, angle / .08);
      ctx.globalAlpha = visible * (1 - file * .105);
      pike(ctx, left + rank * SPACING, height, angle + tilt, reach);
    }
    ctx.globalAlpha = 1;
    for (let rank = 0; rank < ranks; rank++) {
      const pose = footSoldier(ctx, atlas, offset + rank * .013, left + rank * SPACING, ground);
      // A reflection travels along the front shields as the light changes.
      if (file === 0 && Math.abs(glint - rank) < 4) {
        const x = rank * SPACING + 20;
        const y = -55 + bob(pose / FRAMES);
        ctx.globalAlpha = Math.exp(-.29 * (glint - rank) ** 2);
        oval(ctx, x, y, 26, 25, "#ffb24755");
        oval(ctx, x, y, 18, 18, "#ffab4066");
        oval(ctx, x, y, 9, 9, "#ffcc78");
        oval(ctx, x, y, 5, 5, "#fff7d3");
        ctx.globalAlpha = 1;
      }
    }
  }
  return moving;
}

// Four-beat walk. The hind foot precedes the forefoot on the same side.
function horseLeg(ctx, t, rear, near, rise) {
  const hip = rear ? -36 : 38;
  const [dx, lift, toe] = step(t, HORSE_STRIDE);
  const x = hip + dx, y = -5 - lift * 4.8;
  const top = -55 + rise;
  const [kx, ky] = joint(hip, top, x, y, 27.75, 26.75, rear ? -1 : 1);
  const color = near ? INK : "#284976";
  ctx.lineCap = "round";
  line(ctx, hip, top, kx, ky, 9, color);
  line(ctx, hip, top, .55 * kx + .45 * hip, .55 * ky + .45 * top, 14, color);
  line(ctx, kx, ky, x - 1, y - 4, 6, color);
  line(ctx, x - 1, y - 4, x, y, 7, color);
  if (near) {
    line(ctx, hip, top, kx, ky, 5.5, BLUE);
    line(ctx, hip + 3, top, kx + 2, ky, 1.4, IVORY);
    line(ctx, kx + 1, ky, x + .3, y - 3, 2, "#aabdd2");
  }
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(.16 * toe + .09 * lift);
  shape(ctx, "M-3-3L3-2L8 5H-4Z", color);
  line(ctx, -2, .4, 4, .2, 1.2, "#95aec9");
  ctx.restore();
}

// Keep the saddle and rider on the same rigid body. Cut at the hip and
// shoulder so the four independent limbs meet the engraved silhouette.
let saddle;
export function cavalry(ctx, rider, distance) {
  const t = distance / HORSE_STRIDE;
  const rise = bob(t) * 1.15;
  oval(ctx, -14, -1, 77, 3, "#0d2f6850");
  horseLeg(ctx, t + .5, true, false, rise);
  horseLeg(ctx, t + .25, false, false, rise);
  horseLeg(ctx, t, true, true, rise);
  horseLeg(ctx, t + .75, false, true, rise);
  ctx.save();
  ctx.translate(-118, -148 + rise);
  ctx.scale(.48, .48);
  saddle ??= new Path2D("M0 0H480V193H353Q346 208 336 213L314 215L300 214V227H254V216L211 208L191 204L170 216L148 219L134 208L122 211V245H0Z");
  ctx.clip(saddle);
  ctx.drawImage(rider, 0, 0);
  ctx.restore();
}

// Bake the paper grain, etched wind marks and pebble clusters once.
function makeSand() {
  const ctx = buffer(3000, 290);
  let seed = 917;
  function random() {
    seed = seed * 16807 % 2147483647;
    return seed / 2147483647;
  }
  const grain = ctx.createImageData(ctx.canvas.width, ctx.canvas.height);
  // Transparent ink lets the warm paper and moonlight show through.
  for (let i = 0; i < grain.data.length; i += 4) {
    grain.data[i] = 100;
    grain.data[i + 1] = 70;
    grain.data[i + 2] = 54;
    grain.data[i + 3] = random() * 11;
  }
  ctx.putImageData(grain, 0, 0);
  // Broken, curving rows of grains like the stippling on the rocky shore.
  for (let i = 0; i < 230; i++) {
    const x = random() * grain.width, y = random() * grain.height;
    const length = 28 + random() * 132, phase = random() * TAU;
    ctx.globalAlpha = (.35 + .65 * y / grain.height) * (.4 + random() * .6);
    for (let dx = 0; dx < length; dx += 2 + random() * 5) {
      const px = (x + dx) % grain.width;
      const py = y + 4 * Math.sin(phase + dx * .033) + (random() - .5) * 4;
      const size = .55 + random() * 1.55;
      oval(ctx, px, py, size * 1.55, size * .7, random() < .4 ? "#fff9e59c" : "#354b73a0");
    }
  }
  ctx.globalAlpha = 1;
  for (let i = 0; i < 92; i++) {
    const x = 16 + random() * (grain.width - 32), y = 6 + random() * (grain.height - 12);
    const size = random() * 4 + 1;
    oval(ctx, x - size * 1.3, y + .6, size * 2.1, .9, "#33476e37");
    oval(ctx, x, y, size, size * .54, "#535f7782");
    oval(ctx, x + size * .35, y - size * .31, size * .65, size * .3, "#fff6dccc");
  }
  for (const [x, y] of [[82, 270], [572, 62], [944, 183], [1340, 252], [1750, 157], [2120, 44], [2635, 229]]) {
    for (let i = 0; i < 6; i++) {
      const px = x + random() * 52, py = y + random() * 4;
      const radius = random() * 6 + 1;
      oval(ctx, px - radius, py, 2 * radius, 1, "#79563860");
      oval(ctx, px, py - 1, radius, .55 * radius, "#72798e");
      oval(ctx, px + radius * .25, py - radius * .44, .8 * radius, .3 * radius, "#ffebcd");
    }
  }
  return ctx.canvas;
}

function sand(ctx, tile, w, h, distance, top = 0, bottom = 1) {
  for (let x = -(distance % tile.width); x < w; x += tile.width) {
    ctx.drawImage(tile, 0, top * tile.height, tile.width, (bottom - top) * tile.height,
      x, top * h, tile.width, (bottom - top) * h);
  }
}

export function createMarch(canvas, image, rider, foreground) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  const shore = foreground.getContext("2d");
  const atlas = makeInfantry(image);
  const grains = makeSand();
  const units = Array.from({ length: 3 }, () => ({
    depth: 0,
    pikes: Array.from({ length: MAX_FILES * MAX_RANKS }, () => ({ angle: 0, velocity: 0 })),
  }));
  let moving = false;

  function draw(seconds, nightAge, pointer, dt, order, opening, visible) {
    const { width, height } = canvas;
    const narrow = width / height < 6;
    const scale = narrow ? width / 1940 : Math.min(width / 2990, height / 274);
    const w = width / scale, h = height / scale;
    // Two extra strides and one stride of camera lag bring the ranks in.
    // The planted foot and the sand must always move the same distance.
    const approach = 3 * STRIDE;
    const advance = approach * opening * opening * (3 - 2 * opening);
    const behind = approach - advance;
    const walk = seconds / PERIOD * STRIDE + advance * 2 / 3;
    const distance = walk + behind;
    const time = walk / STRIDE;
    // One camera pan follows the boots across both canvases. Offset the
    // second impression by half a tile so the same stones never line up.
    // Paint both on resize or pause even if one has just left the viewport.
    if (shore && (!dt || visible.has(foreground))) {
      shore.setTransform(scale, 0, 0, 1, 0, 0);
      shore.clearRect(0, 0, w, foreground.height);
      sand(shore, grains, w, foreground.height, distance + grains.width / 2);
    }
    if (dt && !visible.has(canvas)) return distance / h;
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.imageSmoothingQuality = "medium";
    ctx.clearRect(0, 0, w, h);
    // Stagger the three units down the deeper beach in portrait layouts.
    const slope = narrow ? (h - 294) / 2 : 0;
    const baseline = h - (narrow ? 33 : 17);
    const ranks = narrow ? 7 : MAX_RANKS;
    moving = false;
    for (let i = 0; i < units.length; i++) {
      const unit = units[i];
      // Share extra beach width between the units on panoramic displays.
      const x = (narrow ? 65 + i * 587 : 90 + i * (914 + (w - 2990) / 3)) - behind;
      const y = baseline - (2 - i) * slope;
      const delay = (2 - i) * .15;
      const depth = pointer ? commandDepth(pointer.x * w - x, pointer.y * h - y, ranks, narrow) : 0;
      // A signal starts at the rider and passes from the leading unit to the rear.
      if (order.age >= delay) unit.braced = order.braced;
      const target = unit.braced ? ranks - 1 + SWEEP : depth;
      // Pass the order down the line independently of each pike's swing.
      const delta = target - unit.depth;
      unit.depth = dt ? unit.depth + Math.max(-36 * dt, Math.min(28 * dt, delta)) : target;
      ctx.save();
      ctx.translate(x, y);
      const glint = order.age < 1.3 ? (1 - (order.age - delay - .12) * 1.9) * ranks :
        opening < 1 ? ((opening - .35) * 6 - i) * ranks : ((nightAge - .25) * 2.5 - i) * ranks;
      const turning = battalion(ctx, atlas, time + i * .19, narrow, glint, ranks, unit, dt);
      if (turning || unit.depth !== target) moving = true;
      ctx.restore();
    }
    ctx.save();
    ctx.translate(w * (narrow ? .94 : .949) - behind, baseline - 4);
    cavalry(ctx, rider, walk);
    ctx.restore();
    // Reveal the ranks in a single pass, so overlapping shields and pikes
    // stay opaque relative to one another as they emerge from the haze.
    if (opening < .64) {
      const edge = (opening - .1) / .54 * 1.55 * w;
      const light = ctx.createLinearGradient(edge - .55 * w, 0, edge, 0);
      light.addColorStop(0, "black");
      light.addColorStop(1, "transparent");
      ctx.globalCompositeOperation = "destination-in";
      ctx.fillStyle = light;
      ctx.fillRect(0, 0, w, h);
    }
    // The translucent grain sits behind the march and picks up the sky tint.
    ctx.globalCompositeOperation = "destination-over";
    ctx.globalAlpha = .5;
    sand(ctx, grains, w, h, distance * .56, 0, .43);
    sand(ctx, grains, w, h, distance, .43, 1);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
    // Travel is expressed in beach heights, independent of screen density.
    return distance / h;
  }
  return { draw, get moving() { return moving; } };
}
