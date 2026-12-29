import * as THREE from "three";
import { sunlight } from "./light";
import { createArmy } from "./army";
import { createCoast } from "./terrain";
import { createMarkers } from "./markers";
import { focusHeight } from "./camera.mjs";

export function createView(canvas, context) {
  const renderer = new THREE.WebGLRenderer({ canvas, context, antialias: true, alpha: false });
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xffe5be);
  const perspective = new THREE.PerspectiveCamera(40, 1, 0.25, 280);
  const overview = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 420);
  const sun = sunlight(canvas.clientWidth < 740);
  const coast = createCoast(scene, sun);
  const army = createArmy(scene, sun);
  const markers = createMarkers(scene, sun);
  let lastWidth = 0,
    lastHeight = 0;
  return {
    draw(sim, time, selected, view, ratio, pose = sim) {
      const { width, height, angle, tilt, x, z, unit } = view;
      const w = Math.round(width * ratio),
        h = Math.round(height * ratio);
      if (w !== lastWidth || h !== lastHeight) {
        renderer.setSize(w, h, false);
        lastWidth = w;
        lastHeight = h;
      }
      const camera = view.lens ? perspective : overview;
      if (view.lens) {
        camera.aspect = width / height;
        camera.fov = (2 * Math.atan(height / (2 * unit * view.lens)) * 180) / Math.PI;
      } else {
        camera.right = width / (unit * 2);
        camera.left = -camera.right;
        camera.top = height / (unit * 2);
        camera.bottom = -camera.top;
      }
      camera.updateProjectionMatrix();
      const radius = view.lens || 185;
      const distance = radius * Math.cos(tilt);
      const base = focusHeight(view);
      camera.position.set(
        x + distance * Math.sin(angle),
        radius * Math.sin(tilt) + base,
        z + distance * Math.cos(angle),
      );
      camera.lookAt(x, base, z);
      coast.clock.value = time;
      coast.focus.value = view.lens;
      army.update(sim, time, selected, view, pose);
      markers(sim, time, selected, angle, unit * ratio, pose);
      sun.draw(renderer, scene);
      renderer.render(scene, camera);
    },
    dispose() {
      scene.traverse((o) => {
        if (o.isInstancedMesh) o.dispose();
        o.geometry?.dispose();
        o.material?.dispose();
      });
      sun.dispose();
      coast.dispose();
      army.dispose();
      renderer.dispose();
    },
  };
}
