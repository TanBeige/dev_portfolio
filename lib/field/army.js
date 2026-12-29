import * as THREE from "three";
import { soldier } from "./miniatures";
import { sunVertex, litFragment, footShadows } from "./light";
import { strength } from "./simulation.mjs";
import { elevation } from "./ground.mjs";

const vertex =
  sunVertex +
  `
  attribute vec4 paint;
  attribute vec4 pose;
  attribute vec4 motion;
  attribute vec4 state;
  attribute vec4 ground;
  uniform float clock;
  varying vec3 vTint;
  mat2 spin(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}

  // Move the support foot backwards at walking speed. Split the swing
  // between hip and knee, keeping each boot level through the plant.
  void stepFoot(inout vec3 p, float side, float phase, float gait) {
    float swing=side*sin(phase);
    float lift=max(0.,side*cos(phase));
    float foot=1.-smoothstep(.14,.77,p.y);
    float knee=1.-smoothstep(.03,.32,abs(p.y-.414));
    p.z-=gait*(.353*swing*foot+knee*(.048+.105*lift));
    p.y+=gait*(.159*lift*lift*foot+.035*knee);
  }

  void main() {
    float part=mod(paint.w,32.);
    float phase=pose.w, gait=motion.x;
    float stride=sin(phase)*gait;
    float thrust=smoothstep(.08,.96,motion.z);
    float fall=smoothstep(0.,1.,motion.w*motion.w);
    float bob=(.031+.028*MOUNT)*gait*(.5-.5*cos(phase*2.))+
      .012*sin(clock*2.63+state.w*6.28);
    vec3 p=position, n=normal;
    mat2 heading=spin(pose.z);
    float uphill=dot(heading*vec2(0.,-1.),ground.yz);
    if(part==4.){
      float swing=PIKE>.5 ? -motion.y*1.45-.103 : (MOUNT>.5? -motion.y*1.28-.24 : -.55-1.46*thrust);
      swing+=uphill*motion.y;
      mat2 rot=spin(mix(swing+.032*stride,-.07,fall));
      p.yz=rot*p.yz;
      n.yz=rot*n.yz;
      p+=vec3(.378,1.11+MOUNT*.78,-.154-.363*thrust);
    } else if(part==1. || part==2.){
      if(MOUNT<.5) stepFoot(p,part==1.?1.:-1.,phase,gait);
    } else if(part>=5. && part<=8.){
      float front=part<7.?1.:-1.;
      float s=part==5. || part==8.?1.:-1.;
      float t=phase+front*.33;
      float hoof=1.-smoothstep(.13,.93,p.y);
      float lift=max(0.,s*cos(t));
      p.z-=gait*(s*.545*sin(t)*hoof+front*.17*lift*(1.-smoothstep(.03,.36,abs(p.y-.47))));
      p.y+=gait*hoof*(.26*lift*lift);
    } else if(part==3.) {
      p.z+=.103*state.y-.095*thrust;
      p.y+=.04*state.y;
    } else if(part==9.) {
      p.z-=.354*thrust*smoothstep(-.01,.192,-p.z);
      p.y+=.033*thrust;
    } else if(part==10.){
      p.x+=sin(clock*3.+phase*.42)*.082*max(0.,1.23-p.y);
    }
    if(part==0. || part==3. || part==4. || part==9.) p.y+=bob;
    float upper=smoothstep(.35,1.54,p.y);
    p.z+=(state.y*.12-thrust*.129-gait*.066)*upper;
    if(motion.w>0.){
      // Drop about the axis perpendicular to the actual impact. Rotate
      // back out of hit space so an oblique strike tips the body sideways.
      mat2 align=spin(pose.z-ground.w);
      mat2 drop=spin(fall*1.56);
      p.xz=align*p.xz;
      n.xz=align*n.xz;
      p.yz=drop*p.yz;
      n.yz=drop*n.yz;
      p.y=mix(p.y,p.y*.36+.145,fall);
      heading=spin(ground.w);
    }
    p.xz=heading*p.xz;
    n.xz=heading*n.xz;
    float foot=1.-smoothstep(.18,MOUNT>.5?1.56:.88,p.y);
    p.y+=ground.x+dot(ground.yz,p.xz)*mix(foot,1.,fall);
    p.xz+=pose.xy;

    vec3 dye=mix(vec3(.041,.231,.565),vec3(.78,.157,.089),state.x);
    vec3 color=paint.w>=32.?dye*paint.rgb:paint.rgb;
    vec3 eye=isOrthographic ? vec3(viewMatrix[0].z,viewMatrix[1].z,viewMatrix[2].z) : normalize(cameraPosition-p);
    float key=max(0.,dot(sun,n));
    float metal=step(.54,paint.r)*(1.-step(32.,paint.w));
    float shine=pow(max(0.,dot(n,normalize(sun+eye))),19.);
    float rim=pow(1.-abs(clamp(dot(n,eye),-1.,1.)),3.);
    vec3 lit=vec3(.732,.744,.81)+key*vec3(.44,.393,.327);
    lit+=vec3(.088,.06,.019)*max(0.,-n.y);
    vTint=color*(lit+state.w*.085-.05)+vec3(1.,.926,.75)*(shine*(.042+.33*metal)+.075*rim);
    vTint+=vec3(.32,.25,.098)*state.z+vec3(.375,.19,.053)*state.y;
    vTint*=.71+.29*smoothstep(.01,.85,p.y-ground.x);
    vTint=mix(vTint,vec3(.678,.51,.355),fall*.59);
    locate(p,.00043+.00041*(1.-key));
  }
`;

// The instanced attributes are shared between the high and low detail meshes.
// Pose data for all 512 troops is 32 KiB. No per-soldier scene nodes or bones.
const stride = 16;
function batch(scene, sunlight, arm) {
  const capacity = arm === "horse" ? 32 : strength * 2;
  const data = new THREE.InstancedInterleavedBuffer(new Float32Array(capacity * stride), stride);
  data.setUsage(THREE.DynamicDrawUsage);
  const shader = new THREE.ShaderMaterial({
    vertexShader: vertex,
    fragmentShader: litFragment,
    defines: { MOUNT: arm === "horse" ? "1." : "0.", PIKE: arm === "pike" ? "1." : "0." },
    uniforms: { ...sunlight.uniforms, clock: { value: 0 } },
    side: THREE.DoubleSide,
  });
  const geometry = [false, true].map((detail) => {
    const mesh = soldier(arm, detail);
    for (const [name, offset] of [
      ["pose", 0],
      ["motion", 4],
      ["state", 8],
    ]) {
      mesh.setAttribute(name, new THREE.InterleavedBufferAttribute(data, 4, offset));
    }
    mesh.setAttribute("ground", new THREE.InterleavedBufferAttribute(data, 4, 12));
    return mesh;
  });
  const draw = new THREE.Mesh(geometry[0], shader);
  draw.frustumCulled = false;
  scene.add(draw);
  sunlight.cast(draw);
  return { data, geometry, draw, count: 0 };
}

export function createArmy(scene, sunlight) {
  const units = {
    sword: batch(scene, sunlight, "sword"),
    pike: batch(scene, sunlight, "pike"),
    horse: batch(scene, sunlight, "horse"),
  };
  const batches = Object.values(units);
  const shade = footShadows(scene, strength * 2);
  return {
    update(sim, time, selected, view, pose) {
      for (let i = 0; i < batches.length; i++) batches[i].count = 0;
      let n = 0;
      const close = view.lens || view.unit > 23;
      const cs = Math.cos(view.angle),
        sn = Math.sin(view.angle);
      const dx = view.width / (2 * view.unit) + 5;
      const dz = view.height / (2 * view.unit * Math.sin(view.tilt)) + 6 + 4 / Math.tan(view.tilt);
      for (let i = 0; i < sim.soldiers.length; i++) {
        const u = sim.soldiers[i];
        const p = pose.soldiers[i];
        const x = p.x - view.x,
          z = p.z - view.z;
        const depth = x * sn + z * cs;
        const widen = view.lens ? Math.max(0, 1 - (depth * Math.cos(view.tilt)) / view.lens) : 1;
        if (Math.abs(x * cs - z * sn) > dx * widen + 4 || Math.abs(depth) > dz * widen + 4) continue;
        const b = units[u.arm],
          a = b.data.array;
        const k = b.count++ * stride;
        a[k] = p.x;
        a[k + 1] = p.z;
        a[k + 2] = p.yaw;
        a[k + 3] = p.stride;
        a[k + 4] = p.gait;
        a[k + 5] = p.tilt;
        a[k + 6] = p.attack;
        a[k + 7] = p.down;
        a[k + 8] = Number(u.side < 0);
        a[k + 9] = p.hit;
        a[k + 10] = u.side === 1 && selected !== 255 && selected & (1 << u.group.index) ? 0.56 : 0;
        a[k + 11] = ((i * 31) % 41) / 41;
        a[k + 12] = elevation(p.x, p.z);
        a[k + 13] = elevation(p.x + 0.5, p.z) - elevation(p.x - 0.5, p.z);
        a[k + 14] = elevation(p.x, p.z + 0.5) - elevation(p.x, p.z - 0.5);
        a[k + 15] = u.knockYaw;
        if (p.down < 0.8) shade.add(n++, p, u.group.horse, a[k + 12], a[k + 13], a[k + 14]);
      }
      shade.commit(n);
      for (let i = 0; i < batches.length; i++) {
        const b = batches[i];
        b.draw.geometry = b.geometry[close ? 1 : 0];
        b.draw.geometry.instanceCount = b.count;
        b.draw.material.uniforms.clock.value = time;
        b.draw.visible = b.count > 0;
        b.data.needsUpdate = true;
      }
    },
    dispose() {
      for (const b of batches) for (const geo of b.geometry) geo.dispose();
    },
  };
}
