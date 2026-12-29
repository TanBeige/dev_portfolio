// A small extractive summary for a one-task update. Keep the original phrases
// for the animation. Missing details stay empty rather than being guessed.
const weekday = "mon(?:day)?|tue(?:sday)?|wed(?:nesday)?|thu(?:rsday)?|fri(?:day)?|sat(?:urday)?|sun(?:day)?";
const month = "jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?";
const calendar = [
  "(?:(?:this|next) )?(?:" + weekday + ")",
  "(?:next|this) (?:week|month|weekend|morning|evening|afternoon)",
  "(?:the )?end of (?:the )?(?:day|week|month)",
  "(?:" + month + ") \\d{1,2}(?:st|nd|rd|th)?",
  "tomorrow|tonight|today|noon|midnight",
].join("|");
const datePattern = new RegExp("\\b(?:(?:by|on|before|until|for) )?(?:" + calendar + ")\\b(?: (?:morning|afternoon|evening|night))?", "i");
const timePattern = /\b(?:at|by|before) (?:\d{1,2}(?::\d{2})?|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)(?: ?(?:[ap]\.?m|o['’]clock))?\b/i;
const decisionPattern = /\b(?:let['’]s|we(?:['’]ve)? (?:agreed|decided)(?: to| that)?|the decision (?:is|was)(?: to)?) (.+)/i;
const commitment = /\b([\p{L}’-]+)(?:['’]ll| (?:will|can|should|needs? to|have to|has to)|(?:['’](?:m|re|s)| (?:am|is|are)) (?:going to|gonna|responsible for)) (.+)/iu;
const assignment = /^([\p{L}’-]+),? (?:can you|could you|will you|please) (.+)/iu;
const ongoing = /^([\p{L}’-]+)(?:['’](?:m|re|s)| (?:am|is|are)) (\p{L}+ing .+)/iu;
const command = /^(?:send|ship|call|set up|share|test|prepare|review|write|finish|deliver|fix|update|build|launch|post|design|book|schedule|check|email|publish|submit|create|draft|move|make|take|order|bring|meet|plan|pick up|run|add|pay|release|complete|follow up|start|buy|remind|organize|invite)\b.+/i;

function tidy(text) {
  return text.replace(/^[,.:;\s]+|[.!?,:;\s]+$/g, "").replace(/\s+/g, " ");
}

function capitalise(text) {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function extract(sentence) {
  const date = sentence.match(datePattern)?.[0] || "";
  const time = sentence.match(timePattern)?.[0] || "";
  const deadline = [date, time].filter(Boolean).join(" ");
  const clause = tidy(sentence.replace(date, "").replace(time, ""))
    .replace(/^(?:(?:hey|okay|ok|so|well|please|um|uh|then|and|also|yeah)[, ]+)+/i, "")
    .replace(/,? (?:and )?(?:the deadline is|it(?:'s| is) due|it should be done|due)$/i, "");
  const direct = clause.match(assignment) || clause.match(commitment) || clause.match(ongoing);
  const proposal = clause.match(decisionPattern);
  const owner = direct?.[1] || "";
  const task = tidy(direct?.[2] || proposal?.[1] || clause.match(command)?.[0] || "");
  const weight = (task ? 2 : 0) + (owner ? 2 : 0) + (deadline ? 1 : 0);
  return { owner, task, deadline, weight, sentence };
}

export function summarizeNote(transcript) {
  const sentences = transcript.trim().replace(/\s+/g, " ").split(/(?<=[.!?;])\s+/);
  const candidates = sentences.map(extract);
  const best = candidates.reduce((a, b) => a.weight >= b.weight ? a : b);
  const { owner, task, sentence } = best;
  const due = candidates.find(item => /^(?:the deadline|it['’]s due|it is due|due )/i.test(item.sentence));
  const deadline = best.deadline || due?.deadline || "";
  const decision = sentences.find(s => s !== sentence && decisionPattern.test(s));
  const keyPoint = tidy(sentence).split(" ").slice(0, 20).join(" ");
  const who = /^i$/i.test(owner) ? "You" : capitalise(owner);
  const when = deadline.replace(/^(?:by|on|for) /i, "");
  const details = [
    { label: "Owner", text: who, source: owner },
    { label: task || !keyPoint ? "Task" : "Key point", text: capitalise(task || keyPoint), source: task || keyPoint },
    { label: "Deadline", text: capitalise(when), source: deadline },
  ];
  if (task && decision) {
    const source = tidy(decision.match(decisionPattern)[1]);
    details.unshift({ label: "Decision", text: capitalise(source), source });
  }
  return { details, score: [owner, task, deadline].filter(Boolean).length };
}
