import * as THREE from "three";
import { model } from "./geometry";
import { sunVertex, litFragment } from "./light";
import { elevation } from "./ground.mjs";
import { strength, step } from "./simulation.mjs";

// One streaming batch for the standards. The wind bends the free edge of
// each pennant, while the pole stays attached to its regiment.
export function createMarkers(scene, sunlight) {
  const { box, face, taper, finish } = model();
  const gold = 0xffdf8e;
  box(0, 2.47, 0, 0.074, 4.85, 0.074, 0x543121);
  taper(0, 4.87, 0, 0.13, 0, 0.39, gold);
  box(0.85, 4.85, 0, 1.96, 0.065, 0.065, gold);
  for (let i = 0; i < 6; i++) {
    const a = i * 0.3,
      b = a + 0.3;
    face([a, 4.81, 0], [b, 4.81, 0], [b, 3.37, 0], [a, 3.37, 0], -1, 1);
    face([a, 3.37, 0], [b, 3.37, 0], [b, 3.31, 0], [a, 3.31, 0], gold, 1);
  }
  for (const s of [-1, 1]) {
    face(
      [0.9, 4.61, s * 0.07],
      [1.26, 4.08, s * 0.07],
      [0.9, 3.53, s * 0.07],
      [0.54, 4.08, s * 0.07],
      gold,
      1,
    );
  }
  const geometry = finish(true);
  const offsets = new THREE.InstancedBufferAttribute(new Float32Array(16 * 4), 4).setUsage(
    THREE.DynamicDrawUsage,
  );
  geometry.setAttribute("origin", offsets);
  const heights = new THREE.InstancedBufferAttribute(new Float32Array(16), 1).setUsage(
    THREE.DynamicDrawUsage,
  );
  geometry.setAttribute("altitude", heights);
  const clock = { value: 0 },
    azimuth = { value: 0 };
  const flags = new THREE.Mesh(
    geometry,
    new THREE.ShaderMaterial({
      uniforms: { ...sunlight.uniforms, clock, azimuth },
      side: THREE.DoubleSide,
      vertexShader:
        sunVertex +
        `
      uniform float clock,azimuth;
      attribute vec4 origin,paint;
      attribute float altitude;
      varying vec3 vTint;
      void main() {
        vec3 p=position;
        p.y+=altitude;
        float wave=sin(p.x*3.-clock*4.+origin.x);
        if(mod(paint.w,32.)==1.) p.z+=.11*wave*p.x;
        p.x-=.69;
        p.xz=mat2(cos(azimuth),-sin(azimuth),sin(azimuth),cos(azimuth))*p.xz+origin.xy;
        vTint=paint.w>31.?mix(vec3(.02,.22,.58),vec3(.75,.1,.04),origin.z)*(.94+wave*.12):paint.rgb;
        if(origin.w>0.) vTint=paint.w>31.?vec3(.98,.65,.13):vec3(.12,.19,.28);
        locate(p,.00064);
      }`,
      fragmentShader: litFragment,
    }),
  );
  flags.frustumCulled = false;
  scene.add(flags);
  sunlight.cast(flags);

  // Dust under marching feet and quick bronze flashes at points of contact.
  const effects = new THREE.BufferGeometry();
  const capacity = 2 * strength;
  const prints = Array.from({ length: capacity }, () => ({ foot: 0, x: 0, z: 0, at: -Infinity }));
  let previous, previousTick;
  const points = new THREE.BufferAttribute(new Float32Array(capacity * 3), 3).setUsage(
    THREE.DynamicDrawUsage,
  );
  const impacts = new THREE.BufferAttribute(new Float32Array(capacity), 1).setUsage(THREE.DynamicDrawUsage);
  effects.setAttribute("position", points);
  effects.setAttribute("impact", impacts);
  const scale = { value: 0 };
  const dust = new THREE.Points(
    effects,
    new THREE.ShaderMaterial({
      uniforms: { scale },
      transparent: true,
      depthWrite: false,
      vertexShader: `
      uniform float scale;
      attribute float impact;
      varying float v;
      void main(){
        v=impact;
        gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
        float distanceScale=isOrthographic?1.:clamp(23./max(1.,gl_Position.w),.2,2.);
        gl_PointSize=scale*distanceScale*(v>0.?.49:1.56);
      }`,
      fragmentShader: `varying float v; void main(){
      vec2 p=gl_PointCoord-.5;
      float a=max(0.,1.-length(p)*2.);
      if(v>0.) a=max(a,(1.-smoothstep(0.,.07,min(abs(p.x),abs(p.y))))*(1.-smoothstep(.1,.49,length(p))));
      gl_FragColor=vec4(v>0.?vec3(1.,.93,.56):vec3(.98,.86,.67),a*abs(v));
    }`,
    }),
  );
  dust.frustumCulled = false;
  scene.add(dust);
  return (sim, time, selected, cameraAngle, pixels, pose) => {
    clock.value = time;
    azimuth.value = cameraAngle;
    scale.value = pixels;
    let n = 0;
    for (const g of sim.groups) {
      if (!g.count) continue;
      const chosen = g.side === 1 && selected !== 255 && selected & (1 << g.index);
      const p = pose.groups[g.id];
      heights.setX(n, elevation(p.x, p.z));
      offsets.setXYZW(n++, p.x, p.z, Number(g.side === -1), Number(Boolean(chosen)));
    }
    geometry.instanceCount = n;
    offsets.needsUpdate = true;
    heights.needsUpdate = true;
    // Leave the dust where a foot planted, even when the unit changes
    // direction. Simulated time also freezes during a tactical pause.
    const reset = previous !== sim || pose.tick < previousTick;
    previous = sim;
    previousTick = pose.tick;
    const now = pose.tick * step;
    let k = 0;
    for (const u of sim.soldiers) {
      if (!time) break;
      const p = pose.soldiers[u.id];
      const horse = u.group.horse;
      if (p.hit > 0.08) {
        const t = (1 - p.hit) * 0.23;
        const x = p.x + Math.sin(u.knockYaw) * 0.35,
          z = p.z - Math.cos(u.knockYaw) * 0.35;
        points.setXYZ(k, x, elevation(x, z) + (horse ? 1.67 : 1.18) + 2.2 * t - 8 * t * t, z);
        impacts.setX(k++, p.hit);
      } else if (horse || u.id % 3 === 0) {
        const print = prints[u.id];
        const foot = Math.floor(p.stride / Math.PI + 0.5);
        if (reset) print.at = -Infinity;
        else if (foot !== print.foot && p.gait > 0.52 && u.hp > 0 && sim.started) {
          print.x = p.x;
          print.z = p.z;
          print.at = now;
        }
        print.foot = foot;
        const age = (now - print.at) / 0.45;
        if (age >= 1) continue;
        points.setXYZ(k, print.x + age * 0.18, elevation(print.x, print.z) + 0.1 + age * 0.54, print.z);
        impacts.setX(k++, -(horse ? 0.34 : 0.23) * (1 - age) ** 2);
      }
    }
    points.needsUpdate = true;
    impacts.needsUpdate = true;
    effects.setDrawRange(0, k);
  };
}
