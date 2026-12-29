import { createMotion } from "./motion.mjs";
import { step } from "./simulation.mjs";
import { frame, track, follow } from "./camera.mjs";
import { controls } from "./controls.mjs";
import { createMap, guides } from "./tactics";
import { createMatch } from "./replay.mjs";

// Independent clocks for drawing and simulation. Inactive tabs accrue no
// time debt and stationary deployments don't run the collision loop.
export async function mount(canvas, overlay, game, signal) {
  const gl = canvas.getContext("webgl2", {
    antialias: true,
    alpha: false,
    powerPreference: "high-performance",
  });
  const create = gl ? (await import("./renderer")).createView : createMap;
  if (signal.aborted) return;
  const renderer = create(canvas, gl);
  const context = overlay.getContext("2d");
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  const input = controls(canvas, game);
  const motion = createMotion();
  let after = 0;
  let last = 0,
    scheduled,
    elapsed = 0,
    accumulator = 0,
    report = 0,
    quality = 1,
    slowFrames = 0;
  let recording = false,
    cap = 1;
  function resize() {
    const width = Math.max(1, canvas.clientWidth),
      height = Math.max(1, canvas.clientHeight);
    game.view = frame(width, height);
    cap = Math.min(devicePixelRatio, 1.85, Math.sqrt(2500000 / (width * height)));
    overlay.width = Math.round(width * cap);
    overlay.height = Math.round(height * cap);
    game.dirty = true;
  }
  resize();
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  const schedule = () => {
    scheduled = requestAnimationFrame(paint);
  };
  function paint(now) {
    if (signal.aborted) return;
    schedule();
    if (document.hidden || recording) {
      last = 0;
      return;
    }
    const { match, paused, speed } = game;
    const dt =
      last && game.previous === game.match && game.wasPaused === game.paused ? (now - last) / 1000 : 0;
    input.update(Math.min(dt, 0.06));
    if (!game.dirty && (paused || match.sim.over || !match.active)) {
      if (paused || reduced.matches || (match.sim.over ? after >= 0.6 : dt < 1 / 24)) return;
    }
    // Drop pixel density first on low-power GPUs, never remove troops.
    if (last && match.active && !paused && dt < 0.25) {
      slowFrames = Math.max(0, slowFrames + (dt > 0.032 ? 1 : -1));
      if (slowFrames > 14 && quality > 0.65) {
        quality = Math.max(0.65, quality * 0.85);
        slowFrames = 0;
      }
    }
    last = now;
    if (game.previous !== match) {
      accumulator = 0;
      after = 0;
      game.previous = match;
    }
    game.wasPaused = paused;
    const wasOver = match.sim.over;
    if (!paused && !wasOver) {
      elapsed += Math.min(dt, 0.2);
      if (match.active) {
        accumulator += Math.min(dt, 0.25) * speed;
        while (accumulator >= step && match.active) {
          motion.remember(match.sim);
          match.step();
          accumulator -= step;
        }
      } else accumulator = 0;
    }
    if (match.sim.over) after = reduced.matches ? 0.6 : after + Math.min(dt, 0.08);
    const pose = motion.sample(match.sim, match.active ? accumulator / step : 1, after);
    if (game.view.follow) track(game, reduced.matches || paused ? 0 : dt, pose);
    if (game.dirty || (!wasOver && match.sim.over) || now - report > 110) {
      game.report();
      report = now;
    }
    game.dirty = false;
    renderer.draw(
      match.sim,
      reduced.matches ? 0 : elapsed,
      game.selected,
      game.view,
      match.active && !paused ? cap * quality : cap,
      pose,
    );
    guides(context, game, cap, pose);
  }

  // Reuse the GPU context for export. The live game is left untouched.
  game.capture = () => {
    const { sim, history } = game.match;
    const playback = createMatch(sim.red, history);
    const clipMotion = createMotion();
    const view = frame(1280, 720);
    view.unit *= 1.05;
    const close = frame(1280, 720);
    follow(close);
    const start = history.find((entry) => entry.cmd.type === "start")?.at || 0;
    const contact = Math.min(sim.tick - 1, start + 96);
    const camera = { view: close, match: playback, selected: 255 };
    recording = true;
    return {
      draw(progress, tail = 0) {
        // Establish the formations, cut to the charging line, then pull
        // out to show the full maneuver and the final score.
        const during = progress > 0.16 && progress < 0.48 && gl;
        const at =
          progress < 0.48
            ? (contact * progress) / 0.48
            : contact + ((sim.tick - contact) * (progress - 0.48)) / 0.52;
        const end = Math.min(sim.tick, Math.ceil(at));
        while (playback.sim.tick < end && !playback.sim.over) {
          // A time-lapse can cross many ticks per frame. Only the last
          // pair is visible, so keep one snapshot for interpolation.
          if (playback.sim.tick === end - 1) clipMotion.remember(playback.sim);
          playback.step();
        }
        const pose = clipMotion.sample(playback.sim, 1 + at - end, tail);
        if (during) {
          track(camera, 0, pose);
          close.angle = 2.35 - progress * 1.3;
          close.tilt = 0.405;
        }
        renderer.draw(playback.sim, pose.tick * step, 255, during ? close : view, 1, pose);
        return { canvas, sim: playback.sim };
      },
      finish() {
        recording = false;
        game.dirty = true;
      },
    };
  };
  canvas.addEventListener(
    "webglcontextlost",
    (event) => {
      event.preventDefault();
      game.paused = true;
      game.notify("Graphics interrupted. Battle paused.");
    },
    { signal },
  );
  canvas.addEventListener(
    "webglcontextrestored",
    () => {
      game.dirty = true;
    },
    { signal },
  );
  document.addEventListener(
    "visibilitychange",
    () => {
      last = 0;
      game.dirty = true;
    },
    { signal },
  );
  game.display = gl ? "3D" : "Tactical map";
  game.dirty = true;
  schedule();
  signal.addEventListener(
    "abort",
    () => {
      cancelAnimationFrame(scheduled);
      observer.disconnect();
      input.dispose();
      renderer.dispose();
    },
    { once: true },
  );
}
