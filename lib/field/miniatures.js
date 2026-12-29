import { model } from "./geometry";

const dye = -0xffffff;
const leather = 0x452d24,
  bronze = 0xe3a94d,
  shine = 0xffdf87,
  steel = 0xa6b1ba;
const skin = 0xb5764d,
  dark = 0x302b2c;
// The overhead view draws handed silhouettes in 3D. Remove buried faces,
// round armor trim and armor panels too small to cover one pixel.
function rank(arm) {
  const { face, disc, finish, taper } = model();
  const pike = arm === "pike";
  function plate(x, y, z, w, h, color, part = 0) {
    face([x - w, y - h, z], [x - w, y + h, z], [x + w, y + h, z], [x + w, y - h, z], color, part);
  }
  for (const s of [-1, 1]) {
    const leg = s * 0.158;
    const joint = s < 0 ? 1 : 2;
    face(
      [leg - 0.13, 0.027, -0.14],
      [leg, 0.69, 0],
      [leg + 0.13, 0.027, -0.14],
      [leg, 0.039, 0.14],
      leather,
      joint,
    );
    face([leg + 0.13, 0.027, -0.14], [leg, 0.69, 0], [leg, 0.039, 0.14], null, leather, joint);
    face([leg, 0.039, 0.14], [leg, 0.69, 0], [leg - 0.13, 0.027, -0.14], null, leather, joint);
  }
  taper(0, 0.54, 0, 0.385, 0.29, 0.32, dye, 0, 6, 0.8);
  taper(0, 0.85, 0, 0.287, 0.37, 0.56, pike ? bronze : steel, 0, 6, 0.78);
  face([-0.34, 0.62, 0.345], [-0.275, 1.42, 0.218], [0.275, 1.42, 0.218], [0.34, 0.62, 0.345], dye);

  plate(0, 1.27, 0.251, 0.316, 0.044, shine);
  taper(0, 1.4, 0, 0.225, 0.26, 0.32, bronze, 0, 6);
  taper(0, 1.72, 0, 0.27, 0.14, 0.177, shine, 0, 6);
  plate(0, 1.585, -0.22, 0.156, 0.097, dark);
  crest(face, 0, 4);
  if (pike) {
    disc(-0.32, 1.046, -0.361, 0.458, shine, 3, 8);
    disc(-0.32, 1.046, -0.386, 0.366, dye, 3, 8);
    plate(-0.32, 1.046, -0.399, 0.087, 0.087, shine, 3);
  } else {
    plate(-0.24, 1.04, -0.42, 0.39, 0.64, shine, 3);
    plate(-0.24, 1.04, -0.45, 0.34, 0.58, dye, 3);
    plate(-0.24, 1.04, -0.46, 0.049, 0.43, bronze, 3);
    plate(-0.24, 1.04, -0.47, 0.27, 0.051, shine, 3);
  }
  const length = pike ? 3.92 : 1.08;
  const half = pike ? 0.042 : 0.063;
  plate(0, (length - 0.5) / 2, 0, half, (length + 0.1) / 2, pike ? 0x6f3b16 : steel, 4);
  face(
    [0, -0.26, -half],
    [0, -0.26, half],
    [0, length - 0.18, half],
    [0, length - 0.18, -half],
    pike ? leather : steel,
    4,
  );
  face([-0.12, length - 0.21, 0], [0, length + 0.15, 0], [0.12, length - 0.21, 0], null, shine, 4);
  return finish(true);
}

// Bronze spine and a swept horsehair crest. Use the same silhouette
// at both detail levels so that zooming does not change the ranks.
function crest(face, y, n) {
  const at = (i, side, outer) => {
    const a = -1.12 + (i / n) * 2.82;
    const r = outer ? 0.469 : 0.28;
    return [side * (outer ? 0.079 : 0.048), y + 1.69 + Math.cos(a) * r, Math.sin(a) * r + 0.042];
  };
  for (let i = 0; i < n; i++) {
    for (const s of [-1, 1]) {
      face(at(i, s, 0), at(i, s, 1), at(i + 1, s, 1), at(i + 1, s, 0), i % 3 ? dye : -0xeeeeef);
    }
    face(at(i, -1, 1), at(i, 1, 1), at(i + 1, 1, 1), at(i + 1, -1, 1), dye);
  }
  for (const i of [0, n]) face(at(i, -1, 0), at(i, 1, 0), at(i, 1, 1), at(i, -1, 1), dye);
}

function mount({ loft, box, taper }) {
  const bay = 0x8e5031,
    chestnut = 0x79412b,
    mane = 0x372726;
  // Rump, barrel, shoulders, rising neck and head.
  loft(
    [
      [-0.96, 0.024, 0.08, 1.01],
      [-0.77, 0.331, 0.336, 1.05],
      [-0.53, 0.399, 0.423, 1.06],
      [-0.12, 0.358, 0.384, 0.989],
      [0.34, 0.372, 0.387, 0.998],
      [0.574, 0.351, 0.396, 1.03],
      [0.82, 0.224, 0.271, 1.06],
      [0.906, 0.04, 0.12, 1.11],
    ],
    bay,
    0,
    9,
    true,
  );
  loft(
    [
      [0.88, 0.293, 0.221, -0.58],
      [1.24, 0.29, 0.373, -0.638],
      [1.64, 0.172, 0.271, -0.794],
      [1.874, 0.153, 0.196, -0.916],
      [1.936, 0.061, 0.11, -0.979],
    ],
    bay,
  );
  loft(
    [
      [1.21, 0.081, 0.153, -0.49],
      [1.6, 0.083, 0.144, -0.574],
      [1.91, 0.058, 0.112, -0.82],
      [2.006, 0.031, 0.049, -0.935],
    ],
    mane,
    0,
    6,
  );
  loft(
    [
      [0.8, 0.094, 0.112, 1.736],
      [1.034, 0.221, 0.235, 1.743],
      [1.17, 0.177, 0.207, 1.675],
      [1.395, 0.139, 0.143, 1.47],
      [1.424, 0.146, 0.147, 1.449, 0, bronze],
      [1.522, 0.133, 0.126, 1.41, 0, chestnut],
      [1.576, 0.089, 0.081, 1.418, 0, mane],
      [1.58, 0, 0, 1.418, 0, mane],
    ],
    bay,
    0,
    8,
    true,
  );
  loft(
    [
      [0.36, 0.016, 0.025, 1.26],
      [0.61, 0.122, 0.133, 1.179],
      [1.17, 0.107, 0.122, 0.92],
      [1.28, 0.023, 0.03, 0.708],
    ],
    mane,
    10,
    6,
  );
  // Saddle cloth and gold piping.
  for (const s of [-1, 1]) {
    box(0.37 * s, 1.026, 0.055, 0.04, 0.6, 0.91, dye);
    box(0.371 * s, 0.738, 0.055, 0.044, 0.052, 0.94, shine);
    box(0.374 * s, 0.985, 0.469, 0.046, 0.5, 0.048, bronze);
    taper(s * 0.123, 1.84, -0.992, 0.092, 0.013, 0.244, chestnut, 0, 5, 0.68);
    box(s * 0.18, 1.794, -1.177, 0.043, 0.051, 0.06, dark);
    box(s * 0.184, 1.692, -1.107, 0.046, 0.421, 0.039, leather, 0, 0.49);
    box(s * 0.201, 1.65, -1.06, 0.049, 0.071, 0.079, shine);
    for (const z of [-1, 1]) {
      const joint = 5 + (s > 0 ? 1 : 0) + (z > 0 ? 2 : 0);
      const x = s * 0.234,
        h = z * 0.544;
      loft(
        [
          [0.01, 0.104, 0.143, h - 0.038, x],
          [0.145, 0.079, 0.089, h, x, mane],
          [0.181, 0.063, 0.076, h, x, leather],
          [0.389, 0.063, 0.071, h + 0.019 * z, x, chestnut],
          [0.485, 0.08, 0.086, h + 0.034 * z, x],
          [0.775, 0.115, 0.149, h, x],
          [1.032, 0.14, 0.198, h, x * 0.88],
        ],
        bay,
        joint,
        6,
      );
    }
  }
}

function roundShield({ loft, face, disc }, y) {
  const x = -0.314,
    h = y + 1.071;
  loft(
    [
      [0.21, 0.17, 0.17, h, x],
      [0.276, 0.423, 0.423, h, x, leather],
      [0.32, 0.444, 0.444, h, x, bronze],
      [0.345, 0.426, 0.426, h, x, shine],
      [0.365, 0.391, 0.391, h, x, bronze],
      [0.418, 0.148, 0.148, h, x, dye],
      [0.42, 0, 0, h, x, dye],
    ],
    bronze,
    3,
    16,
    true,
  );
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    const pt = (d, r, z) => [x + Math.cos(a + d) * r, h + Math.sin(a + d) * r, z];
    face(
      pt(-0.255, 0.11, -0.429),
      pt(0.255, 0.11, -0.429),
      pt(0, i % 2 ? 0.283 : 0.35, -0.401),
      null,
      shine,
      3,
    );
  }
  disc(x, h, -0.44, 0.116, bronze, 3, 12);
  disc(x, h, -0.446, 0.074, shine, 3, 10);
}

function legionShield({ face, disc }) {
  // Bent rectangular scutum with a central boss.
  const curve = (x, y, z = 0) => [x - 0.24, 1.043 + y, -0.511 + x * x * 0.94 + z];
  for (let i = 0; i < 6; i++) {
    const a = (i - 3) * 0.124,
      b = a + 0.124;
    function strip(y, h, z, c) {
      face(curve(a, y, z), curve(a, h, z), curve(b, h, z), curve(b, y, z), c, 3);
    }
    strip(-0.593, 0.593, 0, dye);
    for (const s of [-1, 1]) strip(s * 0.585, s * 0.621, -0.003, shine);
    strip(-0.03, 0.03, -0.008, bronze);
  }
  for (const s of [-1, 1]) {
    const x = s * 0.372;
    face(
      curve(x, -0.618, -0.008),
      curve(x, 0.618, -0.008),
      curve(x * 0.92, 0.618, -0.008),
      curve(x * 0.92, -0.618, -0.008),
      shine,
      3,
    );
    for (const t of [-1, 1]) {
      face(
        curve(0, 0.071 * t, -0.022),
        curve(s * 0.267, t * 0.413, -0.024),
        curve(s * 0.084, t * 0.145, -0.033),
        null,
        shine,
        3,
      );
    }
  }
  disc(-0.24, 1.043, -0.55, 0.134, bronze, 3, 8);
  disc(-0.24, 1.043, -0.556, 0.074, shine, 3, 8);
}

export function soldier(arm, detail) {
  if (!detail && arm !== "horse") return rank(arm);
  const shape = model();
  const { loft, taper, box, face, finish } = shape;
  const horse = arm === "horse",
    pike = arm === "pike";
  const y = horse ? 0.794 : 0;
  if (horse) mount(shape);
  for (const s of [-1, 1]) {
    const joint = s === 1 ? 1 : 2,
      leg = s * (horse ? 0.436 : 0.157);
    loft(
      [
        [y + 0.018, 0.093, 0.156, -0.059, leg],
        [y + 0.126, 0.112, 0.161, -0.048, leg],
        [y + 0.168, 0.066, 0.077, 0, leg],
        [y + 0.371, 0.098, 0.109, -0.012, leg, bronze],
        [y + 0.419, 0.106, 0.11, -0.02, leg, shine],
        [y + 0.752, 0.131, 0.142, 0, leg, skin],
      ],
      leather,
      joint,
      6,
    );
    taper(s * 0.31, y + 0.989, -0.011, 0.088, 0.123, 0.366, skin);
    taper(s * 0.31, y + 1.226, 0.01, 0.142, 0.098, 0.172, bronze);
    box(s * 0.342, y + 1.053, -0.117, 0.157, 0.163, 0.27, leather, s > 0 ? 9 : 3, -0.27);
    box(s * 0.366, y + 1.095, -0.198, 0.141, 0.169, 0.134, skin, s > 0 ? 9 : 3);
  }
  loft(
    [
      [y + 0.57, 0.362, 0.293],
      [y + 0.614, 0.37, 0.303, 0, 0, bronze],
      [y + 0.847, 0.28, 0.218, 0, 0, dye],
      [y + 0.93, 0.29, 0.227, 0, 0, leather],
      [y + 0.971, 0.302, 0.234, 0, 0, shine],
      [y + 1.285, 0.361, 0.251, 0, 0, pike ? bronze : steel],
      [y + 1.396, 0.308, 0.207, 0, 0, pike ? bronze : steel],
      [y + 1.42, 0.158, 0.119, 0, 0, shine],
    ],
    bronze,
    0,
    9,
  );
  // Pleated mantle, folded over the shoulders.
  const hem = (i, t) => [
    (i - 3) * (0.084 + t * 0.036),
    y + 1.39 - t * 0.783,
    0.207 + t * 0.153 + (i % 2) * 0.047,
  ];
  for (let i = 0; i < 6; i++) {
    face(hem(i, 0), hem(i, 0.958), hem(i + 1, 0.958), hem(i + 1, 0), i % 2 ? dye : -0xdbdce6, 0);
    face(hem(i, 0.958), hem(i, 1), hem(i + 1, 1), hem(i + 1, 0.958), bronze);
  }
  taper(0, y + 1.37, 0, 0.285, 0.145, 0.096, dye, 0, 8, 0.97);
  loft(
    [
      [y + 1.399, 0.145, 0.156, -0.012],
      [y + 1.594, 0.208, 0.211, 0, 0, skin],
      [y + 1.711, 0.209, 0.218],
      [y + 1.74, 0.258, 0.265, 0, 0, shine],
      [y + 1.844, 0.21, 0.221, 0, 0, bronze],
      [y + 1.917, 0.142, 0.137, 0, 0, bronze],
      [y + 1.934, 0, 0, 0, 0, shine],
    ],
    dark,
    0,
    10,
  );
  for (const s of [-1, 1]) {
    face(
      [s * 0.09, y + 1.638, -0.214],
      [s * 0.239, y + 1.717, -0.072],
      [s * 0.194, y + 1.463, -0.073],
      [s * 0.116, y + 1.431, -0.188],
      bronze,
    );
    face(
      [s * 0.222, y + 1.7, -0.078],
      [s * 0.218, y + 1.693, 0.146],
      [0, y + 1.685, 0.244],
      [0, y + 1.466, 0.236],
      bronze,
    );
  }
  box(0, y + 1.649, -0.224, 0.043, 0.185, 0.04, shine);
  crest(face, y, 9);
  if (pike || horse) roundShield(shape, y);
  else legionShield(shape);

  const length = pike ? 3.97 : horse ? 2.68 : 1.066;
  const wood = pike || horse;
  if (wood) taper(0, -0.604, 0, 0.031, 0.022, length + 0.377, 0x76422a, 4, 5);
  else {
    box(0, -0.013, 0, 0.063, 0.337, 0.063, leather, 4);
    box(0, 0.116, 0, 0.32, 0.061, 0.083, shine, 4);
    taper(0, 0.132, 0, 0.091, 0.066, 0.749, steel, 4, 4, 0.34);
  }
  taper(0, length - 0.224, 0, 0.044, 0.077, 0.088, bronze, 4, 6);
  taper(0, length - 0.136, 0, 0.077, 0, 0.238, wood ? shine : steel, 4, 4, 0.51);
  return finish(true);
}
