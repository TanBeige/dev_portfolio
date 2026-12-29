const { sin, cos, PI } = Math;

// The four oral arms have folded edges and a thin, continuous vein.
// Reuse the same samples for the veil, its hem and the engraved lines.
const steps = 64;
const folds = Array.from({ length: steps + 1 }, (_, i) => ({
  u: i / steps,
  taper: (1 - i / steps) ** .68,
}));
const lengths = [144, 165, 114, 137];

function trace(ctx, side, reverse = false) {
  for (let i = 0; i <= steps; i++) {
    const p = folds[reverse ? steps - i : i];
    const width = side * (side > 0 ? p.right : p.left);
    ctx.lineTo(p.x + p.dx * width, p.y + p.dy * width);
  }
}

function arms(ctx, t, beat, radius) {
  const veil = ctx.createLinearGradient(0, -32, 0, 120);
  veil.addColorStop(0, "#396875bc");
  veil.addColorStop(.38, "#53888460");
  veil.addColorStop(1, "#4f858700");
  const silk = ctx.createLinearGradient(0, -35, 0, 120);
  silk.addColorStop(0, "#dbbb80cc");
  silk.addColorStop(.48, "#8fc9c780");
  silk.addColorStop(1, "#86c9d016");

  for (let i = 0; i < lengths.length; i++) {
    const spread = i - 1.5;
    let x = spread * radius * .29, y = -33;
    for (const p of folds) {
      const { u, taper } = p;
      const wave = beat - 6 * u;
      const turn = .19 * spread - .45 * u + .27 * sin(wave + i)
        + (.1 + .28 * u) * sin(.83 * t - 11 * u + i * 1.8);
      p.dx = cos(turn);
      p.dy = -sin(turn);
      p.x = x;
      p.y = y;
      x -= p.dy * lengths[i] / steps;
      y += p.dx * lengths[i] / steps;
      const ripple = wave * 1.3 + i * 2.8 - 16 * u;
      const roll = 5.6 + 2.6 * sin(ripple);
      p.left = taper * (roll + 2.2 * sin(ripple * 3));
      p.right = taper * (roll + 1.9 * cos(ripple * 2));
    }
    ctx.beginPath();
    trace(ctx, 1);
    trace(ctx, -1, true);
    ctx.fillStyle = veil;
    ctx.fill();
    ctx.strokeStyle = silk;
    ctx.lineWidth = .85;
    ctx.stroke();
    ctx.beginPath();
    trace(ctx, .6);
    trace(ctx, 0, true);
    for (let j = 1; j < steps; j += 2) {
      const a = folds[j], b = folds[j + 1];
      ctx.moveTo(a.x - a.dx * a.left, a.y - a.dy * a.left);
      ctx.lineTo(b.x, b.y);
    }
    ctx.lineWidth = .48;
    ctx.stroke();
  }
}

// The outer threads follow the rim. A contraction reaches their tips
// well after the bell has opened again.
function threads(ctx, t, beat, radius) {
  ctx.beginPath();
  for (let i = 0; i < 12; i++) {
    const spread = cos(PI * (i + .5) / 12);
    const reach = 127 + 27 * sin(i * 4);
    let x = radius * spread, y = -28;
    ctx.moveTo(x, y);
    for (let j = 1; j <= 28; j++) {
      const u = j / 28;
      const turn = .16 * spread - .52 * u + .23 * sin(beat - 7 * u + i * .4)
        + .27 * sin(13 * u - t + i * 2.4);
      x += reach / 28 * sin(turn);
      y += reach / 28 * cos(turn);
      ctx.lineTo(x, y);
    }
  }
  const thread = ctx.createLinearGradient(0, -30, 0, 120);
  thread.addColorStop(0, "#c7c9ad93");
  thread.addColorStop(.5, "#75bfc565");
  thread.addColorStop(1, "#6ba3b300");
  ctx.strokeStyle = thread;
  ctx.lineWidth = .75;
  ctx.stroke();
}

function bell(ctx, radius, pulse) {
  const crown = -67 - 8 * pulse, rim = -29 + 4 * pulse;
  const depth = 12 - 3 * pulse;
  const glass = ctx.createRadialGradient(-12, crown, 1, -7, crown, 64);
  glass.addColorStop(0, "#a4b8a0");
  glass.addColorStop(.19, "#5a8787");
  glass.addColorStop(.4, "#1e5362");
  glass.addColorStop(.63, "#0a253dd3");
  glass.addColorStop(.82, "#314b4acf");
  glass.addColorStop(1, "#899e97ac");

  // The radial ribs converge like the rays on the shields. A few cuts
  // catch warm light while the other ribs turn into the shadow.
  ctx.beginPath();
  ctx.moveTo(-radius, rim);
  ctx.bezierCurveTo(-radius - 4, rim - 20, -radius * .8, crown, -2, crown);
  ctx.bezierCurveTo(radius * .6, crown, radius + 7, rim - 26, radius, rim);
  for (let i = 0; i < 16; i++) {
    const a = PI * i / 16, b = a + PI / 16;
    ctx.quadraticCurveTo(radius * cos((a + b) / 2), rim + depth * sin(a) + 4,
      radius * cos(b), rim + depth * sin(b));
  }
  ctx.fillStyle = glass;
  ctx.fill();
  ctx.strokeStyle = "#96bfbcce";
  ctx.lineWidth = 1.1;
  ctx.stroke();

  ctx.beginPath();
  for (let i = 1; i < 16; i++) {
    const a = i * PI / 16;
    const x = radius * cos(a), y = rim + depth * sin(a);
    const cx = x * .92 + 2 * sin(3 * a + pulse);
    ctx.moveTo(-3, crown + 2);
    ctx.bezierCurveTo(x * .55, crown + 1, cx, y - 20, x, y - 3);
    ctx.bezierCurveTo(cx - 1, y - 18, x * .55 - 6 * sin(a), crown + 6, -3, crown + 2);
  }
  ctx.fillStyle = "#c1d6b75e";
  ctx.fill();
  ctx.strokeStyle = "#91c4be82";
  ctx.lineWidth = .6;
  ctx.stroke();

  // Short oblique cuts, concentrated where the plates turn out of view.
  ctx.beginPath();
  for (let i = 1; i < 20; i++) {
    const a = i * 1.43 / 20;
    const r = radius * sin(a), y = rim - (rim - crown) * cos(a);
    ctx.moveTo(-r, y);
    ctx.quadraticCurveTo(-.84 * r, y + 4, -.36 * r, y + 3 + 2 * cos(i));
    ctx.moveTo(r, y);
    ctx.quadraticCurveTo(.8 * r, y + 2, .72 * r, y + 5);
  }
  ctx.strokeStyle = "#bcd3b88a";
  ctx.lineWidth = .56;
  ctx.stroke();

  ctx.beginPath();
  for (let i = 0; i < 84; i++) {
    const a = i * 2.4, r = .88 * (i / 84) ** .5;
    const x = r * radius * cos(a);
    const y = crown + 6 + (rim - crown) * (.5 + .49 * r * sin(a));
    ctx.moveTo(x, y);
    ctx.lineTo(x + .4, y + .48 + .5 * sin(i));
  }
  ctx.lineWidth = 1.1;
  ctx.strokeStyle = "#e1d3a2ac";
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(0, rim - 4, radius, depth, 0, 0, PI);
  ctx.strokeStyle = "#c3a270be";
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.beginPath();
  for (let i = 0; i < 16; i++) {
    const a = (i + .5) * PI / 16, x = radius * cos(a), y = rim + depth * sin(a);
    ctx.moveTo(x - 1, y - 5);
    ctx.lineTo(x, y - 10 + i % 2 * 3);
    ctx.lineTo(x + 1, y - 5);
  }
  ctx.fillStyle = "#e2c58ca9";
  ctx.fill();
}

export function phantom(ctx, t, { length, beat }) {
  const pulse = ((1 + cos(beat)) / 2) ** 2;
  const radius = 43 - 9 * pulse;
  ctx.scale(length / 210, length / 210);
  ctx.rotate(.85 + .1 * sin(beat - .6) + .06 * sin(.44 * t));
  ctx.beginPath();
  ctx.ellipse(0, -29, radius, 10, 0, 0, PI * 2);
  ctx.fillStyle = "#020c1e";
  ctx.fill();
  threads(ctx, t, beat, radius);
  arms(ctx, t, beat, radius);
  bell(ctx, radius, pulse);
}
