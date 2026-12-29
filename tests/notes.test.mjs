import test from "node:test";
import assert from "node:assert/strict";
import { summarizeNote } from "../lib/notes/brief.mjs";

function check(transcript, score, fields) {
  const summary = summarizeNote(transcript);
  assert.equal(summary.score, score);
  assert.deepEqual(Object.fromEntries(summary.details.map(({ label, text }) => [label, text])), fields);
}

test("the sample separates the decision from the commitment and scores three details", () => {
  check("People keep missing their tasks in the transcript. Let’s put action items first. Maya will test the new layout by Friday.", 3, {
    Decision: "Put action items first", Owner: "Maya", Task: "Test the new layout", Deadline: "Friday",
  });
});

test("the strongest commitment wins over chitchat, preserving the original first-person phrase", () => {
  const note = "So, we can chat now. I'll send the review tomorrow at 3 PM.";
  check(note, 3, { Owner: "You", Task: "Send the review", Deadline: "Tomorrow at 3 PM" });
  assert.equal(summarizeNote(note).details[0].source, "I");
});

test("handles dates before a task, spoken times, and a separate deadline", () => {
  check("By Monday, José is going to ship the build.", 3, { Owner: "José", Task: "Ship the build", Deadline: "Monday" });
  check("Tess, can you update the slides by five tomorrow?", 3, { Owner: "Tess", Task: "Update the slides", Deadline: "Tomorrow by five" });
  check("Noah will send the invites. The deadline is next Friday.", 3, { Owner: "Noah", Task: "Send the invites", Deadline: "Next Friday" });
});

test("doesn't invent an owner or a deadline for a partial update", () => {
  check("Please call the venue by June 10th", 2, { Owner: "", Task: "Call the venue", Deadline: "June 10th" });
  check("Emma's going to write the report", 2, { Owner: "Emma", Task: "Write the report", Deadline: "" });
  check("Let's review the pull request.", 1, { Owner: "", Task: "Review the pull request", Deadline: "" });
});

test("a general message keeps its key point without awarding task credit", () => {
  check("The team liked the new layout.", 0, { Owner: "", "Key point": "The team liked the new layout", Deadline: "" });
  check("", 0, { Owner: "", Task: "", Deadline: "" });
});
