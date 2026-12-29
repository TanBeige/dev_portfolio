import * as THREE from "three";
import { model } from "./field/geometry";
import { FORESHORTENING, lengthAt } from "./fleet.mjs";

// Build one shared mesh. The keel runs along +X and the waterline is Y=0.
// Paint tags let the three crews move their oars, cloth and flags separately.
const gold = 0xfab556, rope = 0xffdfaa, ink = 0x122f59, oak = 0xa4562a;
const SAIL = 1, OAR = 2, FLAG = 3;

function trireme() {
  const { face, disc, finish } = model();
  function spar(a, b, radius, color, tag = 0) {
    const axis = new THREE.Vector3(...b).sub(new THREE.Vector3(...a)).normalize();
    const across = new THREE.Vector3(Math.abs(axis.y) > .9 ? 1 : 0, 1, 0)
      .cross(axis).normalize().multiplyScalar(radius);
    const up = axis.cross(across);
    const ring = p => [across, up, across.clone().negate(), up.clone().negate()]
      .map(v => [p[0] + v.x, p[1] + v.y, p[2] + v.z]);
    const start = ring(a), end = ring(b);
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      face(start[i], start[j], end[j], end[i], color, tag);
    }
  }

  // Transverse stations give the hull its flared sides, high recurved stern,
  // narrow bronze bow and a continuous gold rail around the open deck.
  const stations = [
    [-48, .5, 23], [-45, 2.4, 18], [-40, 4.5, 14], [-32, 7.1, 12.5],
    [-19, 8, 12], [4, 8.3, 12], [24, 7.6, 12.4], [35, 5.3, 14],
    [42, 2.6, 18], [45, .5, 22],
  ];
  for (const side of [-1, 1]) {
    let prior;
    for (const [x, w, h] of stations) {
      const rise = Math.max(0, Math.abs(x) - 36) ** 2 * .066;
      const row = [
        [x * .94, rise - 1, w * side * .52],
        [x, rise + 1.2, w * side * .78],
        [x, rise + 2, w * side * .83],
        [x, h - 6, w * side * .99],
        [x, h - 5.1, w * side],
        [x, h - 1.25, w * side],
        [x, h, w * side],
        [x, h, (w - .55) * side],
        [x, h - 2, (w - .55) * side],
        [x, h - 2, 0],
      ];
      if (prior) {
        const bands = [oak, gold, ink, rope, 0x23518a, gold, rope, oak, 0xb67541];
        bands.forEach((color, j) => face(prior[j], row[j], row[j+1], prior[j+1], color));
      }
      prior = row;
    }
    for (let i = 0; i < 10; i++) {
      const x = i * 6 - 27;
      const z = (8.65 - Math.max(0, Math.abs(x) - 16) * .09) * side;
      disc(x, 11, z, 2.48, rope, 0, 12);
      disc(x, 11, z + side * .11, 1.95, i % 2 ? 0xcd6432 : gold, 0, 12);
      disc(x, 11, z + side * .22, .85, ink);
      spar([x, 6, z], [x - 8, -.6, side * 17], .53, rope, OAR);
    }
    disc(37, 12.4, side * 5.5, 1.65, rope);
    disc(37.3, 12.4, side * 5.65, .94, ink);
    spar([0, 54, 0], [side * 38, 14, 0], .39, rope);
    spar([0, 57, 0], [side * 18, 12, side * 7], .31, rope);
    spar([44, 8, 0], [53, 3, 0], 1.15, gold);
    face([39, 2, side * 3], [52, 2, 0], [44, 8, 0], [39, 8, side * 3], gold);
  }
  spar([-47, 22, 0], [-44, 24, 0], 1.6, gold);
  spar([-44, 24, 0], [-41, 21, 0], 1.35, gold);
  spar([0, 10, 0], [0, 62, 0], 1.05, gold);
  spar([-29, 52, 0], [29, 52, 0], .85, rope, SAIL);
  for (let i = 0; i < 6; i++) {
    const a = -3 * i, b = a - 3;
    face([a, 62 - i * .5, 0], [b, 62 - (i+1) * .5, 0],
      [b, 56 + (i+1) * .49, 0], [a, 56 + i * .49, 0], 0xff882c, FLAG);
  }

  // A stitched square sail, bowed out from a braced yard. The lower corners
  // hang below the foot of the sail and a narrow blue seam joins each panel.
  function cloth(u, v) {
    const fullness = Math.sin(v * Math.PI);
    return [u * (25 - fullness * 1.8), 52 - v * (27 + 4 * u * u),
      -fullness * (9 - u * u * 3) - 1.4 * v];
  }
  for (let j = 0; j < 10; j++) {
    const a = j / 10, b = (j + 1) / 10;
    for (let i = 0; i < 10; i++) {
      const u = i * .2 - 1, v = u + .2;
      face(cloth(u,a), cloth(v,a), cloth(v,b), cloth(u,b), i % 2 ? 0xfff6df : 0xffe8c1, SAIL);
      if (i) spar(cloth(u,a), cloth(u,b), .27, 0x637791, SAIL);
      if (j === 9) spar(cloth(u,b), cloth(v,b), .6, gold, SAIL);
    }
  }
  return finish();
}

const vertexShader = `
  attribute vec4 paint;
  uniform float phase;
  varying vec3 dye;
  varying vec2 cloth;
  void main() {
    vec3 p = position, n = normal;
    cloth = vec2(100.);
    if (paint.a == 1.) {
      cloth = vec2(p.x, p.y - 38.);
      float a = .65 + .04 * sin(phase);
      mat2 brace = mat2(cos(a),sin(a),-sin(a),cos(a));
      p.z *= 1. + .085*sin(2.*phase + p.x*.1);
      p.xz = brace * p.xz;
      n.xz = brace * n.xz;
    } else if (paint.a == 2.) {
      float blade = smoothstep(9.,16.,abs(p.z));
      p.x += blade * (6. + 7.*sin(phase));
      p.y += blade * (1.3 + 1.5*cos(phase));
    } else if (paint.a == 3.) {
      p.z += -p.x * .16 * sin(p.x*.4 + 4.*phase);
      p.y += p.x * .07 * cos(p.x*.27 + 3.*phase);
    }
    vec3 N = normalMatrix * n;
    float light = abs(dot(N, normalize(vec3(.35,.7,.9))));
    dye = paint.rgb * (.74 + .3*light) + vec3(.025,.046,.09)*(1.-light);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p,1.);
  }
`;
const fragmentShader = `
  varying vec3 dye;
  varying vec2 cloth;
  uniform float moonlight;
  void main() {
    vec3 color = dye;
    // The same eight-pointed compass carried on the sails off the lighthouse.
    float r = length(cloth);
    if (r < 11.) {
      float spoke = cos(8.*atan(cloth.y,cloth.x));
      float d = r - mix(3.,10.8,pow(max(0.,.5+.5*spoke),3.));
      float star = 1. - smoothstep(-.8,.8,d);
      color = mix(color,vec3(.05,.17,.36),star);
      if (r < 1.6) color = vec3(1.,.72,.3);
    }
    gl_FragColor = vec4(color * mix(vec3(1.),vec3(1.14,.94,.75),moonlight), 1.);
  }
`;

// Looking down on a narrow strip of sea avoids distorting the boats at the
// edges of a very wide viewport. Water-plane coordinates match the wake.
export function createGalleys(canvas, ships) {
  const context = canvas.getContext("webgl2", { alpha: true, antialias: true });
  if (!context) return null;
  const renderer = new THREE.WebGLRenderer({ canvas, context, antialias: true, alpha: true });
  const camera = new THREE.OrthographicCamera(0, 1, 1, 0, 1, 9000);
  camera.position.set(0, FORESHORTENING, Math.sqrt(1 - FORESHORTENING ** 2)).multiplyScalar(4000);
  camera.lookAt(0, 0, 0);
  const scene = new THREE.Scene();
  const geometry = trireme();
  const meshes = ships.map(() => {
    const material = new THREE.ShaderMaterial({
      side: THREE.DoubleSide, vertexShader, fragmentShader,
      uniforms: { phase: { value: 0 }, moonlight: { value: 0 } },
    });
    const mesh = new THREE.Mesh(geometry, material);
    scene.add(mesh);
    return mesh;
  });
  return {
    resize(sea, ratio) {
      renderer.setSize(Math.round(sea.width * ratio), Math.round(sea.height * 2.25 * ratio), false);
      camera.right = sea.width;
      camera.top = sea.height;
      camera.bottom = -1.25 * sea.height;
      camera.updateProjectionMatrix();
    },
    draw(sea) {
      meshes.forEach((mesh, i) => {
        const boat = ships[i];
        const scale = boat.size * lengthAt(sea, boat.y) / 100;
        mesh.scale.setScalar(scale);
        mesh.position.set(boat.x * sea.width, boat.bob * scale, boat.y * sea.height / FORESHORTENING);
        mesh.rotation.set(boat.heel + .028 * Math.sin(boat.phase), -boat.heading,
          .03 * Math.cos(boat.phase * .7) + .028 * boat.speed, "YXZ");
        mesh.material.uniforms.phase.value = boat.phase;
        mesh.material.uniforms.moonlight.value = boat.light;
      });
      renderer.render(scene, camera);
    },
    dispose() {
      meshes.forEach(mesh => mesh.material.dispose());
      geometry.dispose();
      renderer.dispose();
    },
  };
}
