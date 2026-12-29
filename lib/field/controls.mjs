import { frame, follow, track, aim, world, pick, zoom, clamp, project } from "./camera.mjs";
import { shortcuts } from "./orders.mjs";
import { plans } from "./plans.mjs";
import { blocked } from "./ground.mjs";

const actions = Object.fromEntries(Object.entries(shortcuts).map(([action, key]) => [key, action]));
const direct = Object.fromEntries(plans.map((plan) => [plan.key, plan]));
const moves = { arrowleft: "left", arrowup: "forward", arrowdown: "back", arrowright: "right" };

// Pointer, keyboard and Skydive all use the same order handlers.
export function controls(canvas, game) {
  const listeners = new AbortController();
  const listen = (target, type, fn, opts = {}) =>
    target.addEventListener(type, fn, { ...opts, signal: listeners.signal });
  let drag = null,
    pinch = null;
  const touches = new Map(),
    keys = new Set();
  const local = (event) => {
    const rect = canvas.getBoundingClientRect();
    return { x: event.clientX - rect.left, y: event.clientY - rect.top };
  };
  const gap = () => {
    const [a, b] = touches.values();
    return Math.max(1, Math.hypot(b.x - a.x, b.y - a.y));
  };
  function command(action) {
    const v = game.view;
    if (action === "home" || (action === "follow" && v.lens)) game.view = frame(v.width, v.height);
    else if (action === "follow" && game.display === "3D") {
      follow(v);
      track(game);
    }
    if (action === "closer" || action === "wider") zoom(v, action === "closer" ? 1.35 : 1 / 1.35);
    if (action === "turn") v.angle += Math.PI / 4;
    game.dirty = true;
  }
  game.camera = command;
  listen(canvas, "contextmenu", (e) => e.preventDefault());
  listen(
    canvas,
    "wheel",
    (e) => {
      e.preventDefault();
      const p = local(e);
      zoom(game.view, Math.exp(clamp(-e.deltaY * (e.deltaMode ? 0.034 : 0.0018), -0.53, 0.53)), p.x, p.y);
      game.dirty = true;
    },
    { passive: false },
  );
  listen(canvas, "pointerleave", () => {
    game.hover = null;
    game.terrainPoint = null;
    game.dirty = true;
  });
  listen(canvas, "pointerdown", (e) => {
    game.hover = null;
    game.terrainPoint = null;
    const p = local(e);
    canvas.setPointerCapture(e.pointerId);
    canvas.focus({ preventScroll: true });
    touches.set(e.pointerId, p);
    if (touches.size === 2) {
      drag = null;
      game.box = null;
      pinch = gap();
      return;
    }
    const v = game.view;
    drag = {
      ...p,
      start: { ...v },
      origin: world(v, p.x, p.y),
      moved: false,
      button: e.button,
      turn: e.button === 2 || e.altKey,
      select:
        e.button === 0 &&
        !e.altKey &&
        !game.match.replay &&
        !game.match.sim.over &&
        (e.pointerType !== "touch" || game.multi),
      combine: e.shiftKey || e.metaKey || e.ctrlKey || game.multi,
    };
  });
  listen(canvas, "pointermove", (e) => {
    const p = local(e);
    if (touches.has(e.pointerId)) touches.set(e.pointerId, p);
    const v = game.view;
    if (pinch != null && touches.size === 2) {
      const next = gap();
      zoom(v, next / pinch, p.x, p.y);
      pinch = next;
      game.dirty = true;
      return;
    }
    if (!drag) {
      if (e.pointerType === "mouse") {
        const group = pick(game.match.sim, v, p.x, p.y);
        if (group !== game.hover || !group) {
          game.hover = group;
          game.terrainPoint = group ? null : p;
          game.dirty = true;
        }
      }
      return;
    }
    const dx = p.x - drag.x,
      dy = p.y - drag.y;
    if (!drag.moved && dx * dx + dy * dy < 25) return;
    drag.moved = true;
    if (drag.turn) {
      v.angle = drag.start.angle - dx * 0.006;
      v.tilt = clamp(drag.start.tilt + dy * 0.005, 0.24, 1.54);
    } else if (drag.select) {
      game.box = { x: drag.x, y: drag.y, dx, dy };
    } else {
      v.follow = false;
      const here = world(drag.start, p.x, p.y);
      aim(v, drag.start.x + drag.origin.x - here.x, drag.start.z + drag.origin.z - here.z);
    }
    game.dirty = true;
  });
  function up(e) {
    touches.delete(e.pointerId);
    pinch = null;
    const d = drag;
    drag = null;
    game.box = null;
    game.dirty = true;
    const { sim, replay } = game.match;
    if (!d || e.type === "pointercancel" || sim.over || replay) return;
    const p = local(e);
    if (d.moved) {
      if (d.select) {
        let mask = 0;
        for (const g of sim.groups) {
          if (g.side < 0 || !g.count) continue;
          const pos = project(game.view, g.x, g.z, 1);
          const flag = project(game.view, g.x, g.z, 4.12);
          const inside = (pt) => (pt.x - d.x) * (pt.x - p.x) <= 0 && (pt.y - d.y) * (pt.y - p.y) <= 0;
          if (inside(pos) || inside(flag)) mask |= 1 << g.index;
        }
        if (mask) game.select(mask, d.combine, true);
      }
      return;
    }
    if (d.button === 1 || (d.turn && d.button !== 2)) return;
    const g = game.placing ? null : pick(sim, game.view, p.x, p.y);
    if (g?.side === 1 && d.button === 0) {
      game.select(1 << g.index, d.combine);
    } else if (g?.side === -1) {
      game.send([{ type: "advance", mask: game.selected, target: g.id }, { type: "start" }]);
    } else {
      const { x, z } = world(game.view, p.x, p.y);
      if (blocked(x, z)) {
        game.notify("Boulders block movement. Choose open ground.");
        return;
      }
      if (Math.abs(x) > 42 || Math.abs(z) > 32 || (!sim.started && z < 3)) {
        game.notify(
          sim.started ? "Choose open ground inside the battlefield." : "Deploy on your side of the field.",
        );
        return;
      }
      game.send([{ type: "move", mask: game.selected, x, z }]);
    }
  }
  listen(canvas, "pointerup", up);
  listen(canvas, "pointercancel", up);
  listen(window, "blur", () => {
    keys.clear();
  });
  listen(window, "keydown", (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey || /^(INPUT|TEXTAREA)$/.test(e.target.tagName)) return;
    const key = e.key.toLowerCase();
    if (!game.match.replay && !game.match.sim.over) {
      const plan = game.match.sim.started && Object.hasOwn(direct, key) && direct[key];
      const move = e.shiftKey && Object.hasOwn(moves, key) && moves[key];
      if (plan || move) {
        e.preventDefault();
        if (!e.repeat) {
          if (plan) game.plan(plan);
          else game.move(move);
        }
        return;
      }
    }
    if (e.target.tagName === "SELECT" && !Object.hasOwn(actions, key) && !/^[1-8]$/.test(key)) return;
    if (key === " " && e.target.tagName === "BUTTON" && e.target.matches(":focus-visible")) return;
    const digit = /^Digit[1-8]$/.test(e.code) ? e.code.at(-1) : key;
    if (["w", "a", "s", "d", "q", "e", "arrowup", "arrowdown", "arrowleft", "arrowright"].includes(key)) {
      keys.add(key);
    } else if (e.repeat) return;
    else if (key === " " && !game.match.sim.over) game.toggle();
    else if (key === "escape") game.placing ? game.command("move") : game.select(255);
    else if (Object.hasOwn(actions, key)) game.command(actions[key]);
    else if (key === "[" || key === "]") game.command("flank", key === "[" ? -1 : 1);
    else if (key === "?" || key === "/") game.guide();
    else if (key === "+" || key === "=") command("closer");
    else if (key === "-") command("wider");
    else if (key === "c") command("follow");
    else if (key === "0") command("home");
    else if (/^[1-8]$/.test(digit)) game.select(1 << (Number(digit) - 1), e.shiftKey || game.multi);
    else return;
    e.preventDefault();
  });
  listen(window, "keyup", (e) => keys.delete(e.key.toLowerCase()));
  return {
    update(dt) {
      if (!keys.size) return;
      const v = game.view;
      const scale = (dt * 434) / v.unit;
      const dx =
        (Number(keys.has("d") || keys.has("arrowright")) - Number(keys.has("a") || keys.has("arrowleft"))) *
        scale;
      const dz =
        (Number(keys.has("s") || keys.has("arrowdown")) - Number(keys.has("w") || keys.has("arrowup"))) *
        scale;
      if (dx || dz) v.follow = false;
      v.angle += dt * (Number(keys.has("q")) - Number(keys.has("e"))) * 1.48;
      aim(
        v,
        v.x + Math.cos(v.angle) * dx + Math.sin(v.angle) * dz,
        v.z - Math.sin(v.angle) * dx + Math.cos(v.angle) * dz,
      );
      game.dirty = true;
    },
    dispose() {
      listeners.abort();
    },
  };
}
