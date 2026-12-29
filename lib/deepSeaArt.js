import { ketos } from "./ketos";
import { phantom } from "./phantom";

const { sin, cos, PI } = Math;

// Sparse suspended silt gives the silhouettes a foreground. The closer
// flecks sink faster and catch a little more light before they disappear.
export function silt(ctx, t, width, height) {
  ctx.fillStyle = "#8cbcc9";
  const count = Math.min(360, Math.ceil(width * height / 1650));
  for (let i = 1; i <= count; i++) {
    const depth = (i * .7548777) % 1;
    const x = ((i * .618034) % 1) * width + 14 * sin(.23 * t + i);
    const y = ((i * .4142136) % 1 + (1.7 + depth * 5) * t / height) % 1;
    const radius = .35 + depth ** 4 * 1.2;
    ctx.globalAlpha = (.06 + depth * .12) * sin(PI * y) * (.72 + .28 * sin(t + i));
    ctx.fillRect(x, y * height, radius, radius * 1.4);
  }
  ctx.globalAlpha = 1;
}

function dot(ctx, x, y, radius, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, 2 * PI);
  ctx.fill();
}

// Use the same blue-black cuts and worn bronze edging as the helmet.
// Keep the fine lines in the animal's local coordinates as it turns.
const patina = "#6998986a";
const bronze = "#c7a67570";
function ink(ctx, color = patina, width = .75) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke();
}

// Integrate angles down each arm so bends propagate from the head to the
// tip without stretching. The two hunting tentacles lag behind the arms.
function arms(ctx, t, beat) {
  ctx.lineWidth = .65;
  for (let i = 0; i < 10; i++) {
    const long = i < 2;
    const spread = long ? (i ? .13 : -.07) : (i - 5.5) * .095;
    const length = long ? 232 - i * 22 : 89 + 16 * cos(i * 2);
    ctx.fillStyle = i % 3 ? "#010816" : "#061125";
    ctx.strokeStyle = long || i % 2 ? "#53808864" : "#092235bd";
    ribbon(ctx, -14, spread * 28, length, u => {
      const compression = .76 - .24 * cos(beat - u * 3);
      const bend = .23 * sin(6 * u - t) + .4 * sin(8 * u - t * .89 + i * 2.4);
      return -PI / 2 + .18 * u + (spread + u * bend) * compression;
    }, u => {
      const club = Math.max(0, 1 - Math.abs(u - .928) * 12);
      return long ? 1.3 - .5 * u + 1.5 * club : 3.85 - 3.4 * u;
    });
  }
}

function giantSquid(ctx, t, { length, beat }) {
  ctx.scale(length / 356, length / 356);
  ctx.translate(66, 0);
  arms(ctx, t, beat);

  // Only the dorsal edge catches the light filtering down the trench.
  const shade = ctx.createLinearGradient(0, -21, 0, 18);
  shade.addColorStop(0, "#1d3f57");
  shade.addColorStop(.15, "#0a1c30");
  shade.addColorStop(.37, "#030b1a");
  shade.addColorStop(.87, "#010815");
  shade.addColorStop(1, "#071a2c");
  ctx.fillStyle = shade;
  ctx.beginPath();
  ctx.moveTo(-22, -9);
  ctx.bezierCurveTo(-15, -16, -7, -19, 10, -14);
  ctx.lineTo(23, 9);
  ctx.quadraticCurveTo(-4, 23, -22, 10);
  ctx.fill();
  ink(ctx, "#47747a87");
  dot(ctx, -6, -4, 7, "#010610");
  ctx.beginPath();
  ctx.arc(-6, -4, 7.3, -PI, -.18);
  ink(ctx, bronze, 1.12);
  dot(ctx, -7, -8, 1.35, "#578297");

  // The mantle empties at the start of the jet. Twin fins undulate more
  // slowly, stabilising the animal as it glides between contractions.
  const jet = ((1 + cos(beat)) / 2) ** 3;
  ctx.scale(1 + .03 * jet, 1 - .12 * jet);
  for (const side of [-1, 1]) {
    const crest = side * (33 + 5 * sin(t * 1.7 + side));
    ctx.beginPath();
    ctx.moveTo(51, 0);
    ctx.bezierCurveTo(64, side * 20, 56, crest, 74, crest);
    ctx.bezierCurveTo(86, crest, 102, 6 * side, 110, side);
    ctx.fillStyle = side < 0 ? "#081c30" : "#030e1a";
    ctx.fill();
    ctx.strokeStyle = "#27536c52";
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.beginPath();
    for (let i = 0; i < 14; i++) {
      const u = i / 14;
      ctx.moveTo(51 + u * 40, side * 6);
      ctx.quadraticCurveTo(68 + u * 26, crest * .68, 68 + u * 26, crest * (1 - u * u * .54));
    }
    ink(ctx, patina, .6);
  }
  ctx.beginPath();
  ctx.moveTo(6, -20);
  ctx.bezierCurveTo(32, -16, 51, -23, 82, -11);
  ctx.quadraticCurveTo(104, -3, 110, 0);
  ctx.quadraticCurveTo(74, 24, 6, 19);
  ctx.quadraticCurveTo(15, 0, 6, -20);
  ctx.fillStyle = shade;
  ctx.fill();
  ink(ctx, "#5e8c998c", .92);
  ctx.beginPath();
  for (let i = 0; i < 27; i++) {
    const x = 11 + i * 3.2, y = -18 + .016 * i * i;
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + 6, y * .63, x + 6 + 2 * sin(i), y * .34);
  }
  ink(ctx, "#60989d72");
  ctx.beginPath();
  ctx.moveTo(10, -19);
  ctx.quadraticCurveTo(18, -2, 11, 16);
  ctx.moveTo(21, 5);
  ctx.quadraticCurveTo(54, 8, 94, 1);
  ink(ctx, bronze, .88);
}

// Keep each jaw and torso rigid. Build a moving caudal fin at the narrow
// tail joint, with the trailing rays lagging behind the leading edge.
function caudalFin(ctx, phase, forked) {
  const sway = sin(phase - .8);
  const span = (forked ? 28 : 32) * cos(.83 * sway);
  const tip = (forked ? 5 : 3) * sway;
  const root = forked ? 2.7 : 7;
  const size = forked ? 15 : 19;
  const edge = forked ? span : .8 * span;
  const fin = ctx.createLinearGradient(0, 0, span, 0);
  fin.addColorStop(0, "#151c26");
  fin.addColorStop(.62, "#17303d");
  fin.addColorStop(1, "#42666899");
  ctx.fillStyle = fin;
  ctx.beginPath();
  ctx.moveTo(-2, -root);
  ctx.quadraticCurveTo(span * .26, -root, edge, tip - size);
  if (forked) ctx.quadraticCurveTo(0, tip, edge, tip + size);
  else ctx.bezierCurveTo(span * 1.1, tip - size * .9, span * 1.1, tip + size * .85, edge, tip + size);
  ctx.quadraticCurveTo(span * .28, root, -2, root);
  ctx.fill();
  ink(ctx, bronze, .64);
  ctx.strokeStyle = "#94b7b364";
  ctx.lineWidth = .68;
  ctx.beginPath();
  for (let i = -6; i <= 6; i++) {
    const u = i / 6;
    const reach = forked ? .5 + .5 * u * u : 1 - .2 * u * u;
    ctx.moveTo(0, u * root);
    ctx.quadraticCurveTo(span * .3, u * root + 2 * sin(phase), span * reach, tip + u * size);
  }
  ctx.stroke();
}

function anglerfish(ctx, t, { length, beat }, image) {
  const stroke = 2.94 * t + .9 * sin(beat);
  ctx.scale(-length / 200, length / 200);
  ctx.rotate(.024 * sin(stroke));
  ctx.save();
  ctx.translate(66, -5);
  caudalFin(ctx, stroke, false);
  ctx.restore();
  ctx.drawImage(image, 0, 0, image.width * .83, image.height, -100, -63, 166, 133);

  // Follow the plates around the gill and the underside of the jaw.
  ctx.beginPath();
  for (let i = 0; i < 19; i++) {
    const x = -31 + 2.6 * i, notch = 3 * sin(i * 1.71);
    ctx.moveTo(x, -36 + notch);
    ctx.quadraticCurveTo(x + 16, -4, x + notch - 4, 21 + 9 * cos(i * .7));
    ctx.moveTo(-82 + 2 * i, 21 + notch);
    ctx.quadraticCurveTo(-72 + 2 * i, 35, -55 + 3 * i, 41 + .57 * i + notch);
  }
  ink(ctx, "#70a2ab4c", .75);
  ctx.beginPath();
  ctx.moveTo(-91, 13);
  ctx.bezierCurveTo(-57, 24, -30, 6, -43, -13);
  ctx.quadraticCurveTo(-52, -30, -74, -44);
  ctx.moveTo(-78, -43);
  ctx.quadraticCurveTo(-72, -55, -44, -42);
  ctx.moveTo(-33, -42);
  ctx.quadraticCurveTo(-12, -54, 4, -40);
  ctx.moveTo(1, 1);
  ctx.quadraticCurveTo(12, -6, 21, -6);
  ink(ctx, bronze, 1.16);
  dot(ctx, -42, -34, 3.4, "#041322");
  ink(ctx, bronze, .84);
  dot(ctx, -43, -35, .94, "#9ac3c2");

  // The spine flexes in the current. Its tip drifts back on the power
  // stroke, casting a faint, cold pool of light across the upper jaw.
  const x = -108 + 6 * cos(beat - .8) + 2 * sin(stroke);
  const y = -54 + 7 * sin(beat - .8) + 1.8 * cos(stroke);
  ctx.beginPath();
  ctx.moveTo(-36, -40);
  ctx.bezierCurveTo(-39, -107 + 5 * sin(beat), x - 7, -103, x, y);
  ctx.lineWidth = 1.65;
  ctx.strokeStyle = "#638091";
  ctx.stroke();
  const light = ctx.createRadialGradient(x, y, 0, x, y, 58);
  light.addColorStop(0, "#c4ffff");
  light.addColorStop(.09, "#67f6ffac");
  light.addColorStop(.27, "#3eeaff4f");
  light.addColorStop(.62, "#19bced19");
  light.addColorStop(1, "#129fe000");
  ctx.globalAlpha *= .86 + .12 * sin(t * 1.36) + .02 * sin(t * 4);
  dot(ctx, x, y, 58, light);
  dot(ctx, x, y, 3.4, "#e5ffff");
}

function viperfish(ctx, t, { length, beat }, image) {
  const stroke = 6.1 * t + 1.4 * sin(beat);
  ctx.scale(-length / 200, length / 200);
  ctx.rotate(.03 * sin(stroke));
  ctx.save();
  ctx.translate(72, 0);
  caudalFin(ctx, stroke, true);
  ctx.restore();
  ctx.drawImage(image, 0, 0, image.width * .86, image.height, -100, -38, 172, 67);
  ctx.beginPath();
  for (let i = 0; i < 28; i++) {
    const x = -63 + 4 * i;
    const y = -9 + .33 * i;
    ctx.moveTo(x, y + 1);
    ctx.quadraticCurveTo(x + 6, y + 4 - .08 * i, x + 1, 4 - .08 * i);
  }
  ink(ctx, "#7aafae5a");
  ctx.beginPath();
  ctx.moveTo(-95, 11);
  ctx.quadraticCurveTo(-66, 9, -76, -10);
  ctx.quadraticCurveTo(-4, -7, 36, 0);
  ctx.moveTo(-37, -10);
  ctx.quadraticCurveTo(-22, -30, -3, -36);
  ink(ctx, bronze, 1.04);
  ctx.globalAlpha *= .61 + .36 * sin(beat * .62);
  for (let i = 0; i < 23; i++) {
    dot(ctx, -52 + i * 5.1, 5.4 - .0095 * i * i, i % 3 ? .62 : .87, "#6cdae2");
  }
}

// Trace both edges around a spine of fixed-length segments. A single
// translucent fill avoids seams where successive bends overlap.
const segments = 40;
const farEdge = new Float32Array((segments + 1) * 2);
function ribbon(ctx, x, y, length, turn, radius) {
  const step = length / segments;
  ctx.beginPath();
  for (let i = 0; i <= segments; i++) {
    const u = i / segments;
    const angle = turn(u);
    const dx = sin(angle), dy = cos(angle);
    if (i) {
      x += step * dx;
      y += step * dy;
    }
    const r = radius(u);
    ctx.lineTo(x - r * dy, y + r * dx);
    farEdge[i * 2] = x + r * dy;
    farEdge[i * 2 + 1] = y - r * dx;
  }
  for (let i = segments; i >= 0; i--) ctx.lineTo(farEdge[i * 2], farEdge[i * 2 + 1]);
  ctx.fill();
  ctx.stroke();
  return { x, y, edge: farEdge };
}

function gulper(ctx, t, { length, beat }) {
  ctx.scale(length / 260, length / 260);
  ctx.lineWidth = .74;
  ctx.strokeStyle = "#345262bc";
  ctx.fillStyle = "#020613";
  const tip = ribbon(ctx, 61, 1, 190,
    u => -PI / 2 + (.06 + .88 * u) * sin(9 * u - beat) + .15 * sin(4 * u - t),
    u => 10.6 * (1 - u) ** 2.4 + .71);
  // Pick up the individual rays along the eel's flexing lower fin.
  ctx.beginPath();
  for (let i = 0; i < segments - 2; i++) {
    const x = tip.edge[2 * i], y = tip.edge[2 * i + 1];
    const h = (1 - i / segments) ** 2;
    ctx.moveTo(x, y);
    ctx.lineTo(x + 4 * h, y - 9 * h);
  }
  ink(ctx, patina);
  dot(ctx, tip.x, tip.y, 4, "#f9826526");
  dot(ctx, tip.x, tip.y, 1.52, "#e08674");

  // The lower jaw opens slowly, unfurling a much deeper throat pouch.
  const gape = 17 + 7 * sin(.86 * t) + 3 * cos(beat);
  const pouch = ctx.createLinearGradient(0, -17, 0, 36);
  pouch.addColorStop(0, "#294452");
  pouch.addColorStop(.21, "#0a0e1e");
  pouch.addColorStop(.56, "#020613");
  pouch.addColorStop(1, "#1c2b33");
  ctx.fillStyle = pouch;
  ctx.beginPath();
  ctx.moveTo(59, -10);
  ctx.bezierCurveTo(80, -14, 89, -11, 112, -19);
  ctx.quadraticCurveTo(121, -21, 127, -17);
  ctx.quadraticCurveTo(114, -11, 69, -4);
  ctx.quadraticCurveTo(94, gape, 126, gape - 6);
  ctx.bezierCurveTo(117, gape + 18, 77, gape + 19, 59, 12);
  ctx.fill();
  ink(ctx, "#4a7783ac");
  ctx.beginPath();
  for (let i = 0; i < 14; i++) {
    const u = i / 14;
    ctx.moveTo(65 + 47 * u, 1 + u * (gape - 2));
    ctx.quadraticCurveTo(72 + 39 * u, gape + 9, 94 + 23 * u, gape + 9 - 4 * u);
  }
  ink(ctx, patina, .58);
  ctx.beginPath();
  ctx.moveTo(123, -17);
  ctx.quadraticCurveTo(113, -12, 66, -5);
  ctx.quadraticCurveTo(96, gape + 3, 126, gape - 6);
  ink(ctx, bronze, 1.02);
  ctx.beginPath();
  for (let i = 0; i < 18; i++) {
    const x = 83 + 2.2 * i, y = -6 - i * .46;
    ctx.moveTo(x, y);
    ctx.lineTo(x - .7, y + 1.7 + sin(i * 5));
  }
  ink(ctx, "#a3c0baaa", .75);
  dot(ctx, 114, -16, 2, "#030716");
  dot(ctx, 114, -16.5, .93, "#b6c2bb");
}

function sixgill(ctx, t, { length, beat }) {
  ctx.scale(length / 300, length / 300);
  // A long upper tail lobe swings behind the much slower trunk. Keep the
  // back almost unlit, with just one dorsal fin well aft of the gills.
  const root = -100 + 12 * sin(beat) ** 2;
  const rise = 5 * sin(beat);
  const tip = root - 47 * cos(.91 * sin(beat - .93));
  const shade = ctx.createLinearGradient(0, -40, 0, 24);
  shade.addColorStop(0, "#08172a");
  shade.addColorStop(.22, "#163649");
  shade.addColorStop(.33, "#0c1f2e");
  shade.addColorStop(.62, "#020815");
  shade.addColorStop(1, "#132438");
  ctx.beginPath();
  ctx.moveTo(149, 1);
  ctx.bezierCurveTo(139, -25, 56, -33, -11, -20);
  ctx.bezierCurveTo(-22, -20, -33, -38, -49, -36);
  ctx.quadraticCurveTo(-39, -24, -40, -17);
  ctx.quadraticCurveTo(-67, -8, root, rise - 7);
  ctx.quadraticCurveTo(root - 10, rise - 28, tip, rise - 51);
  ctx.quadraticCurveTo(tip + 13, rise - 31, tip + 11, rise - 30);
  ctx.quadraticCurveTo(root - 23, rise - 24, root - 13, rise);
  ctx.quadraticCurveTo(root - 15, rise + 11, root - 27, rise + 23);
  ctx.quadraticCurveTo(root - 9, rise + 16, root, rise + 6);
  ctx.lineTo(-65, 9);
  ctx.lineTo(-70, 16);
  ctx.lineTo(-49, 10);
  ctx.bezierCurveTo(12, 15, 65, 37, 131, 12);
  ctx.lineTo(127, 8);
  ctx.quadraticCurveTo(149, 7, 149, 1);
  ctx.fillStyle = shade;
  ctx.fill();
  ink(ctx, "#42647685");

  // Curved cuts follow the high back, breaking up near the gills.
  ctx.beginPath();
  for (let i = 0; i < 55; i++) {
    const x = -38 + i * 3.1;
    const y = -22 + .00145 * (x - 48) ** 2;
    ctx.moveTo(x, y + 2 * sin(i));
    ctx.quadraticCurveTo(x + 4, y + 5, x + 5, y * .45 + 1.7 * cos(i * .7));
  }
  for (let i = 0; i < 7; i++) {
    ctx.moveTo(root - i * 2, rise - 1);
    ctx.quadraticCurveTo(root - 14 - i * 2, rise - 26, tip + 8, rise - 42 + 1.5 * i);
    ctx.moveTo(-40 + i * 3, -18);
    ctx.lineTo(-45 + i * 2, -33 + .43 * i);
  }
  ink(ctx, "#63879276", .68);
  ctx.beginPath();
  ctx.moveTo(root, rise - 2);
  ctx.bezierCurveTo(-49, -3, 1, -16, 62, -7);
  ctx.moveTo(101, 6);
  ctx.quadraticCurveTo(119, 8, 131, 9);
  ink(ctx, bronze);

  ctx.fillStyle = "#020916";
  const reach = 41 + 4 * sin(.9 * t);
  ctx.beginPath();
  ctx.moveTo(65, 4);
  ctx.bezierCurveTo(38, 4, 32, 26, -1, reach);
  ctx.quadraticCurveTo(41, 30, 65, 12);
  ctx.fill();
  ink(ctx, "#324f5d9e");
  ctx.beginPath();
  for (let i = 0; i < 7; i++) {
    ctx.moveTo(58 - 1.8 * i, 8 + i);
    ctx.quadraticCurveTo(28, 18 + i * 1.5, 6 + 3 * i, reach - 3 - i);
  }
  ink(ctx, "#537b8154", .6);
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const x = 71 + 3.5 * i;
    ctx.moveTo(x, -6 - .7 * i);
    ctx.quadraticCurveTo(x - 3, 1, x + i * .36, 8 + .44 * i);
  }
  ink(ctx, "#638486b5", 1);
  dot(ctx, 125, -6, 1.6, "#b09b71");
}

export const creatures = { ketos, sixgill, squid: giantSquid, gulper, phantom, viperfish, anglerfish };
