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

// Integrate angles down each arm so bends propagate from the head to the
// tip without stretching. The two hunting tentacles lag behind the arms.
function arms(ctx, t, beat) {
  ctx.lineCap = "round";
  for (let i = 0; i < 10; i++) {
    const long = i < 2;
    const spread = long ? (i ? .13 : -.07) : (i - 5.5) * .095;
    const stride = (long ? 232 - i * 22 : 89 + 16 * cos(i * 2)) / 26;
    let x = -14, y = spread * 28;
    ctx.strokeStyle = i % 3 ? "#010816" : "#061125";
    for (let j = 1; j <= 26; j++) {
      const u = j / 26;
      const compression = .76 - .24 * cos(beat - u * 3);
      const bend = .23 * sin(6 * u - t) + .4 * sin(8 * u - t * .89 + i * 2.4);
      const angle = .18 * u + (spread + u * bend) * compression;
      ctx.beginPath();
      ctx.moveTo(x, y);
      x -= stride * cos(angle);
      y += stride * sin(angle);
      ctx.lineTo(x, y);
      const club = Math.max(0, 1 - Math.abs(u - .928) * 12);
      ctx.lineWidth = long ? 2.6 - u + 3 * club : 7.7 - 6.8 * u;
      ctx.stroke();
    }
  }
}

export function giantSquid(ctx, t, { length, beat }) {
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
  dot(ctx, -6, -4, 8, "#010610");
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
  }
  ctx.beginPath();
  ctx.moveTo(6, -20);
  ctx.bezierCurveTo(32, -16, 51, -23, 82, -11);
  ctx.quadraticCurveTo(104, -3, 110, 0);
  ctx.quadraticCurveTo(74, 24, 6, 19);
  ctx.quadraticCurveTo(15, 0, 6, -20);
  ctx.fillStyle = shade;
  ctx.fill();
}

// The head and rib cage are rigid. Behind them the narrow peduncle and
// fork swing out of the picture plane, with the fin lagging the spine.
function tail(ctx, phase) {
  const swing = .5 * sin(phase);
  const x = 10 + 54 * cos(swing);
  const y = 4 * sin(phase);
  const span = 36 * cos(.88 * sin(phase - 1.14));
  const fork = y + 5 * sin(phase - 1.14);
  ctx.fillStyle = "#293545";
  ctx.beginPath();
  ctx.moveTo(x - 6, y);
  ctx.quadraticCurveTo(x + 3, y - 9, x + span, fork - 21);
  ctx.quadraticCurveTo(x + span * .22, fork, x + span, fork + 19);
  ctx.quadraticCurveTo(x + 8, y + 11, x - 6, y);
  ctx.moveTo(10, 11);
  ctx.quadraticCurveTo(20, 20, 26, 29);
  ctx.quadraticCurveTo(26, 17, x - 10, y + 6);
  ctx.fill();
  ctx.strokeStyle = "#6c81964d";
  ctx.lineWidth = .8;
  ctx.beginPath();
  for (let j = -5; j <= 5; j++) {
    ctx.moveTo(x, y);
    ctx.lineTo(x + span * (.53 + .08 * Math.abs(j)), fork + j * 3.7);
  }
  ctx.stroke();

  const skin = ctx.createLinearGradient(0, -12, 0, 14);
  skin.addColorStop(0, "#36415b");
  skin.addColorStop(.24, "#151e31");
  skin.addColorStop(.6, "#070b15");
  skin.addColorStop(1, "#0b1521");
  ctx.beginPath();
  ctx.moveTo(9, -12);
  ctx.bezierCurveTo(34, -12, x - 8, y - 5, x + 2, y - 6);
  ctx.lineTo(x + 2, y + 6);
  ctx.quadraticCurveTo(x - 15, y + 8, 9, 14);
  ctx.fillStyle = skin;
  ctx.fill();
  for (let j = 0; j < 8; j++) {
    const u = j / 8;
    dot(ctx, 13 + (x - 13) * u, 10 + u * (y - 5), 1 - .5 * u, "#6dc3cf");
  }
}

export function lanternfish(ctx, fish, t, { length, beat }) {
  const phase = 5.7 * t + 1.5 * sin(beat);
  ctx.scale(length / 200, length / 200);
  ctx.rotate(.021 * sin(phase));
  tail(ctx, phase);
  ctx.drawImage(fish, 0, 0, fish.width * .56, fish.height, -100, -33, 112, 66);

  // A cheek organ and two broken rows of photophores. Their glow dies
  // away with distance while the animal itself stays in near silhouette.
  const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, 17);
  glow.addColorStop(0, "#a4fdff");
  glow.addColorStop(.22, "#48e5ff7a");
  glow.addColorStop(1, "#2994c700");
  ctx.globalAlpha *= .74 + .25 * sin(t * 1.12 + beat * .43);
  for (const [x, y, size] of lights) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(size, size);
    dot(ctx, 0, 0, 17, glow);
    dot(ctx, 0, 0, 2.1, "#c6fbff");
    ctx.restore();
  }
}

const lights = [[-71, 5, 1.5], [-61, 11, .65], [-48, 13, .55], [-33, 14, .6],
  [-22, 13, .43], [-9, 11, .59], [3, 11, .5]];
