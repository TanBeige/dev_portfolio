// A fixed number of disturbances can interfere without allocating per frame.
export const MAX_SPLASHES = 4;
const LIFETIME = 2.4;

export function createSplashes() {
  const hits = [];
  const uniforms = new Float32Array(MAX_SPLASHES * 4);
  let sequence = 0;
  return {
    uniforms,
    get spraying() { return hits.length > 0 && hits[hits.length - 1].age < .65; },
    add(x, y, time, travel) {
      if (hits.length === MAX_SPLASHES) hits.shift();
      // Keep the origin in the water even on the horizon or the wet sand.
      hits.push({ x, y: Math.max(.05, Math.min(.84, y)), time, travel, age: 0, seed: ++sequence % 251 });
    },
    advance(dt, time, travel, aspect) {
      // Gravity runs in real seconds. The current follows the wind-driven
      // swell clock and the same tracking shot as the painted sandbars.
      for (const hit of hits) hit.age += dt;
      while (hits.length && hits[0].age >= LIFETIME) hits.shift();
      for (let i = 0; i < hits.length; i++) {
        const hit = hits[i];
        const depth = .30 + .88 * hit.y;
        const flow = time - hit.time;
        // Invert the sea projection after moving the foam shoreward in
        // world space, a little slower than the crests (1.24 / 13).
        const z = 2.6 / depth - .064 * flow;
        const camera = (travel - hit.travel) * hit.y * hit.y;
        uniforms[4 * i] = hit.x - (camera + .018 * flow * depth) / aspect;
        uniforms[4 * i + 1] = (2.6 / z - .30) / .88;
        uniforms[4 * i + 2] = hit.age;
        uniforms[4 * i + 3] = hit.seed;
      }
      return hits.length;
    },
  };
}

// On devices without WebGL, use short strokes of ink for both the passing
// crests and the disturbed surface. Coordinates are in water-band heights.
export function createInkSea(canvas) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  const hits = createSplashes();
  let time = 0, travel = 0, cliff;
  function swell(x, y) {
    return .64 * Math.sin(32 * y + 2 * x - 1.4 * time) +
      .36 * Math.sin(53 * y - 4 * x - 2 * time);
  }
  return {
    get spraying() { return hits.spraying; },
    splash(x, y) { hits.add(x, y, time, travel); },
    resize(portrait) { cliff = portrait ? .72 : .81; },
    draw(t, wind, distance = 0, dt = 0) {
      time = t;
      travel = distance * .56;
      const { width, height } = canvas;
      const aspect = width / height;
      const thin = Math.max(1 / height, .005);
      const count = hits.advance(dt, time, travel, aspect);
      ctx.setTransform(height, 0, 0, height, 0, 0);
      ctx.clearRect(0, 0, aspect, 1);
      ctx.fillStyle = "#fff7e4";
      for (let i = 1; i < aspect * 32; i++) {
        const x = (i * .618 % 1) * aspect;
        const y = .04 + (i * .347 % 1) * .74;
        if (x > cliff * aspect && y < .23) continue;
        const light = Math.max(0, swell(x, y));
        ctx.globalAlpha = light * light * (.28 + .42 * wind);
        ctx.fillRect(x, y, .025 + .1 * light, thin);
      }
      for (let i = 0; i < count; i++) {
        const x = hits.uniforms[4 * i] * aspect, y = hits.uniforms[4 * i + 1];
        const age = hits.uniforms[4 * i + 2], seed = hits.uniforms[4 * i + 3];
        const depth = .30 + .88 * y;
        const radius = age * (.78 + .44 / (1 + age));
        // Broken wavelets bend with the same swell as the highlights.
        for (let j = 0; j < 210; j++) {
          const angle = j * 2.4 + seed;
          // A pocket of foam lingers inside the receding wake.
          const r = radius * ((j % 3 ? .8 : .14) + .19 * Math.sin(j * 1.7));
          const u = x + Math.cos(angle) * r * depth;
          const v = y + Math.sin(angle) * r * depth * depth / 2.29;
          if (v < .02 || v > .86 || (u > cliff * aspect && v < .23)) continue;
          const tilt = swell(u, v);
          ctx.globalAlpha = (.45 + .36 * tilt) * (1 - age / LIFETIME) ** 2;
          ctx.fillRect(u, v + .018 * tilt, .014 + .042 * Math.sin(j) ** 2, thin);
        }
        if (age >= .55) continue;
        for (let j = 0; j < 140; j++) {
          const side = Math.cos(j * 2.4) * (.7 + .44 * Math.sin(j + seed));
          const rise = age * (1.58 + .86 * Math.sin(j * 8 + seed) + .45 * Math.abs(side) - 6.2 * age);
          if (rise < 0) continue;
          const u = x + depth * age * (1.34 * side - .55 * wind * age);
          const v = y - depth * rise * Math.min(1, y * 4);
          if (u > cliff * aspect && v < .23) continue;
          ctx.globalAlpha = .47 + .33 * Math.sin(j);
          ctx.fillRect(u, v, thin * 1.3, thin * (1.6 + Math.sin(j * 4)));
        }
      }
    },
    destroy() { ctx.clearRect(0, 0, canvas.width, canvas.height); },
  };
}

// Included only in the interactive beach shader, after the sea projection.
export const splashShader = `
  uniform int splashCount;
  uniform vec4 splashes[${MAX_SPLASHES}];
  uniform sampler2D painting;
  uniform vec2 waterBand;

  // Look up a droplet by tracing the fragment back along its ballistic
  // arc. Each cell holds one stable launch velocity, even as the fan opens.
  float droplets(vec2 p, float t, float seed, float px) {
    vec2 velocity = (p + vec2(0.,6.2*t*t)) / max(t,.025);
    // Sample by launch angle to cluster the beads along the crown.
    vec2 cell = floor(vec2(atan(velocity.x,max(.001,velocity.y)),length(velocity))*vec2(14.,6.));
    vec3 rand = noise(cell + vec2(seed,83.));
    vec2 polar = (cell + .075 + .85*rand.xy) / vec2(14.,6.);
    vec2 launch = vec2(sin(polar.x),cos(polar.x))*polar.y;
    vec2 d = (velocity-launch)*t;
    vec2 speed = launch - vec2(0.,12.4*t);
    // A short streak only on the fastest drops.
    d -= dot(d,speed)*speed/(8.+dot(speed,speed));
    float size = .0035+.007*rand.r*rand.b;
    float bead = 1.-smoothstep(size*.32,size+.65*px,length(d));
    float energy = length(launch*vec2(1.38,.96));
    return bead*smoothstep(.29,.69,rand.z)*smoothstep(.75,1.8,launch.y)
           * (1.-smoothstep(2.28,3.33,energy))*smoothstep(-.024,.034,p.y)
           * smoothstep(.025,.095,t);
  }

  // Draw the crown in the vertical plane, with positive Y pointing up.
  vec2 sprayAt(vec2 p, float t, float seed, float px) {
    float fall = 6.2*t*t;
    vec3 bias = noise(vec2(seed,47.))-.5;
    p.x += .55*wind*t*t + (.38*bias.x+.14*wind)*p.y;
    float drop = droplets(p,t,seed,px);
    vec2 velocity = (p+vec2(0.,fall))/max(t,.035);
    // The sheet stretches as it rises. Thinner patches tear into spray
    // near the top, leaving a translucent blue underside against the sea.
    vec3 mist = noise(velocity*vec2(7.,5.)+seed);
    vec3 air = noise(velocity*vec2(19.,14.)-seed);
    float reach = .042+1.17*t;
    float u = (p.x+.028*(mist.g-.5))/(.69*reach+.58*max(0.,p.y));
    vec3 folds = noise(vec2(7.*u,seed+.58*velocity.y));
    float lip = t*(.91+.54*abs(u)+1.06*folds.x+.50*mist.b+.35*u*bias.y)-fall;
    float edge = smoothstep(-.03,.045,lip-p.y);
    float shell = (1.-smoothstep(.66,1.1,abs(u)+.18*(air.g-.5))) * edge;
    float foam = .42*air.x+.26*mist.b+.32*folds.z;
    shell *= smoothstep(.16,.62,foam+.17-p.y*.69);

    // Rebound when the cavity closes. Bend and taper the jet as it falls.
    float age = max(0.,t-.115);
    float height = age*(2.08-6.2*age);
    float spine = p.x+.28*bias.z*p.y+.028*(mist.r-.5);
    float column = bell(spine/(.024+.075*max(0.,1.-5.2*p.y)));
    column *= smoothstep(-.04,.03,height-p.y)*smoothstep(.0,.05,height);
    float body = max(shell,column)*smoothstep(-.04,.01,p.y+.021*(air.r-.5));
    float highlight = smoothstep(.32,.82,foam+.2*(1.-edge)+.5*p.y);
    float alpha = max(body*(.52+.48*highlight),drop);
    return vec2(alpha,max(highlight,drop))*(1.-smoothstep(.44,.59,t));
  }

  // X is water height, Y is the slope seen by the light, Z is entrained
  // foam. Add the waves before shading so opposing slopes can cancel.
  vec3 disturb(vec2 sea, float depth, vec3 chop, vec3 ripple, float swell, inout vec2 spray) {
    vec3 water = vec3(0.);
    for (int i = 0; i < ${MAX_SPLASHES}; i++) {
      if (i >= splashCount) break;
      vec4 hit = splashes[i];
      // Swash can retreat past a tap. Keep the foam on the moving lip.
      if (hit.y > .68) {
        float along = hit.x*aspect + travel;
        float edge = runup(shoreline(hit.x,along),breakerPhase(along));
        hit.y = min(hit.y,edge-.027);
      }
      float t = hit.z;
      vec2 delta = (uv-hit.xy)*vec2(aspect,1.);
      float at = .30+.88*hit.y;
      float radius = t*(.78 + .44/(1.+t));
      if (abs(delta.x) > (radius+.5)*depth) continue;
      // Measure distance along the receding water plane, in the same
      // coordinates as the swell. Its local tilt buckles the wavefront.
      vec2 plane = vec2(delta.x/depth,sea.y+2.6/at);
      vec2 shear = vec2(.105*(chop.x-.5)+.035*(ripple.r-.5),
                        .092*swell+.064*(chop.g-.5)+.028*(ripple.b-.5));
      plane += shear * (.52+.54*wind) * smoothstep(0.,.42,t);
      float r = length(plane);
      float front = r-radius;
      float decay = (1.-smoothstep(.32,${LIFETIME},t))/(1.+t*.9);
      float width = .085+.17*t;
      float envelope = bell((front+.64*width)/width) * decay;
      float phase = front*(39.-6.*t) - 4.*t;
      float ridge = cos(phase)*envelope;
      float facing = dot(plane,vec2(.34,.94))/max(r,.015);
      float tilt = sin(phase)*envelope*facing;
      float cavity = bell(r/(.064+.115*t)) * exp(-3.*t);
      water.x += ridge - cavity;
      water.y += 1.32*tilt - .75*cavity;

      // Patches of aerated water linger after the drops have fallen.
      if (r < .24+.67*t) {
        vec3 bubbles = noise(plane*vec2(34.,18.) + hit.w + .44*time);
        float aeration = bell(r/(.085+.34*t)) * (1.-smoothstep(.25,1.66,t));
        // A shorter, broken wave where the ejected water lands.
        float landing = bell((r-.74*t)/(.071+.14*t)) * bell((t-.405)/.175);
        vec3 froth = noise(plane*vec2(82.,39.) + 3.*bubbles.rg + hit.w);
        float fizz = .35*bubbles.g+.3*froth.b+.2*ripple.y+.15*chop.x;
        water.z += (aeration*1.38+.78*landing)*smoothstep(.31,.74,fizz);
        water.y += landing*(bubbles.b-.5);
      }
      water.z += max(ridge,0.) * (.19+.66*ripple.g+.43*swell);
      if (t < .62 && abs(delta.x)<at*.95 && delta.y<at*.12 && delta.y>-at*.56) {
        float scale = at*(.42+.58*smoothstep(.045,.26,hit.y));
        vec2 p = delta*vec2(1.,-1.)/scale;
        // Passing crests hide the base of the spray.
        p.y -= swell*.038*(1.-smoothstep(0.,.09,p.y));
        vec2 plume = sprayAt(p,t,hit.w*19.,pixel/scale);
        if (plume.x > spray.x) spray = plume;
      }
    }
    return water;
  }
`;
