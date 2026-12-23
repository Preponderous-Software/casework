// The play milestones the arcade counts: each is announced at its moment and not before.
import { test } from "node:test";
import assert from "node:assert/strict";
import { announce, caseReached, weekReached } from "../src/adapters/web/reached.ts";
import { newStory, storyStep, type StoryEvent, type StoryState } from "../src/casework/story/index.ts";

function collect() {
  const got: string[] = [];
  return { got, send: (id: string) => void got.push(id) };
}

test("case events announce the first finding and the signature, nothing else", () => {
  const { got, send } = collect();
  caseReached([{ type: "rejected", reason: "no" }, { type: "nothing-new", region: "head" }, { type: "ran", procedure: "external", revealed: [] }], send);
  assert.deepEqual(got, []);
  caseReached([{ type: "revealed", finding: "rigor" }], send);
  assert.deepEqual(got, ["first-finding"]);
  caseReached([{ type: "signed", score: { total: 1 } as never }], send);
  assert.deepEqual(got, ["first-finding", "case-signed"]);
  caseReached([{ type: "ran", procedure: "scene", revealed: ["temp"] }], send);
  assert.deepEqual(got, ["first-finding", "case-signed", "first-finding"]);
});

test("the second signed case and the end of the week are announced once, when they happen", () => {
  const { got, send } = collect();
  const step = (s: StoryState, e: StoryEvent) => {
    const r = storyStep(s, e);
    weekReached(s, r.state, send);
    return r.state;
  };
  let s = step(newStory(), { kind: "signed", caseId: "night-shift", score: 50 });
  s = step(s, { kind: "signed", caseId: "night-shift", score: 90 });
  assert.deepEqual(got, []);
  s = step(s, { kind: "signed", caseId: "kitchen-floor", score: 50 });
  assert.deepEqual(got, ["second-case-signed"]);
  s = step(s, { kind: "signed", caseId: "basement-stairs", score: 50 });
  assert.deepEqual(got, ["second-case-signed"]);
  weekReached(s, { ...s, beat: "end" }, send);
  assert.deepEqual(got, ["second-case-signed", "week-finished"]);
  weekReached({ ...s, beat: "end" }, { ...s, beat: "end" }, send);
  assert.equal(got.length, 2);
});

test("announce dispatches on the page's window and never throws", () => {
  assert.doesNotThrow(() => announce("case-taken"));
  const seen: string[] = [];
  const fake = new EventTarget();
  fake.addEventListener("arcade:reached", (e) => seen.push((e as CustomEvent<string>).detail));
  Object.assign(globalThis, { window: fake });
  try {
    announce("case-taken");
  } finally {
    delete (globalThis as { window?: unknown }).window;
  }
  assert.deepEqual(seen, ["case-taken"]);
});
