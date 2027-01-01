import Head from "next/head";
import Link from "next/link";
import { useRouter } from "next/router";
import { useEffect, useRef, useState } from "react";
import {
  FiArrowLeft,
  FiArrowRight,
  FiArrowUp,
  FiArrowDown,
  FiCheck,
  FiChevronDown,
  FiCornerLeftUp,
  FiCornerRightUp,
  FiCopy,
  FiHelpCircle,
  FiPause,
  FiPlay,
  FiRotateCcw,
  FiShuffle,
  FiGrid,
  FiX,
} from "react-icons/fi";
import { Waveform } from "../components/Ornaments";
import Battlefield from "../components/Battlefield";
import Deployment from "../components/Deployment";
import { layoutFrom, slotName, place } from "../lib/field/deployment.mjs";
import UnitMark from "../components/UnitMark";
import BattleClip from "../components/BattleClip";
import {
  formations,
  labels,
  names,
  shortcuts,
  selectedName,
  parseOrder,
  shiftOrder,
} from "../lib/field/orders.mjs";
import { createMatch, decode, encode } from "../lib/field/replay.mjs";
import { plans, resolvePlan } from "../lib/field/plans.mjs";
import { strength } from "../lib/field/simulation.mjs";

const openingOrder = "Send cavalry behind enemy troops to flank.";
const suggestions = {
  deploy: ["Build me a Greek phalanx.", "Form a Roman legion.", "Use Hannibal’s formation."],
  ready: ["Start the battle.", "Start with a pincer.", "Follow unit 7."],
  edit: ["Put cavalry on the right.", "Put pikes in the center.", "Deploy unit 8 at B5."],
};
const commands = { advance: "Advance", hold: "Hold", move: "Move", flank: "Flank", withdraw: "Regroup" };
const stages = {
  guard: "Securing",
  support: "Rejoining",
  ready: "Ready",
  hold: "Holding",
  move: "Moving",
  wide: "Going wide",
  pass: "Passing",
  wheel: "Turning",
  pin: "Pinning",
  withdraw: "Regrouping",
  advance: "Advancing",
  attack: "Closing",
};

function unitStatus(g, started) {
  if (!g.count) return "Lost";
  if (g.broken) return "Guard broken";
  if (g.braced && g.action === "hold") return "Braced";
  if (g.stage === "auto" && !started) return "Ready";
  if (
    g.engaged &&
    (g.stage === "auto" || g.stage === "attack" || g.stage === "advance" || g.stage === "support")
  )
    return "Fighting";
  if (g.ally >= 0) return "Helping " + (g.ally + 1);
  if (g.target >= 0) return "Attack red " + (g.target - 7);
  return stages[g.stage] || (g.yielding ? "Drawing back" : "Advancing");
}
const matchups = {
  pike: ["Pikes", "Brace against cavalry. Vulnerable up close and from behind."],
  sword: ["Swords", "Close on pikes. Shields protect the front, leaving the sides exposed."],
  horse: ["Cavalry", "Charge the side or rear. Avoid braced pikes and prolonged melee."],
};
function battleEvent(sim) {
  if (!sim.event || sim.time >= sim.eventUntil) return "";
  const { attacker, defender, angle } = sim.event;
  const unit = (id) => (id < 8 ? "Blue " : "Red ") + ((id % 8) + 1);
  return (
    unit(attacker) +
    (angle === "rear" ? " rear hit" : " flank hit") +
    " · " +
    unit(defender) +
    " guard broken"
  );
}
const isPreset = (id) => formations.some((f) => f.id === id);
function initialGame(query) {
  const replay = typeof query.battle === "string" && decode(query.battle);
  const match = replay
    ? createMatch(replay.red, replay.log)
    : createMatch(isPreset(query.enemy) ? query.enemy : "legion");
  if (!replay && isPreset(query.formation)) match.issue({ type: "form", formation: query.formation });
  return {
    match,
    paused: false,
    editing: false,
    speed: 1,
    selected: 255,
    multi: false,
    placing: false,
    display: "",
    dirty: true,
    box: null,
  };
}

function copyState(game) {
  const { sim, replay } = game.match;
  return {
    blue: sim.blue,
    layout: sim.layout,
    editing: game.editing,
    red: sim.red,
    a: sim.counts[0],
    b: sim.counts[1],
    time: Math.floor(sim.time),
    started: sim.started,
    over: sim.over,
    winner: sim.winner,
    contact: sim.inContact,
    event: battleEvent(sim),
    cinematic: Boolean(game.view?.lens),
    paused: game.paused,
    speed: game.speed,
    selected: game.selected,
    placing: game.placing,
    multi: game.multi,
    units: sim.groups
      .slice(0, 8)
      .map((g) => g.count + g.action + unitStatus(g, sim.started) + g.direction)
      .join("|"),
    display: game.display,
    replay,
  };
}

function CopyMatch({ path, replay = false }) {
  const [status, setStatus] = useState("");
  useEffect(() => {
    if (status !== "copied") return;
    const handle = setTimeout(() => setStatus(""), 2000);
    return () => clearTimeout(handle);
  }, [status]);
  const label = replay ? "Copy replay" : "Copy challenge";
  async function copy() {
    const url = new URL(path, window.location.origin).href;
    try {
      await navigator.clipboard.writeText(url);
      setStatus("copied");
    } catch {
      setStatus(url);
    }
  }
  return (
    <div className="match-link">
      <button
        type="button"
        aria-label={label}
        title={replay ? label : "Invite someone to face your formation"}
        onClick={copy}
      >
        {status === "copied" ? <FiCheck /> : <FiCopy />}
        <span>{status === "copied" ? "Link copied" : label}</span>
      </button>
      {status && status !== "copied" && (
        <input
          autoFocus
          readOnly
          aria-label="Link to copy"
          value={status}
          onFocus={(e) => e.target.select()}
          onBlur={() => setStatus("")}
        />
      )}
    </div>
  );
}

function FormationMark({ id }) {
  const blocks =
    id === "phalanx"
      ? [
          [1, 4],
          [14, 4],
          [27, 4],
          [1, 14],
          [14, 14],
          [27, 14],
        ]
      : id === "legion"
        ? [
            [1, 1],
            [17, 1],
            [33, 1],
            [9, 14],
            [25, 14],
            [41, 14],
          ]
        : [
            [1, 15],
            [9, 8],
            [17, 2],
            [25, 2],
            [33, 8],
            [41, 15],
          ];
  return (
    <svg aria-hidden="true" viewBox="0 0 50 26" fill="currentColor">
      {blocks.map(([x, y], i) => (
        <g transform={`translate(${id === "phalanx" ? x * 1.22 : x},${y})`} key={i}>
          {Array.from({ length: id === "phalanx" ? 8 : 4 }, (_, n) => (
            <rect x={Math.floor(n / 2) * 3.7} y={(n % 2) * 4} width="2.84" height="3" rx=".42" key={n} />
          ))}
        </g>
      ))}
    </svg>
  );
}

function Score({ state: s, reset }) {
  const bar = (count) => (
    <div className="line-strength">
      <i style={{ transform: "scaleX(" + count / strength + ")" }} />
    </div>
  );
  return (
    <div className="line-score" aria-label="Army strength">
      <div className="line-side">
        <div>
          <span>{s.blue === "line" ? "Your army" : names[s.blue]}</span>
          <b>{s.a}</b>
        </div>
        {bar(s.a)}
      </div>
      <div className="line-clock">
        {s.started ? (
          <time>
            {Math.floor(s.time / 60)}:{String(s.time % 60).padStart(2, "0")}
          </time>
        ) : (
          <UnitMark />
        )}
      </div>
      <div className="line-side enemy-side">
        <div>
          <b>{s.b}</b>
          {s.started ? (
            <span>{names[s.red]}</span>
          ) : (
            <label>
              {names[s.red]} <FiChevronDown />
              <select
                value={s.red}
                aria-label="Enemy formation"
                onChange={(e) => reset(e.target.value, s.blue)}
              >
                {formations.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name}
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>
        {bar(s.b)}
      </div>
    </div>
  );
}

function Roster({ game, state: s }) {
  return (
    <div className="line-roster" role="group" aria-label="Blue units">
      <div>
        <button
          disabled={s.editing}
          aria-pressed={s.selected === 255}
          title="Select entire army (Esc)"
          onClick={() => game.select(255)}
        >
          All
        </button>
        <button
          disabled={s.editing}
          aria-pressed={s.multi}
          title="Select several units (Shift)"
          onClick={game.toggleMulti}
        >
          Multi
        </button>
      </div>
      {labels.map((name, i) => {
        const g = game.match.sim.groups[i];
        const chosen = Boolean(s.selected & (1 << i));
        const status = unitStatus(g, s.started);
        const [arm, advice] = matchups[g.troops[0].arm];
        const id = "Unit " + (i + 1) + ", " + (s.layout ? arm : name);
        return (
          <button
            key={name}
            className="line-unit"
            aria-label={id}
            aria-pressed={chosen}
            disabled={!g.count}
            aria-keyshortcuts={String(i + 1)}
            aria-describedby={"unit-description-" + i}
            title={id + " · " + arm + " · " + g.count + " troops · " + status + "\n" + advice}
            data-broken={g.broken}
            data-order={g.action}
            data-stage={g.stage}
            data-count={g.count}
            onClick={(e) => game.select(1 << i, e.shiftKey || e.ctrlKey || e.metaKey || game.multi)}
          >
            <span>
              <b>{i + 1}</b>
              <UnitMark unit={g.horse ? "c" : g.troops[0].arm === "pike" ? "p" : "s"} />
              <em>{g.count}</em>
            </span>
            <small>{s.editing ? slotName(s.layout.slots[i]) + " · " + arm : status}</small>
            <span hidden id={"unit-description-" + i}>
              {arm + " · " + g.count + " troops · " + status + ". " + advice}
            </span>
            <i style={{ transform: "scaleX(" + g.count / g.troops.length + ")" }} />
          </button>
        );
      })}
    </div>
  );
}

function Actions({ game, state: s }) {
  const chosen = game.match.sim.groups.slice(0, 8).filter((g) => g.count && s.selected & (1 << g.index));
  function button(type, direction) {
    const name = commands[type] + (direction === -1 ? " left" : direction === 1 ? " right" : "");
    const key = direction ? (direction < 0 ? "[" : "]") : shortcuts[type];
    const pressed = s.placing
      ? type === "move"
      : chosen.length > 0 &&
        chosen.every((g) => g.action === type && (!direction || g.direction === direction));
    return (
      <button
        key={name}
        aria-label={name}
        aria-pressed={pressed}
        aria-keyshortcuts={key}
        title={name + " (" + key.toUpperCase() + ")"}
        disabled={!chosen.length}
        onClick={() => game.command(type, direction)}
      >
        {direction === -1 ? (
          <FiCornerLeftUp />
        ) : direction === 1 ? (
          <FiCornerRightUp />
        ) : (
          <>
            {name}
            <kbd>{key.toUpperCase()}</kbd>
          </>
        )}
      </button>
    );
  }
  return (
    <div className="order-row" role="group" aria-label="Battle orders">
      {Object.keys(commands).map((type) =>
        type === "flank" ? (
          <div key="flank" className="flank-orders">
            {button(type, -1)}
            {button(type)}
            {button(type, 1)}
          </div>
        ) : (
          button(type)
        ),
      )}
    </div>
  );
}

const directions = [
  ["left", FiArrowLeft, "ArrowLeft"],
  ["forward", FiArrowUp, "ArrowUp"],
  ["back", FiArrowDown, "ArrowDown"],
  ["right", FiArrowRight, "ArrowRight"],
];

function DirectionButtons({ game, compact = false }) {
  return directions.map(([word, Icon, key]) => (
    <button
      key={word}
      aria-label={"Move " + word}
      aria-keyshortcuts={"Shift+" + key}
      title={"Move " + word + " (Shift + " + key + ")"}
      onClick={() => game.move(word)}
    >
      <Icon />
      {!compact && word}
    </button>
  ));
}

// Keep targets in the same positions even when a unit falls or combat pauses.
function QuickOrders({ game, openHelp }) {
  return (
    <div className="quick-orders" role="group" aria-label="Skydive quick orders. Use one button or key.">
      <div className="quick-title">
        <Waveform />
        <span>
          Skydive<small>One click or key</small>
        </span>
      </div>
      {plans.map((plan) => {
        const choice = resolvePlan(plan, game.match.sim);
        const detail = choice?.detail ?? (plan.order ? "Units lost" : plan.detail);
        return (
          <button
            key={plan.key}
            className="quick-order"
            aria-label={plan.name}
            aria-describedby={"plan-" + plan.key}
            aria-keyshortcuts={plan.key.toUpperCase()}
            title={plan.name + " · " + detail}
            disabled={!choice}
            onClick={() => game.plan(plan)}
          >
            <kbd>{plan.key.toUpperCase()}</kbd>
            <span>
              {plan.name}
              <small id={"plan-" + plan.key}>{detail}</small>
            </span>
          </button>
        );
      })}
      <div className="quick-moves" role="group" aria-label="Move selected units">
        <DirectionButtons game={game} compact />
      </div>
      <button className="quick-help" aria-label="Show controls" title="Controls" onClick={openHelp}>
        <FiHelpCircle />
      </button>
    </div>
  );
}

function OrderSample({ phase }) {
  const [index, setIndex] = useState(0);
  const options = suggestions[phase];
  return (
    <div className="order-sample">
      <Waveform />
      <span>Ask Skydive</span>
      <q>{options[index % options.length]}</q>
      <button
        type="button"
        title="Another example"
        aria-label="Another Skydive example"
        onClick={() => setIndex((i) => i + 1)}
      >
        <FiShuffle />
      </button>
    </div>
  );
}

function OrderGuide({ game, state: s, openHelp }) {
  const phase = s.editing ? "edit" : s.blue === "line" ? "deploy" : "ready";
  if (s.placing)
    return (
      <div className="line-directions" role="group" aria-label="Move selected units">
        <span>Pick ground or move</span>
        <DirectionButtons game={game} />
        <button aria-label="Cancel move" onClick={() => game.command("move")}>
          <FiX />
        </button>
      </div>
    );
  if (s.started) return <QuickOrders game={game} openHelp={openHelp} />;
  return (
    <div className="line-orders">
      <div className="order-hint" id="order-hint">
        <span>{s.editing ? "Pick unit 1–8" : "Choose formation"}</span>
        <FiArrowRight />
        <span>{s.editing ? "Place or swap" : "Start battle"}</span>
      </div>
      <OrderSample key={phase} phase={phase} />
      <button className="order-help" aria-label="Show controls" onClick={openHelp}>
        <FiHelpCircle />
        Controls
      </button>
    </div>
  );
}

function Help({ close, blue, game }) {
  return (
    <aside className="line-help" aria-label="Field guide">
      <button type="button" aria-label="Close guide" onClick={close}>
        <FiX />
      </button>
      <h2>Field guide</h2>
      {isPreset(blue) && <CopyMatch path={"/play?enemy=" + blue} />}
      <p>
        You lead blue. Choose a formation, move your units, then start the battle. Red fights back on its own.
      </p>
      <p>
        Ask Skydive for a tactic by name. Each button in the Skydive row gives the whole order in one click.
        For precise control, pick a blue unit number, then choose an order.
      </p>
      <dl>
        <dt>Customize</dt>
        <dd>
          Pick a unit from 1–8, then a front (A) or rear (B) position. Occupied positions swap. Equip units
          1–6 with pikes or swords. Only 7 and 8 ride horses.
        </dd>
        <dt>Terrain</dt>
        <dd>
          Climbing slows troops. Defend the green ridges to hit harder downhill. Boulders block strikes, split
          ranks and interrupt cavalry charges.
        </dd>
        <dt>Quick orders</dt>
        <dd>
          J and L send the left and right wings around the enemy. K pins the center and flanks on both sides.
          B sends help to a threatened ally. G orders all survivors to attack.
        </dd>
        <dt>Select</dt>
        <dd>
          Drag a box, pick a blue flag or press 1–8. Use Shift or Multi to combine units. Esc cancels Move or
          selects all.
        </dd>
        <dt>Move</dt>
        <dd>
          Right-click or tap ground to move, or a red unit to attack. Choose Move for directions or a precise
          destination. Shift plus an arrow moves your selection immediately. Attacking starts combat.
        </dd>
        <dt>Orders</dt>
        <dd>
          V advances, H holds and R regroups nearby. Press F to flank or [ and ] to force the left or right
          route. With the entire army selected, the center pins the enemy while the wings close in.
        </dd>
        <dt>Support</dt>
        <dd>
          After moving or regrouping, units reinforce nearby allies. Hold keeps them in position until you
          give a new order.
        </dd>
        {Object.values(matchups).map(([name, text]) => (
          <div key={name} className="guide-matchup">
            <dt>{name}</dt>
            <dd>{text}</dd>
          </div>
        ))}
        <dt>Flanking</dt>
        <dd>
          Pin the front, then hit the exposed side or rear. A broken shield means the unit loses its guard and
          hits more weakly for two seconds.
        </dd>
        <dt>Camera</dt>
        <dd>
          Middle drag, swipe or use WASD to pan. Right drag or use Q / E to orbit. Pinch or scroll to zoom. C
          follows a unit. 0 resets.
        </dd>
        <dt>Pause</dt>
        <dd>Space pauses combat. Give orders while paused, then resume.</dd>
        <dt>Victory</dt>
        <dd>Fight until one army has no soldiers left. There’s no time limit.</dd>
      </dl>
      {!game.match.replay && !game.match.sim.over && (
        <div className="guide-plans">
          <strong>{game.match.sim.started ? "Quick orders" : "Start with a plan"}</strong>
          {[
            "Hold the center, flank with cavalry.",
            "Flank right with units 5 and 8.",
            "Advance the infantry.",
          ].map((plan) => (
            <button
              key={plan}
              onClick={() => {
                game.send(parseOrder(plan, game.selected, game.match.sim));
                close();
              }}
            >
              {plan}
              <FiArrowRight />
            </button>
          ))}
        </div>
      )}
      {formations.map((f) => (
        <p key={f.id}>
          <strong>{f.name}</strong> {f.description}
        </p>
      ))}
    </aside>
  );
}

function Battle({ query }) {
  const [game] = useState(() => initialGame(query));
  const [state, setState] = useState(() => copyState(game));
  const [message, setMessage] = useState(
    query.battle && !game.match.replay ? "Replay unavailable. Set up a new battle." : "",
  );
  const [help, setHelp] = useState(false);
  const timer = useRef(0);
  const previous = useRef(state);

  function report() {
    const next = copyState(game);
    if (Object.keys(next).some((k) => previous.current[k] !== next[k])) {
      previous.current = next;
      setState(next);
    }
  }
  function expireNotice() {
    timer.current = setTimeout(() => setMessage(""), 2450);
  }
  function notify(text) {
    clearTimeout(timer.current);
    setMessage(text);
    if (text) expireNotice();
  }
  function reset(red = game.match.sim.red, blue = "line", log = null) {
    const layout = blue === "custom" ? game.match.sim.layout : null;
    game.match = createMatch(red, log);
    game.editing = false;
    if (!log && layout) game.match.issue({ type: "deploy", ...layout });
    game.hover = null;
    game.terrainPoint = null;
    game.selected = 255;
    game.multi = false;
    game.placing = false;
    game.paused = false;
    game.speed = 1;
    game.dirty = true;
    game.camera?.("home");
    if (!log && isPreset(blue)) game.match.issue({ type: "form", formation: blue });
    setHelp(false);
    notify("");
    report();
    if (window.location.search) window.history.replaceState(window.history.state, "", "/play");
  }
  function select(mask, combine = false, box = false) {
    if (game.match.replay || game.match.sim.over) return;
    if (game.editing) {
      if (mask === 255) {
        game.editing = false;
      } else {
        mask = mask & -mask;
        combine = false;
      }
    }
    if (combine && game.selected !== 255) mask = (box ? game.selected | mask : game.selected ^ mask) || 255;
    const remaining = game.match.sim.groups.some((g) => g.side > 0 && g.count && mask & (1 << g.index));
    if (!remaining) {
      notify("That unit has fallen.");
      return;
    }
    game.selected = mask;
    if (mask === 255) game.multi = false;
    game.placing = false;
    if (game.view?.lens) game.view.follow = true;
    game.dirty = true;
    notify(
      (game.match.sim.layout && Number.isInteger(Math.log2(mask))
        ? "Unit " + (Math.log2(mask) + 1)
        : selectedName(mask, game.match.sim.sectors)) + " selected",
    );
    report();
  }
  function command(type, direction) {
    if (game.match.replay || game.match.sim.over) return;
    if (type === "move") {
      game.placing = !game.placing;
      game.multi = false;
      game.dirty = true;
      notify("");
      report();
      return;
    }
    const cmd = { type, mask: game.selected };
    if (direction) cmd.direction = direction;
    const orders = [cmd];
    if (!game.match.sim.started && (type === "advance" || type === "flank")) orders.push({ type: "start" });
    send(orders);
  }
  function move(direction) {
    if (game.match.replay || game.match.sim.over) return;
    if (!game.match.sim.groups.some((g) => g.side === 1 && g.count && game.selected & (1 << g.index))) {
      notify("Choose a surviving unit.");
      return;
    }
    send([shiftOrder(game.selected, direction)], "Move " + direction);
  }
  function deploy(layout, note) {
    game.match.issue({ type: "deploy", ...layout });
    game.dirty = true;
    if (note) notify(note);
    report();
  }
  function customize() {
    game.editing = !game.editing;
    game.multi = game.placing = false;
    if (game.editing) {
      if (!Number.isInteger(Math.log2(game.selected))) game.selected = 1;
      deploy(layoutFrom(game.match.sim), "Pick a unit, then choose a position.");
    } else {
      game.selected = 255;
      notify("");
      report();
    }
  }
  function plan(tactic) {
    if (game.match.replay || game.match.sim.over) return;
    const choice = resolvePlan(tactic, game.match.sim);
    if (!choice) {
      notify(tactic.order ? "No surviving units on this wing." : "No available reinforcement.");
      return;
    }
    send([choice.order], tactic.name + " · " + choice.detail);
  }
  function send(orders, confirmation) {
    game.placing = false;
    game.multi = false;
    const opponent = orders.find((cmd) => cmd.type === "opponent");
    if (opponent) {
      if (game.match.sim.started) {
        notify("Reset before changing the opposing army.");
        return;
      }
      reset(opponent.formation, game.match.sim.blue);
    }
    const { match } = game;
    const { sim } = match;
    const notes = [];
    for (const cmd of orders) {
      if (cmd.type === "opponent") continue;
      if (cmd.type === "reset") {
        reset();
        return;
      }
      if (cmd.type === "pause") {
        if (sim.started && !sim.over) game.paused = cmd.value;
        else notes.push("Start a battle first.");
        continue;
      }
      if (cmd.type === "select") {
        select(cmd.mask);
        continue;
      }
      if (cmd.type === "camera") {
        if (cmd.mode === "follow") {
          if (game.display !== "3D") {
            notify("Follow view requires WebGL2.");
            continue;
          }
          select(cmd.mask);
          if (game.view.lens) continue;
        }
        game.camera?.(cmd.mode);
        continue;
      }
      if (match.replay || sim.over) continue;
      if (game.editing) {
        if (cmd.type === "move") {
          const index = Math.log2(game.selected);
          const current = sim.layout.slots[index];
          const col = Math.min(
            7,
            Math.max(0, cmd.translate ? (current % 8) + Math.sign(cmd.x) : Math.round(cmd.x / 8.5 + 3.5)),
          );
          const row = cmd.translate
            ? cmd.z
              ? Number(cmd.z > 0)
              : Math.floor(current / 8)
            : Number(cmd.z >= 13.5);
          deploy(
            place(sim.layout, index, col + 8 * row),
            "Unit " + (index + 1) + " → " + slotName(col + 8 * row),
          );
          continue;
        }
        game.editing = false;
        if (cmd.type === "start") game.selected = 255;
      }
      if (cmd.type === "form") {
        game.selected = 255;
        notes.push(names[cmd.formation]);
      } else if (cmd.type === "start") {
        if (sim.started) continue;
        notes.push("Battle joined");
      } else {
        const live = sim.groups.some((g) => g.side > 0 && g.count && cmd.mask & (1 << g.index));
        if (!live) {
          notes.push(selectedName(cmd.mask) + " has fallen");
          continue;
        }
        game.selected = cmd.mask;
        const action =
          cmd.target != null
            ? "Attack red " + (cmd.target - 7)
            : commands[cmd.type] + (cmd.direction === -1 ? " left" : cmd.direction === 1 ? " right" : "");
        notes.push(
          (sim.layout && Number.isInteger(Math.log2(cmd.mask))
            ? "Unit " + (Math.log2(cmd.mask) + 1)
            : selectedName(cmd.mask, sim.sectors)) +
            " · " +
            action,
        );
      }
      match.issue(cmd);
    }
    game.dirty = true;
    if (notes.length) notify(confirmation || notes.join("   /   "));
    report();
  }
  function toggle() {
    const { sim } = game.match;
    if (!sim.started) send([{ type: "start" }]);
    else if (!sim.over) {
      game.paused = !game.paused;
      game.dirty = true;
      notify("");
      report();
    }
  }

  useEffect(() => {
    Object.assign(game, {
      select,
      send,
      command,
      move,
      plan,
      toggle,
      toggleMulti() {
        game.multi = !game.multi;
        game.placing = false;
        notify(game.multi ? "Choose units to command together." : "");
        report();
      },
      report,
      notify,
      guide: () => setHelp((open) => !open),
    });
    if (message) expireNotice();
    const key = (e) => {
      if (e.key === "Escape") {
        setHelp(false);
      }
    };
    window.addEventListener("keydown", key);
    return () => {
      clearTimeout(timer.current);
      window.removeEventListener("keydown", key);
    };
    // Stable event bridge. Render state is a throttled snapshot of the engine.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [game]);

  const s = state,
    active = s.started && !s.over;
  const sectors = game.match.sim.sectors;
  const selectionName =
    s.layout && Number.isInteger(Math.log2(s.selected))
      ? "Unit " + (Math.log2(s.selected) + 1)
      : selectedName(s.selected, sectors);
  const replay = () => reset(s.red, "line", game.match.history);
  const victor = s.winner > 0 ? s.blue : s.red;
  const subTitle = s.over
    ? "Battle ended"
    : s.paused
      ? "Paused"
      : s.replay
        ? "Replay"
        : s.contact
          ? "In combat"
          : s.started
            ? "Advancing"
            : "Ridges favor defenders · Rocks block charges";
  return (
    <main
      className="line-game"
      data-paused={s.paused}
      data-phase={s.over ? "result" : active ? "battle" : "deploy"}
    >
      <header className="line-header">
        <div className="line-brand">
          <Link href="/" aria-label="Back to Tan Arin’s portfolio" title="Tan Arin">
            <FiArrowLeft />
          </Link>
          <h1>Hold the Line</h1>
        </div>
        <Score state={s} reset={reset} />
        <div className="line-tools">
          {!s.started && isPreset(s.blue) && <CopyMatch key={s.blue} path={"/play?enemy=" + s.blue} />}
          <button aria-label="Reset battlefield" title="Reset battlefield" onClick={() => reset()}>
            <FiRotateCcw />
          </button>
          <button
            aria-label="Field guide"
            title="Field guide"
            aria-expanded={help}
            onClick={() => setHelp(!help)}
          >
            <FiHelpCircle />
          </button>
        </div>
        {!s.started && !s.replay && !s.editing && !s.placing && (
          <div className="order-sample opening-order">
            <span>
              <Waveform /> Say this to Skydive
            </span>
            <button
              type="button"
              title="Start battle with a cavalry flank"
              disabled={!s.display}
              onClick={() => send(parseOrder(openingOrder, game.selected, game.match.sim))}
            >
              <q>{openingOrder}</q>
              <FiPlay aria-hidden="true" />
            </button>
          </div>
        )}
      </header>
      {help && <Help game={game} close={() => setHelp(false)} blue={s.started ? null : s.blue} />}
      <Battlefield
        game={game}
        display={s.display}
        cinematic={s.cinematic}
        phase={active && !s.paused && s.event ? s.event : subTitle}
        message={message || (s.placing ? "Choose ground or direction for " + selectionName + "." : "")}
      />
      <section
        className="line-dock"
        aria-label="Army controls"
        aria-describedby={s.over || s.replay ? undefined : "control-help"}
      >
        <span hidden id="control-help">
          Skydive quick orders work in one click. For custom orders, select blue units 1 to 8 or a group, then
          choose an order. Multi combines units. Right-click ground to move or a red flag to attack.
        </span>
        {s.over ? (
          <>
            <div className="line-outcome" role="status">
              <UnitMark />
              <h2>{s.winner === 0 ? "Draw" : s.winner > 0 ? "Blue victory" : "Red victory"}</h2>
              <span>
                {s.a} to {s.b} · {s.time}s
              </span>
            </div>
            <div className="line-results">
              <button onClick={replay}>
                <FiPlay /> Replay
              </button>
              {game.match.shareable && (
                <CopyMatch replay path={"/play?battle=" + encode(s.red, game.match.history)} />
              )}
              <BattleClip game={game} match={s} />
              <button
                className="issue"
                onClick={() => (s.layout ? reset(s.red, "custom") : reset(isPreset(victor) ? victor : s.red))}
              >
                {s.winner && isPreset(victor) && !s.layout ? "Face the winner" : "Rematch"} <FiArrowRight />
              </button>
            </div>
          </>
        ) : (
          <>
            {s.editing && <Deployment layout={s.layout} selected={s.selected} deploy={deploy} />}
            {!s.replay && <Roster game={game} state={s} />}
            <div className="line-buttons">
              {!active ? (
                <div className="line-formations" aria-label="Your formation" role="group">
                  {formations.map((f) => (
                    <button
                      type="button"
                      key={f.id}
                      aria-pressed={s.blue === f.id}
                      title={f.description}
                      onClick={() => send([{ type: "form", formation: f.id }])}
                    >
                      <FormationMark id={f.id} />
                      {f.name}
                    </button>
                  ))}
                  <button
                    aria-label={s.editing ? "Done" : "Customize army"}
                    aria-expanded={s.editing}
                    onClick={customize}
                    title="Place units and choose weapons"
                  >
                    <FiGrid />
                    {s.editing ? "Done" : "Customize"}
                  </button>
                </div>
              ) : s.replay ? (
                <div className="line-replay">Battle replay</div>
              ) : (
                <div className="line-actions">
                  <label>
                    <span className="line-full-name">{selectionName}</span>
                    <span className="line-short-name">
                      {s.selected === 255
                        ? "All units"
                        : selectionName
                            .replace("Left ", "L ")
                            .replace("Right ", "R ")
                            .replace("Center ", "C ")}
                    </span>
                    <FiChevronDown />
                    <select
                      aria-label="Select troops"
                      value={s.selected}
                      onChange={(e) => select(Number(e.target.value))}
                    >
                      {Object.entries(sectors).map(([key, mask]) => (
                        <option value={mask} key={key}>
                          {selectedName(mask, sectors)}
                        </option>
                      ))}
                      {labels.map((label, i) => (
                        <option key={label} value={1 << i}>
                          {s.layout ? "Unit " + (i + 1) : label}
                        </option>
                      ))}
                      {!Object.values(sectors).includes(s.selected) && Math.log2(s.selected) % 1 !== 0 && (
                        <option value={s.selected}>{selectionName}</option>
                      )}
                    </select>
                  </label>
                  <Actions game={game} state={s} />
                </div>
              )}
              <div className="line-play">
                {active && (
                  <button
                    type="button"
                    aria-label="Battle speed"
                    title="Battle speed"
                    onClick={() => {
                      game.speed = s.speed === 1 ? 2 : s.speed === 2 ? 0.5 : 1;
                      report();
                    }}
                  >
                    {s.speed}×
                  </button>
                )}
                <button type="button" disabled={!s.display} className="issue" onClick={toggle}>
                  {active && !s.paused ? <FiPause /> : <FiPlay />}
                  {!active ? "Start battle" : s.paused ? "Resume" : "Pause"}
                </button>
              </div>
            </div>
            {!s.replay && <OrderGuide game={game} state={s} openHelp={() => setHelp((open) => !open)} />}
          </>
        )}
      </section>
    </main>
  );
}

export default function Play() {
  const router = useRouter();
  const [ready, setReady] = useState(false);
  useEffect(() => {
    // Keep the server and first client render identical until Next hydrates the query.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (router.isReady) setReady(true);
  }, [router.isReady]);
  const title = "Hold the Line — Tan Arin";
  const description =
    "Command 256 troops on the Aegean coast. Build a Greek phalanx, a Roman legion or Hannibal’s encirclement and replay your battle.";
  return (
    <>
      <Head>
        <title>{title}</title>
        <meta name="description" content={description} />
        <meta property="og:title" content={title} />
        <meta property="og:description" content={description} />
        <meta property="og:type" content="website" />
        <meta property="og:image" content="https://tanarin.dev/assets/images/hold-the-line.jpg" />
        <meta
          property="og:image:alt"
          content="Blue and red armies facing off on the beach in Hold the Line."
        />
        <meta name="twitter:card" content="summary_large_image" />
        <meta name="theme-color" content="#faf7ef" />
        <link rel="icon" href="/helmet.svg" type="image/svg+xml" />
      </Head>
      {ready ? <Battle query={router.query} key={router.asPath} /> : <main className="line-game" />}
    </>
  );
}
