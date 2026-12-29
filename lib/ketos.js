// A kētos in profile, with the swept ears, long muzzle and crescent
// tail of Greek sea monsters. Cache the rigid parts on first paint.
function profile() {
  const rays = new Path2D();
  for (let i = -6; i <= 6; i++) {
    const u = i / 6;
    rays.moveTo(-3, u * 3);
    rays.quadraticCurveTo(-17, u * 10, -24 - 14 * u * u, u * 26 - 4 * u * u);
  }
  return {
    head: new Path2D(`
      M-13 -9 Q-4 -16 10 -19 Q-10 -20 -31 -39 Q-14 -30 3 -32
      Q12 -32 18 -24 L14 -32 L28 -22 L31 -25 L34 -20 Q40 -22 46 -13
      L54 -10 L57 -11 Q69 -7 74 -13 Q81 -16 84 -10 L81 -5 L82 -2
      Q73 1 62 -2 Q52 -3 32 4 Q47 8 62 6 L79 7 Q74 14 57 14
      L49 18 L52 14 Q38 13 26 17 Q13 21 1 16 Q-7 12 -14 15`),
    brow: new Path2D(`
      M-21 -34 Q-4 -23 7 -26 L17 -21 M-9 -30 Q6 -30 12 -25
      M-4 -16 L17 -18 Q27 -14 34 -16 Q39 -16 44 -12 Q30 -17 23 -7
      M39 -8 L48 -9 Q64 -5 77 -9 L73 -6 M64 -5 L70 -4 M55 -6 L58 -5
      M-3 -11 Q7 -6 17 -11 Q7 -4 10 8 M8 -3 Q4 4 5 10 M3 -4 L-1 5
      M29 -7 Q30 -3 37 -5 L47 -6 Q21 -3 15 9 L23 8 M28 4 Q47 11 75 9`),
    cheek: new Path2D(`
      M-9 -9 Q0 -5 -5 8 M-6 -10 Q3 -5 -2 10 M-3 -10 Q5 -4 1 10
      M-1 -9 Q8 -6 3 11 M19 -10 Q12 -4 12 6 M21 -9 Q16 -3 14 4
      M24 -8 Q21 -4 18 1 M16 13 Q34 8 43 11 M26 14 Q40 11 49 12
      M-12 -31 L9 -27 M-7 -27 L9 -24 M14 -16 Q24 -18 27 -16`),
    teeth: new Path2D(`
      M39 2 L39 4 L41 1 M44 1 L43 5 L46 0 M48 0 L48 3 L50 -1
      M53 -1 Q54 2 52 5 L56 -2 M58 -1 L58 2 L60 -2 M62 -2 L63 3 L65 -1
      M68 -1 L67 3 L70 -1 M73 -1 Q74 2 72 7 Q76 4 76 -1 M78 -1 L79 2 L80 -2
      M47 7 L49 4 L50 7 M56 7 L57 1 L58 7 M62 6 L63 4 L64 7 M69 7 L70 2 L71 7`),
    flipper: new Path2D(`
      M6 5 C-2 24 -31 35 -53 40 L-45 33 L-53 36 L-41 29 L-46 29
      Q-37 25 -33 18 Q-27 6 -7 2`),
    veins: new Path2D(`
      M2 4 Q-21 13 -30 29 M-6 7 Q-21 12 -36 29 M-5 10 Q-20 23 -42 35
      M-13 10 L-26 16 M1 9 Q-10 23 -33 31`),
    rays,
    tail: new Path2D(`
      M3 -3 C-15 -5 -17 -32 -46 -35 Q-37 -31 -33 -24 L-37 -26
      Q-29 -19 -28 -13 L-32 -15 Q-17 3 -34 19 L-31 17 L-43 26
      C-19 25 -12 6 3 3`),
  };
}

let parts;
const segments = 84;
const highlights = [[.3, "#061020"], [.68, "#0a1a2c"], [.88, "#102639"]];
// Only the joint positions and normals change as the creature swims.
const spine = Array.from({ length: segments + 1 }, (_, i) => {
  const u = i / segments;
  return {
    rest: .46 * Math.cos(11 * u) * (1 - u) ** 2,
    swing: .12 + .85 * u,
    phase: 1.9 - 12 * u,
    radius: 3 + (11 + 16 * Math.sin(Math.min(1, u * 1.75) * Math.PI) ** 2) * (1 - u),
    crest: 1.34 + 1.18 * Math.exp(-i / 8) + .13 * Math.sin(2 * i),
    scales: .84 + .04 * Math.sin(2 * i),
  };
});

// Pass one slow bend from the shoulders down to the tail. Fixed-length
// joints keep the body from stretching as the tail folds back on itself.
function flex(beat) {
  let x = 133, y = 1;
  for (let i = 0; i <= segments; i++) {
    const p = spine[i];
    p.angle = p.rest + p.swing * Math.sin(beat + p.phase);
    const dx = Math.cos(p.angle), dy = Math.sin(p.angle);
    if (i) {
      x -= dx * 360 / segments;
      y += dy * 360 / segments;
    }
    p.x = x;
    p.y = y;
    p.nx = -dy * p.radius;
    p.ny = -dx * p.radius;
  }
}

function edge(ctx, scale, backward = false) {
  for (let i = 0; i <= segments; i++) {
    const p = spine[backward ? segments - i : i];
    ctx.lineTo(p.x + p.nx * scale, p.y + p.ny * scale);
  }
}

function body(ctx) {
  // Each spine sweeps aft from the moving dorsal edge.
  ctx.beginPath();
  for (let i = 0; i < segments - 4; i += 2) {
    const a = spine[i], b = spine[i + 2];
    const h = a.crest;
    ctx.moveTo(a.x + a.nx * .86, a.y + a.ny * .86);
    ctx.quadraticCurveTo(a.x + a.nx * 1.16, a.y + a.ny * 1.16,
      b.x + b.nx * h + b.ny * .44, b.y + b.ny * h - b.nx * .44);
    ctx.quadraticCurveTo(b.x + b.nx * 1.08, b.y + b.ny * 1.08, b.x + b.nx * .86, b.y + b.ny * .86);
  }
  ctx.fillStyle = "#0b1927";
  ctx.fill();
  ctx.strokeStyle = "#2e5d745e";
  ctx.stroke();

  ctx.beginPath();
  edge(ctx, 1);
  edge(ctx, -1, true);
  ctx.fillStyle = "#010713";
  ctx.fill();
  ctx.strokeStyle = "#14344a8a";
  ctx.stroke();
  // A sliver of light picks out the ridges, fading into the flank.
  for (const [lip, shade] of highlights) {
    ctx.beginPath();
    edge(ctx, 1);
    edge(ctx, lip, true);
    ctx.fillStyle = shade;
    ctx.fill();
  }
  ctx.beginPath();
  for (let i = 1; i < segments; i++) {
    const a = spine[i - 1], b = spine[i];
    for (let row = 0; row < 3; row++) {
      const k = b.scales - row * .29;
      ctx.moveTo(a.x + a.nx * k, a.y + a.ny * k);
      ctx.quadraticCurveTo(b.x + b.nx * (k - .53), b.y + b.ny * (k - .53), b.x + b.nx * k, b.y + b.ny * k);
    }
  }
  ctx.strokeStyle = "#38749247";
  ctx.stroke();

  // Overlapping plates below the lateral line turn with the spine.
  ctx.beginPath();
  for (let i = 1; i < segments - 1; i++) {
    const a = spine[i], b = spine[i + 1];
    ctx.moveTo(a.x - .22 * a.nx, a.y - .22 * a.ny);
    ctx.quadraticCurveTo(b.x - .58 * b.nx, b.y - .58 * b.ny,
      a.x - .91 * a.nx, a.y - .91 * a.ny);
  }
  ctx.strokeStyle = "#507b7e3f";
  ctx.stroke();
  ctx.beginPath();
  edge(ctx, -.14);
  ctx.strokeStyle = "#ad92644a";
  ctx.stroke();
}

function paddle(ctx, beat, far) {
  const root = spine[far ? 11 : 16];
  ctx.save();
  ctx.translate(root.x, root.y + 6);
  ctx.rotate((far ? .43 : 0) + .2 * Math.sin(beat - 1.5));
  ctx.scale(1, .86 + .14 * Math.cos(beat - 2));
  ctx.fillStyle = "#020917";
  ctx.strokeStyle = "#16344aa6";
  ctx.fill(parts.flipper);
  ctx.stroke(parts.flipper);
  ctx.strokeStyle = "#2857736e";
  ctx.stroke(parts.veins);
  ctx.restore();
}

export function ketos(ctx, t, { length, beat }) {
  parts ??= profile();
  flex(beat);
  ctx.scale(length / 420, length / 420);
  ctx.lineWidth = .86;
  ctx.lineJoin = "round";
  const tail = spine[segments];
  ctx.save();
  ctx.translate(tail.x, tail.y);
  ctx.rotate(-tail.angle + .29 * Math.sin(beat - 10));
  ctx.scale(1, .85 + .15 * Math.cos(beat - 9));
  ctx.fillStyle = "#051023";
  ctx.strokeStyle = "#234c638a";
  ctx.fill(parts.tail);
  ctx.stroke(parts.tail);
  ctx.strokeStyle = "#2a577362";
  ctx.stroke(parts.rays);
  ctx.restore();

  paddle(ctx, beat, true);
  body(ctx);
  paddle(ctx, beat, false);

  ctx.translate(spine[0].x, spine[0].y);
  ctx.rotate(.05 * Math.sin(beat + 1));
  const shade = ctx.createLinearGradient(0, -30, 0, 16);
  shade.addColorStop(0, "#113046");
  shade.addColorStop(.48, "#040e1d");
  shade.addColorStop(1, "#010713");
  ctx.fillStyle = shade;
  ctx.fill(parts.head);
  ctx.strokeStyle = "#25526891";
  ctx.stroke(parts.head);
  ctx.strokeStyle = "#34647d75";
  ctx.stroke(parts.brow);
  ctx.strokeStyle = "#8eafab56";
  ctx.lineWidth = .62;
  ctx.stroke(parts.cheek);
  ctx.fillStyle = "#39677ec9";
  ctx.fill(parts.teeth);
  ctx.fillStyle = "#d6bb87";
  ctx.globalAlpha *= .68 + .25 * Math.sin(t * .73);
  ctx.beginPath();
  ctx.ellipse(34, -10.5, 1.85, 1.04, .28, 0, 2 * Math.PI);
  ctx.fill();
}
