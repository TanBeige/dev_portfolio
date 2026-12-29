export const formations = [
  {
    id: "phalanx",
    name: "Greek phalanx",
    description: "A deep wall of pikes. Keep the front together and protect the flanks.",
  },
  {
    id: "legion",
    name: "Roman legion",
    description: "Staggered cohorts. The rear line moves through the gaps to reinforce the front.",
  },
  {
    id: "hannibal",
    name: "Hannibal",
    description: "A bowed front. The center yields while the wings turn inward and cavalry circles behind.",
  },
];

export const names = {
  custom: "Custom army",
  line: "Marching order",
  phalanx: "Greek phalanx",
  legion: "Roman legion",
  hannibal: "Hannibal",
};
export const groups = { all: 255, infantry: 63, left: 67, center: 12, right: 176, cavalry: 192 };
export const shortcuts = { advance: "v", hold: "h", move: "m", flank: "f", withdraw: "r" };
export const labels = [
  "Left guard",
  "Left infantry",
  "Center left",
  "Center right",
  "Right infantry",
  "Right guard",
  "Left cavalry",
  "Right cavalry",
];

export function selectedName(mask, sectors = groups) {
  if (mask === 255) return "Entire army";
  const group = Object.keys(sectors).find((key) => sectors[key] === mask);
  if (group) return group[0].toUpperCase() + group.slice(1);
  let count = 0,
    index = 0;
  for (let i = 0; i < 8; i++)
    if (mask & (1 << i)) {
      index = i;
      count++;
    }
  return count === 1 ? labels[index] : count + " units";
}

function doctrine(text) {
  if (/hann?ibal|cannae|carthagin|double envelopment/.test(text)) return "hannibal";
  if (/roman|legion|checkerboard/.test(text)) return "legion";
  if (/greek|ph[ae][lr][aeiy]{0,2}n[xk]|macedon|pike wall/.test(text)) return "phalanx";
  return null;
}

const numbers = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine"];
const unitWord =
  /\b(?:units?|squads?|squadrons?|cohorts?|regiments?|legions?|battalions?)\s+(?:number\s+)?(?=\d)/g;

function troops(subject, fallback) {
  const numbered = subject.match(/\b(?:unit )?\d+(?: \+ \d+)*\b/);
  if (numbered) {
    let mask = 0;
    for (const n of numbered[0].match(/\d+/g)) {
      if (+n < 1 || +n > 8) return 0;
      mask |= 1 << (Number(n) - 1);
    }
    return mask;
  }
  const index = labels.findIndex((label) => subject.includes(label.toLowerCase()));
  if (index !== -1) return 1 << index;
  if (/cavalry|calvary|horse|rider/.test(subject)) return groups.cavalry;
  if (/infantry|foot|spears/.test(subject)) return groups.infantry;
  if (/center|middle/.test(subject)) return groups.center;
  if (/left/.test(subject)) return groups.left;
  if (/right/.test(subject)) return groups.right;
  if (/wings|flanks/.test(subject)) return groups.left | groups.right;
  if (/\b(all|everyone|army)\b/.test(subject)) return groups.all;
  return fallback;
}

// Record a relative step so rapid consecutive inputs can be replayed exactly.
export function shiftOrder(mask, direction) {
  return {
    type: "move",
    mask,
    translate: true,
    x: direction === "left" ? -10 : direction === "right" ? 10 : 0,
    z: direction === "forward" ? -8 : direction === "back" ? 8 : 0,
  };
}

// A direction shifts the selected formation. A point is a shared destination.
function moveOrder(mask, destination, sim) {
  const point = destination.match(/x ?(-?\d+) z ?(-?\d+)/);
  if (point)
    return {
      type: "move",
      mask,
      x: Math.max(-34, Math.min(34, +point[1])),
      z: Math.max(-27, Math.min(27, +point[2])),
    };
  if (!sim) return null;
  const units = sim.groups.slice(0, 8).filter((g) => g.count && mask & (1 << g.index));
  if (!units.length) return null;
  if (units.length > 1 && /^(?:left|right|forward|back)$/.test(destination)) {
    return shiftOrder(mask, destination);
  }
  let x = units.reduce((sum, g) => sum + g.x, 0) / units.length;
  let z = units.reduce((sum, g) => sum + g.z, 0) / units.length;
  if (/center|middle/.test(destination)) x = 0;
  if (/left/.test(destination)) x = /wing|side|edge|flank/.test(destination) ? -27 : Math.max(-34, x - 10);
  if (/right/.test(destination)) x = /wing|side|edge|flank/.test(destination) ? 27 : Math.min(34, x + 10);
  if (/forward|ahead|front|up/.test(destination)) z = Math.max(-27, z - 8);
  if (/back|rear|down/.test(destination)) z = Math.min(27, z + 8);
  return { type: "move", mask, x, z };
}

// Short Skydive tasks and keyboard orders use the same command path. Keep
// lists of unit IDs together while splitting independently addressed clauses.
export function parseOrder(input, selected = groups.all, sim) {
  const text = input
    .toLowerCase()
    .replace(/\b(zero|one|two|three|four|five|six|seven|eight|nine)\b/g, (word) => numbers.indexOf(word))
    .replace(/centre/g, "center")
    .replace(/[,;&.]+/g, " and ")
    .replace(/[^a-z0-9-]+/g, " ")
    .replace(unitWord, "unit ")
    .replace(/(\d) (?:and )+(?:unit )?(?=\d)/g, "$1 + ")
    .trim();
  if (/\b(reset|restart|new game)\b/.test(text) && !text.includes("camera")) return [{ type: "reset" }];
  const [ours, against = ""] = text.split(/\b(?:against|versus|vs)\b/);
  const formation = doctrine(ours);
  const opponent = doctrine(against);
  const orders = [];
  if (opponent) orders.push({ type: "opponent", formation: opponent });
  if (formation) orders.push({ type: "form", formation });
  let subject = formation ? groups.all : selected;
  for (const clause of text.split(/\b(?:then|and|while)\b/)) {
    if (/\b(pause|resume|unpause|continue)\b/.test(clause)) {
      orders.push({ type: "pause", value: /\bpause\b/.test(clause) });
      continue;
    }
    if (/\b(?:overview|overhead|fit armies|reset camera)\b/.test(clause)) {
      orders.push({ type: "camera", mode: "home" });
      continue;
    }
    const enemy = clause.match(/\b(?:red|enemy) (?:unit )?(\d+)\b/);
    const flank = clause.match(
      /\b(?:outflank|flank|circle|swing|around|on|down|up|to|via) (?:the )?(?:enemy s? ?)?(left|right)\b(?! (?:infantry|cavalry|guard))/,
    );
    const move =
      /\b(move|position|send|deploy|shift)\b/.test(clause) &&
      clause.match(
        /\b(?:to |toward |towards )?(?:the )?(?:(?:left|right)(?: (?:wing|side|edge|flank))?|center|middle|front|rear|forward|ahead|back|up|down|x ?-?\d+ z ?-?\d+)\b(?! (?:infantry|cavalry|guard|left|right))/g,
      );
    let action;
    if (/hold|brace|defend|stop|stand fast/.test(clause)) action = "hold";
    else if (/fall back|pull.*back|withdraw|retreat|regroup/.test(clause)) action = "withdraw";
    else if (
      /\b(flank|surround|encircle|behind|around|outflank|circle)\b/.test(clause) &&
      !/charge|attack|advance/.test(clause) &&
      !(move && move.at(-1).endsWith("flank"))
    )
      action = "flank";
    else if (/charge|attack|rush|advance|push|march|assault|engage/.test(clause)) action = "advance";
    else if (move) action = "move";
    const destination = action === "move" ? move.at(-1) : action === "flank" ? flank?.[0] : null;
    const remaining = clause.replace(enemy?.[0] || "", "").replace(destination || "", "");
    const mask = troops(remaining, subject);
    if (!mask || (enemy && !(+enemy[1] >= 1 && +enemy[1] <= 8))) return [];
    if (/follow|track|cinematic|zoom in/.test(clause)) {
      orders.push({ type: "camera", mode: "follow", mask });
      subject = mask;
    }
    if (action) {
      const cmd = action === "move" ? moveOrder(mask, destination, sim) : { type: action, mask };
      if (!cmd) return [];
      if (action === "flank" && flank) cmd.direction = flank[1] === "left" ? -1 : 1;
      if (action === "advance" && enemy) cmd.target = 7 + Number(enemy[1]);
      orders.push(cmd);
      subject = mask;
    } else if (/\b(?:select|command)\b/.test(clause)) {
      orders.push({ type: "select", mask });
      subject = mask;
    }
  }
  if (
    !/\b(don t|do not|without|before)\b/.test(text) &&
    (orders.some((order) => order.type === "advance" || order.type === "flank") ||
      /\b(fight|start|begin|win|beat|launch)\b/.test(text))
  )
    orders.push({ type: "start" });
  return orders;
}
