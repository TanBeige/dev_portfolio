import { labels } from "./orders.mjs";
import { project, clamp, world } from "./camera.mjs";
import { elevation, ridges, rocks, blocked } from "./ground.mjs";
import { slotPoint, slotName } from "./deployment.mjs";

// A flat tactical map keeps commands and replays playable if WebGL2 is off.
export function createMap(canvas) {
  const ctx = canvas.getContext("2d", { alpha: false });
  return {
    draw(sim, time, selected, view, ratio, pose = sim) {
      const { width, height, unit } = view;
      const w = Math.round(width * ratio),
        h = Math.round(height * ratio);
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      ctx.fillStyle = "#ecd6ad";
      ctx.fillRect(0, 0, width, height);
      ctx.fillStyle = "#1a689a";
      ctx.beginPath();
      for (let z = -180; z < 180; z += 2) {
        const p = project(view, -41 + Math.sin(z * 0.32), z);
        ctx.lineTo(p.x, p.y);
      }
      for (const z of [180, -180]) {
        const p = project(view, -250, z);
        ctx.lineTo(p.x, p.y);
      }
      ctx.fill();
      for (const hill of ridges) {
        for (let r = hill.radius; r >= 1; r -= 2) {
          const p = project(view, hill.x, hill.z, elevation(hill.x + r, hill.z) - hill.height);
          ctx.beginPath();
          ctx.ellipse(p.x, p.y, r * unit, r * unit * Math.sin(view.tilt), 0, 0, Math.PI * 2);
          ctx.fillStyle = "rgba(107,132,57,.17)";
          ctx.fill();
          ctx.strokeStyle = "rgba(83,92,48,.35)";
          ctx.stroke();
        }
      }
      for (const rock of rocks) {
        const p = project(view, rock.x, rock.z);
        ctx.beginPath();
        ctx.ellipse(p.x, p.y, rock.r * unit, rock.r * unit * Math.sin(view.tilt), 0, 0, Math.PI * 2);
        ctx.fillStyle = "#95744f";
        ctx.fill();
        ctx.strokeStyle = "#ffefcf";
        ctx.stroke();
      }
      for (const u of sim.soldiers) {
        if (u.hp <= 0) continue;
        const body = pose.soldiers[u.id];
        const p = project(view, body.x, body.z);
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.scale(unit, unit * Math.sin(view.tilt));
        ctx.rotate(body.yaw + view.angle);
        ctx.fillStyle = body.hit > 0.3 ? "#ffe09a" : u.side === 1 ? "#10397e" : "#a32918";
        if (u.arm === "pike") ctx.fillRect(0.22, -1 - body.tilt * 2.46, 0.086, 1 + body.tilt * 2.46);
        if (u.arm === "sword") ctx.fillRect(-0.41, -0.5, 0.82, 0.87);
        else {
          ctx.beginPath();
          ctx.ellipse(0, 0, 0.435, u.arm === "horse" ? 1 : 0.435, 0, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = "#fff3c8";
        ctx.fillRect(-0.22, -0.36, 0.44, 0.105);
        ctx.restore();
      }
    },
    dispose() {},
  };
}

export function guides(ctx, game, ratio, pose = game.match.sim) {
  const { view, box, match, selected } = game;
  const { width, height, unit } = view;
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  ctx.clearRect(0, 0, width, height);
  if (match.sim.over) return;
  function anchor(group, height) {
    const pos = pose.groups[group.id];
    return project(view, pos.x, pos.z, height);
  }
  if (!view.lens) {
    for (const unit of match.sim.groups) {
      if (!unit.count || !unit.broken) continue;
      const pt = anchor(unit, 4.12);
      drawBreak(ctx, pt.x, pt.y - Math.max(19, view.unit + 10));
    }
  }
  if (match.replay) return;
  if (game.editing && !view.lens) {
    ctx.save();
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = "600 11px Geist, sans-serif";
    for (let slot = 0; slot < 16; slot++) {
      if (match.sim.layout.slots.includes(slot)) continue;
      const { x, z } = slotPoint(slot),
        pt = project(view, x, z);
      ctx.beginPath();
      ctx.roundRect(pt.x - 14, pt.y - 10, 28, 20, 5);
      ctx.fillStyle = "rgba(255,251,235,.85)";
      ctx.fill();
      ctx.strokeStyle = "#43638d";
      ctx.setLineDash([3, 2]);
      ctx.stroke();
      ctx.fillStyle = "#153565";
      ctx.fillText(slotName(slot), pt.x, pt.y);
    }
    ctx.restore();
  }
  if (box) {
    ctx.fillStyle = "#1251b22d";
    ctx.strokeStyle = "#1446a4";
    ctx.fillRect(box.x, box.y, box.dx, box.dy);
    ctx.strokeRect(box.x, box.y, box.dx, box.dy);
  }
  for (const g of match.sim.groups) {
    if (g.side < 0 || !g.count || !(selected & (1 << g.index))) continue;
    const p = anchor(g, 0);
    if (selected !== 255 && !view.lens) {
      // Sample the ground so the selection follows the hillside.
      const pos = pose.groups[g.id];
      const radius = Math.max(1.5, Math.sqrt(g.count / (g.horse ? 8 : 40)) * 4.25);
      ctx.save();
      ctx.beginPath();
      for (let i = 0; i < 48; i++) {
        const a = (Math.PI * i) / 24;
        const pt = project(view, pos.x + radius * Math.cos(a), pos.z + radius * Math.sin(a));
        ctx.lineTo(pt.x, pt.y);
      }
      ctx.closePath();
      ctx.strokeStyle = "rgba(9,37,81,.44)";
      ctx.lineWidth = 3.5;
      ctx.stroke();
      ctx.strokeStyle = "#fff4bd";
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();
    }
    if (!view.lens && (selected !== 255 || g.action !== "auto")) route(ctx, view, match.sim, g, p);
  }
  if (!view.lens) {
    const r = clamp(unit * 0.77, 7.5, 10);
    ctx.save();
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = "650 " + Math.round(r * 1.26) + "px Geist, sans-serif";
    ctx.lineWidth = 1.25;
    for (let i = 0; i < 8; i++) {
      const g = match.sim.groups[i];
      if (!g.count) continue;
      const p = anchor(g, 4.12);
      const chosen = selected !== 255 && selected & (1 << i);
      ctx.fillStyle = chosen ? "#ffdb85" : "#0f387c";
      ctx.strokeStyle = chosen ? "#0d2753" : "#ffefbc";
      ctx.beginPath();
      ctx.roundRect(p.x - r, p.y - r, r * 2, r * 2, 4);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = chosen ? "#0d2753" : "white";
      ctx.fillText(String(i + 1), p.x, p.y + 0.5);
    }
    ctx.restore();
  }

  const g = game.hover;
  if (!g && game.terrainPoint && !view.lens) {
    const point = game.terrainPoint;
    const pos = world(view, point.x, point.y),
      h = elevation(pos.x, pos.z);
    const stone = blocked(pos.x, pos.z);
    if (stone || h > 0.4) {
      const text = stone
        ? "Boulders · Passage blocked"
        : "Ridge +" + h.toFixed(1) + " m · Downhill advantage";
      ctx.save();
      ctx.font = "550 12px Geist, sans-serif";
      const w = ctx.measureText(text).width + 22;
      const x = clamp(point.x - w * 0.5, 5, width - w - 5),
        y = clamp(point.y - 43, 5, height - 32);
      ctx.fillStyle = stone ? "#5f432a" : "#384f37";
      ctx.beginPath();
      ctx.roundRect(x, y, w, 26, 6);
      ctx.fill();
      ctx.fillStyle = "#fffbee";
      ctx.fillText(text, x + 11, y + 17);
      ctx.restore();
    }
  }
  if (!g || !g.count || match.sim.groups[g.id] !== g || view.lens) return;
  const p = anchor(g, 5.4);
  ctx.save();
  ctx.font = "550 12px Geist, sans-serif";
  const label =
    (g.side === 1 ? (match.sim.layout ? "Unit " + (g.index + 1) : labels[g.index]) : "Red " + (g.index + 1)) +
    "  ·  " +
    g.count +
    " " +
    (g.horse ? "cavalry" : g.troops[0].arm === "pike" ? "pikes" : "swords") +
    (g.broken ? "  ·  Guard broken" : g.braced ? "  ·  Braced" : "") +
    (elevation(g.x, g.z) > 0.2 ? "  ·  +" + elevation(g.x, g.z).toFixed(1) + " m" : "");
  const w = ctx.measureText(label).width + 24;
  const x = clamp(p.x - w * 0.5, 5, width - w - 5);
  const y = clamp(p.y - 34, 5, height - 32);
  ctx.beginPath();
  ctx.roundRect(x, y, w, 27, 6);
  ctx.fillStyle = g.side === 1 ? "#0e3371" : "#8e3015";
  ctx.fill();
  ctx.fillStyle = "#fffdf3";
  ctx.fillText(label, x + 12, y + 18);
  ctx.restore();
}

function drawBreak(ctx, x, y) {
  ctx.save();
  ctx.translate(x, y);
  ctx.beginPath();
  ctx.moveTo(-7, -6);
  ctx.lineTo(0, -8);
  ctx.lineTo(7, -6);
  ctx.lineTo(7, -1);
  ctx.quadraticCurveTo(7, 5, 0, 8);
  ctx.quadraticCurveTo(-7, 5, -7, -1);
  ctx.closePath();
  ctx.fillStyle = "#862b16";
  ctx.fill();
  ctx.lineWidth = 1.6;
  ctx.strokeStyle = "#fff0b2";
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(2, -7);
  ctx.lineTo(-2, 0);
  ctx.lineTo(2, 0);
  ctx.lineTo(-1, 7);
  ctx.stroke();
  ctx.restore();
}

// Draw the remaining gates of the current order. An interrupted route
// disappears on the frame the next command is received, even when paused.
function route(ctx, view, sim, g, start) {
  const points = [start];
  const add = (x, z) => points.push(project(view, x, z));
  const target = g.target >= 0 ? sim.groups[g.target] : null;
  const f = g.flank;
  if (f && g.stage !== "attack") {
    if (g.stage === "wide") add(f.lane, f.approach);
    if (g.stage !== "wheel") add(f.lane, f.rear);
    add(f.cut, f.rear);
    const edge = sim.groups[f.edge];
    if (edge?.count) add(edge.x, edge.z);
  } else if (target?.count) add(target.x, target.z);
  else if (g.action === "move" || g.action === "withdraw") add(g.destX, g.destZ);
  else if (g.ally >= 0) add(g.goalX, g.goalZ);
  else if (g.action === "advance" || g.stage === "attack") add(g.goalX, g.goalZ);
  else return;

  const end = points.at(-1);
  const before = points.at(-2);
  if (points.length === 2 && Math.hypot(end.x - start.x, end.y - start.y) < view.unit * 2.6) return;
  const color = target ? "#a52c14" : "#123e83";
  ctx.save();
  ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.moveTo(start.x, start.y);
  for (let i = 1; i < points.length - 1; i++) {
    const a = points[i - 1],
      p = points[i],
      b = points[i + 1];
    const r = Math.min(10, view.unit * 0.65);
    const s = Math.min(0.4, r / Math.hypot(a.x - p.x, a.y - p.y)),
      t = Math.min(0.4, r / Math.hypot(b.x - p.x, b.y - p.y));
    ctx.lineTo(p.x + (a.x - p.x) * s, p.y + (a.y - p.y) * s);
    ctx.quadraticCurveTo(p.x, p.y, p.x + (b.x - p.x) * t, p.y + (b.y - p.y) * t);
  }
  ctx.lineTo(end.x, end.y);
  ctx.strokeStyle = "rgba(255,250,209,.8)";
  ctx.lineWidth = 3.8;
  ctx.stroke();
  ctx.setLineDash([6, 4]);
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.9;
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.translate(end.x, end.y);
  ctx.rotate(Math.atan2(end.y - before.y, end.x - before.x));
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(-11, -5);
  ctx.lineTo(-9, 0);
  ctx.lineTo(-11, 5);
  ctx.closePath();
  ctx.strokeStyle = "#fff3c7";
  ctx.stroke();
  ctx.fillStyle = color;
  ctx.fill();
  ctx.restore();
}
