import { createInkSea, createSplashes, splashShader } from "./splash.mjs";

// Only the band of sea gets a canvas. The printed coast, boat and people stay
// on their own layer. All positions are fractions of the corresponding band.
const vertex = `
  attribute vec2 point;
  varying vec2 uv;
  void main() {
    uv = vec2(point.x, -point.y) * .5 + .5;
    gl_Position = vec4(point, 0., 1.);
  }
`;

// The upper half of the lighthouse canvas is the harbor. The lower half
// looks back up at the same swell from just beneath the surface.
const swell = `
  vec4 waterline(vec2 p) {
    float x = p.x, t = time;
    float phase = 2.8*x - 1.46*t + .41*sin(1.28*x + .74*t);
    float crossWave = 4.94*x + 1.73*t + .57*sin(phase);
    float rise = .06*sin(phase) + .014*sin(2.*phase+.73) + .031*sin(crossWave);
    float d = p.y - .78 - (.34 + .44*wind)*rise;

    // Break up the face with short waves travelling across the long ones.
    vec3 chop = noise(vec2(x*4. - t, 13.*d + .46*t)) - .5;
    vec2 q = vec2(x*9. + t*.83, 36.*d - t + .93*sin(phase)) + chop.xy*1.4;
    vec3 ripple = noise(q) - .5;
    vec3 froth = noise(q*2.8 + ripple.xy*1.3 - vec2(2.*t, 0.));
    float face = d + .044*chop.x + .017*ripple.y;
    float light = .5 + .3*cos(phase+.64) + .2*cos(crossWave);
    float speckle = noise(gl_FragCoord.xy).g;

    // Close parallel cuts in the crest, opening into broken streaks of
    // light on the underside. Both follow the same moving waterline.
    float cuts = .5 + .5*cos(208.*d + 11.*d*sin(crossWave) + 2.*chop.y);
    float lines = cuts*cuts * bell((d-.02)*8.5);
    float lip = bell((face+.091)*86.) * (.32+.68*froth.x);
    float caustic = bell(9.*(ripple.x+.38*chop.z+.42*(froth.y-.5)));
    float scatter = smoothstep(.05,.64,.68*chop.x+ripple.z+.31*froth.x);
    float shimmer = scatter*(.37+.63*caustic) * bell((face-.21)*4.8);
    float glow = (.45+.55*light) * (.8+.4*speckle);
    float shaft = bell((uv.x-.26)*4.8) * bell((face-.28)*5.);

    vec3 color = mix(vec3(.012,.18,.31), vec3(.003,.09,.2), smoothstep(-.18,.23,d));
    color += vec3(.02,.15,.18)*glow*bell(5.*face);
    color += vec3(.26,.53,.52)*shaft*(.46+.29*chop.y+.25*ripple.z);
    color += vec3(.73,.91,.91)*glow*(.31*lines+.62*lip+(.77+.6*shaft)*shimmer);
    color += .033*(speckle-.5);
    float fade = 1. - smoothstep(.94,1.6,p.y);
    float opacity = smoothstep(.5,.71,p.y)*(.92-.50*smoothstep(.04,.33,d));
    return vec4(color, fade * min(1.,opacity+.36*shimmer));
  }
`;

const fragment = (interactive, pharos) => `
  precision highp float;
  varying vec2 uv;
  uniform sampler2D grain;
  uniform float time, wind, aspect, pixel, travel;
  uniform bool portrait;
  uniform int scene;
  const int BEACH = 0, HARBOR = 1, GROVE = 2, PHAROS = 3;

  // Filtered, tileable noise in three independent channels.
  vec3 noise(vec2 p) { return texture2D(grain, (p + .5) / 256.).rgb; }
  float bell(float x) { return exp(-x*x); }
  ${pharos ? swell : ""}

  // Gently curving high-water marks of the two beach prints.
  float coast(float x) {
    if (portrait) return .867 - .13 * (x-.48) * (x-.48);
    return .827 + .081 * smoothstep(.25,.74,x) - .028 * smoothstep(.82,1.,x);
  }

  float breakerPhase(float along) {
    return time*1.1 + .84*sin(along*1.24+time*.22) + .56*cos(along*2.65-time*.31);
  }
  float shoreline(float x, float along) {
    return coast(x) - .018 + .026 * sin(along * 2.6)
           + .015 * sin(along * 5.4 + .7) + .008 * cos(along * 10.3);
  }
  float runup(float shore, float phase) {
    return shore + (.032 + .017*wind)*sin(phase) + .012*sin(phase*2.+1.);
  }
  ${interactive ? splashShader : ""}

  float openSea(float x, float y) {
    // Keep the static silhouettes out of the wave field, including the oars.
    if (scene == GROVE) {
      float land = smoothstep(.16+.10*y,.20+.10*y,x) * (1.-smoothstep(.74+.7*y,.78+.7*y,x));
      float sail = smoothstep(.46,.48,x) * (1.-smoothstep(.51,.53,x));
      return land * mix(1.,smoothstep(.04,.12,y),sail) * (1.-smoothstep(.48,.95,y));
    }
    if (scene == PHAROS) {
      // The ships sit at the top of the painted water. Let the moving
      // reflections dissolve before the engraving curls into lines.
      return smoothstep(.04,.22,y) * (1.-smoothstep(.34,.5,y));
    }
    if (scene == HARBOR) {
      float land = .246 - .36*y + .045*cos(y*6.);
      float hull = smoothstep(.634,.69,x) * (1.-smoothstep(.91,.965,x));
      return smoothstep(land,land+.075,x) * mix(1.,smoothstep(.56,.74,y),hull);
    }
    float cliff = portrait ? .72 : .81;
    return 1. - smoothstep(cliff,cliff+.04,x) * (1.-smoothstep(.18,.27,y));
  }

  void main() {
    float x = uv.x, y = uv.y;
    ${pharos ? `
    y *= 2.;
    if (y >= 1.6) discard;
    if (y >= .5) {
      gl_FragColor = waterline(vec2(x*aspect, y));
      return;
    }` : ""}
    // Track along the shore with the infantry. Keep the sun's reflection
    // in screen space while the sandbars and their foam move past it.
    float along = x * aspect + travel;
    float shore = shoreline(x,along);
    float mask = openSea(x,y) * smoothstep(0.,.056,y);
    if (mask < .001 || (scene == BEACH && y > .954)) discard;
    bool harbor = scene == HARBOR || scene == PHAROS;
    float sun = scene == GROVE ? .49 : harbor ? .431 : (portrait ? .718 : .765);

    // A perspective projection compresses the wave periods at the horizon.
    // Two trains of swell cross the prevailing wind at different angles.
    float depth = .30 + .88*y;
    vec2 sea = vec2(((x-.5)*aspect + travel*y*y)/depth, -2.6/depth);
    vec2 drift = vec2(.22,-.36) * time;
    vec3 chop = noise(sea * vec2(2.6, 8.) + drift);
    vec3 ripple = noise(sea * vec2(13., 31.) + vec2(-.38,-1.04)*time);
    float wave = 13.*sea.y + .76*sea.x - 1.24*time + 1.35*chop.y;
    float crossSea = 19.4*sea.y - 1.84*sea.x - 1.63*time + chop.z;
    float slope = .52*sin(wave) + .30*sin(crossSea) + .34*(chop.r-.5);
    vec3 impact = vec3(0.);
    vec2 spray = vec2(0.);
    ${interactive ? `
    if (splashCount > 0) {
      impact = disturb(sea,depth,chop,ripple,slope,spray);
      // Bend the reflected wave texture before calculating whitecaps and
      // glints. The moving front has a dark trough and a sunlit face.
      vec2 bend = vec2(impact.y,impact.x);
      if (dot(bend,bend) > .0001) {
        ripple = noise((sea+.075*bend)*vec2(13.,31.)+vec2(-.38,-1.04)*time);
        slope += impact.y;
      }
    }` : ""}
    float crest = slope + (ripple.x-.5)*(.32+.36*wind);
    float high = smoothstep(.54,1.,crest);
    float comb = smoothstep(.62,.99,ripple.y + .32*crest);
    float speckle = noise(gl_FragCoord.xy).z;
    float ink = noise(gl_FragCoord.xy * vec2(.175,.6)).x - .5;

    vec3 deep = harbor ? vec3(.008,.082,.25) : vec3(.018,.12,.38);
    vec3 light = harbor ? vec3(.38,.55,.83) : vec3(.32,.63,.98);
    if (scene == PHAROS) {
      deep = vec3(.003,.10,.22);
      light = vec3(.35,.68,.78);
    }
    vec3 foam = harbor ? vec3(1.,.90,.74) : vec3(1.,.97,.89);
    float ripples = .5 + .34*crest + .18*(chop.g-.5);
    vec3 color = mix(deep,light,smoothstep(.26,.96,ripples));
    float opacity = (.08+.24*abs(slope))*(.68+wind*.75) + .27*abs(impact.y);
    float whitecap = high*comb*(.26+.45*wind);
    color = mix(color,foam,whitecap);
    opacity += whitecap;

    // The path of reflected light widens towards the viewer. Its glints
    // travel on the sun-facing slopes, never as independently blinking dots.
    float width = (.026 + .077*y) * (portrait ? 1.72 : 1.);
    // On the lighthouse coast the reflections move with the individual ships.
    float shaft = scene == PHAROS ? 0. : bell((x-sun+.018*(chop.y-.5))/width);
    float shine = smoothstep(.67,.96, .53*ripple.b+.32*chop.z+.38*crest+.09*speckle);
    float glint = shaft * (.08 + shine*1.55) + shine*.27;
    color = mix(color,foam,clamp(glint*1.8,0.,1.));
    opacity += glint;

    ${interactive ? `
    // Refract the actual ink under the live waves, including the streaks
    // of reflected sunlight. Undisturbed pixels still use the original print.
    float bendAmount = smoothstep(.015,.29,length(impact.xy));
    if (bendAmount > 0. && waterBand.y > 0. && opacity < 1.) {
      vec2 offset = clamp(impact.xy,-1.,1.) * vec2(.049/aspect,.034) * depth;
      vec2 sampleUv = clamp(uv + offset,vec2(0.,.02),vec2(1.,.76));
      sampleUv.y = waterBand.x + sampleUv.y*waterBand.y;
      vec3 reflected = texture2D(painting,sampleUv).rgb;
      float inkAlpha = bendAmount * (1.-opacity);
      opacity += inkAlpha;
      color = mix(color,reflected,inkAlpha/opacity);
    }` : ""}

    // Successive breakers roll in, dissolve into lace and drain back.
    // The beach remains visible through the last film of water.
    float wet = 1.;
    if (scene == BEACH && y > .48) {
      float phase = breakerPhase(along);
      vec3 lace = noise(vec2(along*19. + .3*time, y*55. - .6*time));
      vec3 froth = noise(vec2(along*68. + time, y*115. - 1.2*time));
      float edge = runup(shore,phase) + .011*(chop.y-.5) + .015*(lace.r-.5);
      edge = min(edge, portrait ? .931 : .906);
      float gap = edge - y + .018*impact.x;
      float line = (.7*lace.b+.3*froth.b-.5)*.026 + .008*(speckle-.5);
      float roll = sin(29.*(y-shore)-phase*1.81 + .56*chop.g + .44*lace.y - 2.1*impact.x);
      float breaker = smoothstep(.87,1.,roll)*(1.-smoothstep(.02,.20,abs(gap-.115)));
      float surf = smoothstep(.24,.6,lace.r*.4+froth.r*.34+comb*.26);
      float lip = bell((gap+line)/(.012+pixel)) + .45*bell((gap+line-.024)/.025);
      float bubbles = smoothstep(.32,.90, froth.g*.66+lace.g*.34+speckle*.16);
      float wash = smoothstep(-.038,.016,gap);
      wet = wash;
      float fringe = clamp(lip*(.49+.66*bubbles) + .72*breaker*surf,0.,1.);
      float damp = smoothstep(-.105, -.005, gap + .018*(lace.g-.5));
      vec3 sand = vec3(.99,.929,.843) + .038*(speckle-.5);
      sand -= vec3(.15,.108,.055) * damp * (.72-.25*cos(phase));
      sand += .07 * damp * smoothstep(.68, .9, froth.r);
      vec3 shallows = mix(vec3(.046,.245,.63), vec3(.60,.76,.96),
                           .19+.26*chop.y+.25*ripple.y+.17*roll+.40*(speckle-.5)+.24*ink);
      vec3 surfColor = mix(sand,shallows,wash);
      surfColor -= vec3(.16,.13,.065)*bell((gap+line+.022)/(.008+pixel))*(.35+froth.g);
      surfColor = mix(surfColor,foam,fringe);
      float cover = smoothstep(.65,.90,y/shore);
      color = mix(color,surfColor,cover);
      color = mix(color,foam,fringe*(1.-cover));
      opacity = mix(opacity,1.,cover) + fringe;
      mask *= 1.-smoothstep(.923,.954,y);
    }
    if (impact.z > 0. || spray.x > 0.) {
      float froth = clamp(impact.z*wet*(.47+.46*speckle),0.,1.);
      color = mix(color,foam,froth);
      opacity = min(1.,opacity + froth);
      vec3 plume = mix(light,foam,clamp(.13+spray.y+.3*ink,0.,1.));
      float coverage = spray.x*wet;
      opacity = mix(opacity,1.,coverage);
      color = mix(color,plume,coverage/max(.001,opacity));
    }
    gl_FragColor = vec4(color, min(opacity,1.)*mask);
  }
`;

// Use a single texture lookup for each noise octave instead of hashing four
// cells for every pixel of every frame. A fixed seed avoids jumps on resize.
function noisePixels() {
  const data = new Uint8Array(256 * 256 * 4);
  let seed = 17;
  for (let i = 0; i < data.length; i++) {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    data[i] = seed >>> 24;
  }
  return data;
}

const scenes = { beach: 0, harbor: 1, grove: 2, pharos: 3 };

export function createSea(canvas, scene) {
  const gl = canvas.getContext("webgl", {
    antialias: false, depth: false, premultipliedAlpha: false, powerPreference: "low-power",
  });
  if (!gl) return scene === "beach" ? createInkSea(canvas) : null;
  const splashes = scene === "beach" ? createSplashes() : null;
  const program = gl.createProgram();
  const pharos = scene === "pharos";
  for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment(!!splashes, pharos)]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program);
    return null;
  }
  gl.useProgram(program);
  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1, 3,-1, -1,3]), gl.STATIC_DRAW);
  const point = gl.getAttribLocation(program, "point");
  gl.enableVertexAttribArray(point);
  gl.vertexAttribPointer(point, 2, gl.FLOAT, false, 0, 0);
  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 256, 256, 0, gl.RGBA, gl.UNSIGNED_BYTE, noisePixels());
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  const location = name => gl.getUniformLocation(program, name);
  const time = location("time");
  const travel = location("travel");
  const wind = location("wind");
  const splashCount = location("splashCount");
  const origins = location("splashes[0]");
  const waterBand = location("waterBand");
  let waveTime = 0, camera = 0;
  let painting, source, portraitPrint;
  gl.uniform1i(location("scene"), scenes[scene]);
  return {
    get spraying() { return splashes?.spraying; },
    splash(x, y, print, bounds) {
      if (!splashes) return;
      splashes.add(x, y, waveTime, camera);
      // Upload the already decoded illustration only on the first impact
      // and when the responsive picture changes between portrait and wide.
      if (!print?.complete || !print.naturalWidth || source === print.currentSrc) return;
      if (Math.max(print.naturalWidth, print.naturalHeight) > gl.getParameter(gl.MAX_TEXTURE_SIZE)) return;
      const box = print.getBoundingClientRect();
      if (!box.height) return;
      source = print.currentSrc;
      painting ??= gl.createTexture();
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, painting);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, print);
      gl.activeTexture(gl.TEXTURE0);
      gl.uniform1i(location("painting"), 1);
      gl.uniform2f(waterBand, (bounds.top - box.top) / box.height, bounds.height / box.height);
    },
    resize(portrait) {
      // Never refract the previous coastline while <picture> is switching.
      if (source && portrait !== portraitPrint) {
        source = null;
        gl.uniform2f(waterBand, 0, 0);
      }
      portraitPrint = portrait;
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform1f(location("aspect"), canvas.width / canvas.height * (pharos ? 2 : 1));
      gl.uniform1f(location("pixel"), 1 / canvas.height);
      gl.uniform1i(location("portrait"), portrait);
    },
    draw(t, breeze, distance = 0, dt = 0) {
      waveTime = t;
      camera = distance * .56;
      gl.uniform1f(time, t);
      gl.uniform1f(travel, camera);
      gl.uniform1f(wind, breeze);
      if (splashes) {
        const count = splashes.advance(dt, t, camera, canvas.width / canvas.height);
        gl.uniform1i(splashCount, count);
        if (count) gl.uniform4fv(origins, splashes.uniforms);
      }
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    destroy() {
      // Pausing mid-impact should reveal the print without freezing spray in the air.
      if (splashes || pharos) gl.clear(gl.COLOR_BUFFER_BIT);
      if (painting) gl.deleteTexture(painting);
      gl.deleteTexture(texture);
      gl.deleteBuffer(buffer);
      gl.deleteProgram(program);
    },
  };
}
