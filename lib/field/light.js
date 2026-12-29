import * as THREE from "three";

// A single stable sun projection for the miniature battlefield. The depth
// pass uses the same vertex programs as the visible meshes, so even a pike,
// a moving hoof or a banner casts its own silhouette onto the slopes.
export function sunlight(compact) {
  const size = compact ? 1024 : 2048;
  const depth = new THREE.DepthTexture(size, size, THREE.UnsignedIntType);
  depth.compareFunction = THREE.LessEqualCompare;
  depth.magFilter = depth.minFilter = THREE.LinearFilter;
  const target = new THREE.WebGLRenderTarget(size, size, {
    depthTexture: depth,
    format: THREE.RedFormat,
    minFilter: THREE.NearestFilter,
    magFilter: THREE.NearestFilter,
  });
  const light = new THREE.OrthographicCamera(-61, 61, 51, -51, 20, 210);
  light.position.set(-71, 86, 43);
  light.lookAt(0, 0, 0);
  light.updateMatrixWorld();
  light.layers.set(1);
  const casters = [];
  const projection = new THREE.Matrix4().multiplyMatrices(light.projectionMatrix, light.matrixWorldInverse);
  return {
    uniforms: {
      sunDepth: { value: depth },
      sunMatrix: { value: projection },
      texel: { value: 1 / size },
    },
    cast(mesh) {
      mesh.layers.enable(1);
      const material = mesh.material;
      const shadow = new THREE.ShaderMaterial({
        vertexShader: material.vertexShader,
        fragmentShader: "void main(){ gl_FragColor=vec4(1.); }",
        uniforms: material.uniforms,
        defines: material.defines,
        colorWrite: false,
        side: THREE.DoubleSide,
      });
      casters.push({ mesh, material, shadow });
    },
    draw(renderer, scene) {
      for (const c of casters) c.mesh.material = c.shadow;
      renderer.setRenderTarget(target);
      renderer.render(scene, light);
      renderer.setRenderTarget(null);
      for (const c of casters) c.mesh.material = c.material;
    },
    dispose() {
      for (const c of casters) c.shadow.dispose();
      target.dispose();
    },
  };
}

export const sunVertex = `
  uniform mat4 sunMatrix;
  varying vec3 vSun;
  varying float vHaze;
  const vec3 sun = vec3(-.594,.719,.36);
  void locate(vec3 world, float bias) {
    vSun = (sunMatrix*vec4(world,1.)).xyz*.5+.5;
    vSun.z -= bias;
    vec4 eye = viewMatrix*vec4(world,1.);
    vHaze = isOrthographic ? 0. : .68*smoothstep(27.,88.,-eye.z);
    gl_Position = projectionMatrix*eye;
  }
`;

export const sunFragment = `
  uniform highp sampler2DShadow sunDepth;
  uniform float texel;
  varying vec3 vSun;
  varying float vHaze;
  float skyLight() {
    if(any(greaterThan(abs(vSun.xy-.5),vec2(.498)))) return 1.;
    vec2 d=vec2(.84,.32)*texel;
    return .25*(texture(sunDepth,vSun+vec3(d,0.))+
                texture(sunDepth,vSun-vec3(d,0.))+
                texture(sunDepth,vSun+vec3(-d.y,d.x,0.))+
                texture(sunDepth,vSun+vec3(d.y,-d.x,0.)));
  }
  vec3 atmosphere(vec3 color, float light) {
    vec3 shadow=mix(vec3(.664,.721,.809),vec3(1.),light);
    return mix(color*shadow, vec3(.97,.889,.736), vHaze);
  }
`;

export const litFragment =
  sunFragment +
  `
  varying vec3 vTint;
  void main(){gl_FragColor=vec4(atmosphere(vTint,skyLight()),1.);}
`;

// Very short contact shadows fill the gap beneath boots and hooves left
// by the depth bias of the sun pass. Quads follow the local tangent plane.
export function footShadows(scene, count) {
  const mesh = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
      vertexShader: `varying vec2 p; void main(){
        p=uv*2.-1.;gl_Position=projectionMatrix*viewMatrix*instanceMatrix*vec4(position,1.);
      }`,
      fragmentShader: `varying vec2 p; void main(){
        float fade=1.-smoothstep(.03,.87,dot(p,p));
        gl_FragColor=vec4(.14,.075,.057,.39*fade*fade);
      }`,
    }),
    count,
  );
  const m = new THREE.Matrix4();
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.frustumCulled = false;
  scene.add(mesh);
  return {
    add(i, pose, horse, y, gx, gz) {
      const w = horse ? 1.86 : 1.48,
        d = horse ? 3.16 : 1.39;
      const c = Math.cos(pose.yaw),
        s = Math.sin(pose.yaw);
      m.set(
        w * c,
        0,
        -d * s,
        pose.x,
        w * (c * gx + s * gz),
        1,
        d * (c * gz - s * gx),
        y + 0.021,
        w * s,
        0,
        d * c,
        pose.z,
        0,
        0,
        0,
        1,
      );
      mesh.setMatrixAt(i, m);
    },
    commit(n) {
      mesh.count = n;
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}
