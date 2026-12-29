import * as THREE from "three";
import { model } from "./geometry";
import { sunVertex, sunFragment } from "./light";
import { elevation, rocks as obstacles } from "./ground.mjs";

const sand =
  sunFragment +
  `
  uniform sampler2D grain;
  uniform float clock;
  varying vec2 p;
  varying vec2 relief;
  float noise(vec2 v) {return texture2D(grain,v/256.).r;}
  void main() {
    float soil=noise(p*.155)*.63+noise(p*.59)*.37;
    float fine=noise(p*3.)-.5;
    float fleck=noise(p*12.)-.5;
    float cliff=10.*smoothstep(34.,60.,p.x);
    float across=p.x+41.65+2.8*sin(p.y*.19)+1.5*sin(p.y*.33);
    float coast=min(across,37.+p.y+.18*p.x+3.*sin(p.x*.14)+cliff);
    coast+=soil*1.25+.13*fine;
    float verge=smoothstep(0.,10.,max(abs(p.y)-18.,abs(p.x)-31.));
    float brush=smoothstep(.41,.95,soil+verge*.28);
    vec3 field=mix(vec3(.941,.832,.67),vec3(.731,.701,.471),brush*.88);
    field=mix(field,vec3(.995,.915,.767),1.-smoothstep(.7,11.,coast));
    float track=p.x+.14*p.y+1.9*sin(p.y*.14);
    float roads=1.-smoothstep(.2,1.3,abs(abs(track)-1.1)+fine*.4);
    field+=.052*roads*(.4+soil);
    field+=(soil-.5)*.06+.039*fine+.024*fleck;
    float rise=smoothstep(.06,2.57,relief.x+.86*(soil-.5));
    vec3 hillside=mix(vec3(.451,.553,.296),vec3(.884,.851,.593),soil);
    field=mix(field,hillside+.048*fine,rise*.94);
    field*=1.+relief.y*.49;
    float contour=abs(fract((relief.x+.16*soil)/.75+.5)-.5);
    float ink=1.-smoothstep(.004,.012+fwidth(contour),contour);
    field*=1.-.085*smoothstep(.08,.7,relief.x)*ink;
    float clouds=smoothstep(.32,.84,noise(p*.043+clock*vec2(.017,.012)));
    field*=1.-.053*clouds;
    field=atmosphere(field,skyLight());
    if(coast>3.) { gl_FragColor=vec4(field,1.);return; }

    // Refracted shallows, moving glints and overlapping breakers. Both
    // shorelines use signed distance so foam follows the headland.
    float t=clock*.86;
    float swell=.49*sin(p.y*.83+p.x*.43-t)+.55*sin(.49*p.y-.28*p.x+t);
    float edge=coast+.48*sin(1.61*t+swell)+.33*swell;
    float shore=smoothstep(-11.,1.25,edge);
    vec2 q=p*vec2(.88,2.32)+.25*swell;
    float water=noise(q+vec2(-.48*t,.5*t));
    float ripples=noise(q*vec2(1.127,1.7)+vec2(t,.37*t));
    float crest=sin(edge*2.31-t*2.3+swell+fine*.25+water*.32);
    vec3 sea=mix(vec3(.044,.268,.515),vec3(.079,.68,.701),shore);
    sea=mix(sea,vec3(.515,.805,.738),.61*smoothstep(-3.7,0.,edge+.48*crest+water*.42));
    sea+=.093*(water-.5)+.051*(ripples-.5)+.039*crest;
    sea+=vec3(1.,.955,.814)*smoothstep(.746,.954,water*.41+ripples*.59)*.51;
    float foam=1.-smoothstep(.081,.71,abs(edge)+fine*.41);
    foam+=smoothstep(.789,1.15,crest+fine*.42)*.91*smoothstep(-6.,.3,edge);
    sea=mix(sea,vec3(1.,.998,.936),min(1.,foam));
    field*=.922+.078*smoothstep(.4,2.14,edge);
    gl_FragColor=vec4(mix(sea,field,smoothstep(.08,.47,edge+fine*.35)),1.);
  }
`;

// Keep the mesh dense in the playable area and stretch the outer ring to
// the horizon. Heights are baked once, including the scenery and shadows.
function conform(geometry, field = false) {
  const p = geometry.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      z = p.getZ(i);
    p.setXYZ(
      i,
      field && Math.abs(x) > 39.99 ? Math.sign(x) * 270 : x,
      p.getY(i) + elevation(x, z),
      field && Math.abs(z) > 29.99 ? Math.sign(z) * 270 : z,
    );
  }
  if (field) geometry.computeVertexNormals();
  return geometry;
}

export function createCoast(scene, sunlight) {
  let seed = 6123;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const grain = new THREE.DataTexture(
    Uint8Array.from({ length: 65536 }, () => rnd() * 256),
    256,
    256,
    THREE.RedFormat,
  );
  grain.wrapS = grain.wrapT = THREE.RepeatWrapping;
  grain.magFilter = THREE.LinearFilter;
  grain.minFilter = THREE.LinearMipmapLinearFilter;
  grain.generateMipmaps = grain.needsUpdate = true;
  const clock = { value: 0 };
  const focus = { value: 0 };
  const ground = new THREE.Mesh(
    conform(new THREE.PlaneGeometry(80, 60, 128, 96).rotateX(-Math.PI / 2), true),
    new THREE.ShaderMaterial({
      uniforms: { ...sunlight.uniforms, grain: { value: grain }, clock },
      vertexShader:
        sunVertex +
        `varying vec2 p,relief; void main(){
        p=position.xz;
        relief=vec2(position.y, dot(normal.xz,vec2(-.8,.56)));
        locate(position,.00046);
      }`,
      fragmentShader: sand,
    }),
  );
  scene.add(ground);

  // Batch all masonry and foliage in one mesh. Wind only affects the canopy.
  const { face, loft, taper, box, finish } = model();
  const stone = 0xffedcd,
    white = 0xfff7e2,
    cream = 0xe8ce9d;
  function pillar(x, z, h, y = 0) {
    box(x, y + 0.18, z, 1.42, 0.36, 1.42, cream);
    taper(x, y + 0.35, z, 0.637, 0.466, h, stone, 0, 10);
    if (h > 4) {
      taper(x, y + h + 0.33, z, 0.51, 0.7, 0.29, white, 0, 10);
      box(x, y + h + 0.73, z, 1.45, 0.27, 1.45, white);
    }
  }
  function temple(x, z) {
    for (let i = 0; i < 4; i++)
      box(x, 0.18 + i * 0.36, z, 18 - i * 0.92, 0.36, 12.7 - i * 0.94, i % 2 ? white : stone);
    for (const s of [-1, 1]) {
      for (let i = 0; i < 6; i++) pillar(x + (i - 2.5) * 2.6, z + s * 4, 5, 1.44);
      for (let i = 0; i < 2; i++) pillar(x + s * 6.5, z + (i - 0.5) * 2.65, 5, 1.44);
      const side = z + s * 5.03;
      face([x - 8, 8.32, side], [x + 8, 8.32, side], [x, 10.54, side], null, cream);
      face(
        [x - 6.6, 8.49, side + s * 0.03],
        [x + 6.6, 8.49, side + s * 0.03],
        [x, 10.23, side + s * 0.03],
        null,
        0xbb8751,
      );
      for (let i = 0; i < 3; i++) {
        const corner = x + s * (8.1 + i * 0.1),
          y = 8.31 + i * 0.14;
        face(
          [corner, y, z - 5.24],
          [x, y + 2.3, z - 5.24],
          [x, y + 2.3, z + 5.24],
          [corner, y, z + 5.24],
          i === 2 ? 0xbc5930 : stone,
        );
      }
    }
    box(x, 4.3, z, 8.6, 5.7, 5, 0xd9bd93);
    box(x, 7.7, z, 15.59, 0.93, 9.77, stone);
    box(x, 8.27, z, 16.34, 0.26, 10.25, white);
    for (let i = 0; i < 22; i++) box(x - 7.24 + i * 0.69, 7.82, z + 4.91, 0.24, 0.6, 0.08, 0xbf9554);
  }
  function cypress(x, z, h) {
    taper(x, 0, z, 0.184, 0.092, h * 0.5, 0x583d2a);
    const w = h * (0.11 + 0.032 * rnd());
    const lean = (rnd() - 0.5) * w * 0.55;
    loft(
      [
        [0.14 * h, 0.12 * w, 0.13 * w, z, x],
        [0.23 * h, 0.83 * w, 0.8 * w, z, x, 0x243e34],
        [0.4 * h, w, w, z, x, 0x2e503d],
        [0.71 * h, 0.62 * w, 0.61 * w, z, x + lean * 0.28],
        [0.91 * h, 0.24 * w, 0.29 * w, z, x + lean * 0.68, 0x496a49],
        [h, 0, 0, z, x + lean, 0x628255],
      ],
      0x375d46,
      2,
      9,
    );
  }
  // Irregular tilted limestone shelves, with smaller fragments near the foot.
  function rocks(x, z, r, h = r * 0.71) {
    const offset = (rnd() - 0.5) * r * 0.55;
    loft(
      [
        [-0.32 * r, r, r * 0.89, z, x],
        [h * 0.14, 0.96 * r, 0.94 * r, z, x, 0xb29376],
        [h * 0.73, 0.81 * r, 0.76 * r, z + 0.09 * r, x + offset, 0xd1b78f],
        [h * 0.93, 0.51 * r, 0.49 * r, z + 0.19 * r, x + offset, 0xe8d0aa],
        [h, 0, 0, z + 0.23 * r, x + offset, 0xf6e3bc],
      ],
      stone,
      0,
      7,
    );
  }
  function foliage(x, y, z, r, h, tint) {
    loft(
      [
        [y - 0.62 * h, r * 0.17, r * 0.17, z, x],
        [y - 0.13 * h, r, r * 0.86, z, x, 0x475738],
        [y + 0.38 * h, r * 0.83, r * 0.68, z, x + 0.1 * r],
        [y + 0.63 * h, r * 0.32, r * 0.32, z + 0.15 * r, x + 0.14 * r],
        [y + 0.69 * h, 0, 0, z + 0.15 * r, x + 0.14 * r, 0x97a461],
      ],
      tint,
      1,
      6,
    );
  }
  function olive(x, z, size) {
    const h = size * (1.45 + rnd() * 0.51);
    taper(x, 0, z, 0.19 * size, 0.116 * size, h, 0x674d35);
    for (let i = 0; i < 6; i++) {
      const t = i * 2.4,
        r = (0.69 + 0.35 * rnd()) * size,
        dx = Math.sin(t) * r,
        dz = Math.cos(t) * r;
      loft(
        [
          [0.49 * h, 0.104, 0.104, z, x],
          [h, 0.05, 0.05, z + dz * 0.94, x + dx * 0.94],
        ],
        0x604832,
        0,
        5,
      );
      foliage(x + dx, h + 0.18 * size, z + dz, r * 1.23, r * 1.28, i % 2 ? 0x748750 : 0x68804d);
    }
    foliage(x, h + size * 0.85, z, 1.14 * size, size, 0x869559);
  }
  temple(46, -15);
  for (const { x, z, r } of obstacles) {
    rocks(x, z, r * 0.89, r * 1.23);
    const turn = rnd() * Math.PI * 2;
    for (let i = 0; i < 7; i++) {
      const a = i * 2.4 + turn;
      const w = r * (0.47 - i * 0.054);
      const m = r - w * 0.69;
      rocks(x + Math.cos(a) * m, z + Math.sin(a) * m, w, w * (1.1 + rnd() * 0.84));
    }
  }
  for (const [x, z, r] of [
    [-37, -12, 1.32],
    [-40, 6, 1.14],
    [-21, -27, 1.4],
    [-14, -29, 1.1],
    [1, -31, 1.45],
    [8, 28, 1.21],
    [13, 29, 1.62],
    [-31, 25, 1.43],
    [41, 8, 1.08],
    [41, 14, 1.68],
    [32, -25, 1.28],
  ])
    olive(x, z, r);
  for (const [x, z] of [
    [41, -26],
    [39, -24],
    [52, -6],
    [42, 7],
    [45, 7],
    [39, 17],
    [44, 29],
    [34, -28],
    [-35, 26],
    [-37, 22],
    [-31, 29],
    [-26, 31],
    [-32, -25],
    [17, -32],
    [21, -30],
  ]) {
    cypress(x, z, 4 + rnd() * 5);
  }
  for (const [x, z, h] of [
    [35, 23, 5.1],
    [38, 23, 3.2],
    [41, 23, 5.1],
    [-33, -22, 2.1],
    [-30, -22, 4.8],
    [-27, -22, 1.6],
    [-28, 27, 4.4],
    [8, -30, 4.8],
    [12, -30, 1.7],
  ]) {
    pillar(x, z, h);
  }
  for (let i = 0; i < 250; i++) {
    const x = rnd() * 89 - 40,
      z = rnd() * 75 - 35;
    if ((x > 39 || z > 26 || z < -27 || x < -36) && (x < 37 || Math.abs(z + 15) > 6.5)) {
      const size = 0.29 + rnd() ** 2 * 2.9;
      if (Math.abs(x) > 38 + size || Math.abs(z) > 30 + size) rocks(x, z, size);
    }
  }
  for (let i = 0; i < 630; i++) {
    const x = rnd() * 86 - 39,
      z = rnd() * 64 - 32;
    const edge = Math.abs(z) > 21 || Math.abs(x) > 36;
    if (edge && rnd() > 0.62) {
      const size = 0.38 + rnd() * 0.52;
      for (let t = 0; t < 3; t++) {
        const r = size * (1 - t * 0.21);
        foliage(
          x + Math.cos(t * 2.5) * size * 0.73,
          r * 0.32,
          z + Math.sin(t * 2.5) * size * 0.64,
          r,
          r * 1.17,
          t ? 0x909454 : 0x738040,
        );
      }
    } else {
      const h = rnd() * (edge ? 0.42 : 0.11) + 0.038;
      for (let j = -2; j <= 2; j++) {
        const a = rnd() * Math.PI * 2,
          dx = Math.cos(a),
          dz = Math.sin(a);
        face(
          [x - h * 0.2 * dz, 0, z + h * 0.2 * dx],
          [x + h * 0.2 * dz, 0, z - h * 0.2 * dx],
          [x + dx * h, h * (1 + 0.24 * j), z + dz * h],
          null,
          j ? 0xab964e : 0x898342,
          1,
        );
      }
    }
  }
  const scenery = new THREE.Mesh(
    conform(finish()),
    new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      uniforms: { ...sunlight.uniforms, clock, focus },
      vertexShader:
        sunVertex +
        `uniform float clock; attribute vec4 paint; varying vec3 vTint; void main(){
      float key=max(0.,dot(normal,sun));
      vTint=paint.rgb*(vec3(.695,.713,.764)+vec3(.39,.35,.305)*key);
      vec3 p=position;
      vTint*=.71+.29*smoothstep(-.03,.85,p.y);
      if(paint.w>0.)p.x+=.018*paint.w*sin(clock*1.65+p.x*.51+p.z*.49);
      locate(p,.00055+.00055*(1.-key));
    }`,
      // The chase camera can cross a roof or a tree on the outside lane.
      // Fade only scenery between the camera and the formation, keeping
      // the ground, soldiers and the sun's depth pass intact.
      fragmentShader:
        sunFragment +
        `
      uniform float focus;
      varying vec3 vTint;
      void main(){
        if(focus > 0.) {
          float depth=1./gl_FragCoord.w;
          float visible=smoothstep(.69*focus,.91*focus,depth);
          float noise=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));
          if(visible<=noise) discard;
        }
        gl_FragColor=vec4(atmosphere(vTint,skyLight()),1.);
      }`,
    }),
  );
  sunlight.cast(scenery);
  scene.add(scenery);
  return { clock, focus, dispose: () => grain.dispose() };
}
