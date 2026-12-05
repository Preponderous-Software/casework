// Released saves keep loading. Each fixture in tests/fixtures/saves/ is what localStorage held (key ->
// the stored string) while the first-person game was played in headless Chromium (play.html, built
// from main at 0.0.1, driven by a copy of tools/fp-shots.cjs that dumped localStorage along the way):
//   v1-monday.json      after Monday's orientation: the first-person save only, no case yet
//   v1-first-case.json  after the first case (night-shift) was signed: the save and the kernel profile
//   v1-week-done.json   after the whole first week (three cases signed), before the last debrief talk
// Every one is loaded here the way play.html loads it (src/adapters/fp/save.ts loadSave, the kernel's
// migrate for casework.profile, the story's loadStory) and must come back whole.
//
// Contract: released fixtures never change. A new first-person save format bumps FP_SAVE_VERSION
// (src/adapters/fp/save.ts), keeps migrateSave reading every older format, and adds a
// v<FP_SAVE_VERSION>-<name>.json fixture, listed below by its file name. The kernel profile
// (PROFILE_VERSION, src/kernel/profile.ts) and the story state ride in the same fixtures: a change to
// either keeps loading these, and adds a fixture of its own.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { FP_SAVE_KEY, FP_SAVE_VERSION, loadSave, storeSave, type KeyValue } from "../src/adapters/fp/save.ts";
import { migrate } from "../src/kernel/profile.ts";
import { loadStory, objective } from "../src/casework/story/story.ts";

const FIXTURES = ["v1-monday.json", "v1-first-case.json", "v1-week-done.json"];
const DIR = new URL("./fixtures/saves/", import.meta.url);
const PROFILE_KEY = "casework.profile";

function fixture(name: string): Record<string, string> {
  const data = JSON.parse(readFileSync(new URL(name, DIR), "utf8")) as Record<string, unknown>;
  for (const [k, v] of Object.entries(data)) assert.equal(typeof v, "string", `${name}: ${k} must hold the stored string`);
  return data as Record<string, string>;
}
/** A localStorage stand-in holding the fixture; writes land in it too. */
function storage(data: Record<string, string>): KeyValue & { data: Record<string, string> } {
  const d = { ...data };
  return { data: d, getItem: (k) => (k in d ? d[k]! : null), setItem: (k, v) => void (d[k] = v) };
}
function boot(name: string) {
  const data = fixture(name);
  const kv = storage(data);
  const loaded = loadSave(kv);
  assert.ok(loaded.save, `${name}: the save loads`);
  assert.equal(loaded.warning, undefined, `${name}: no warning`);
  const profile = data[PROFILE_KEY] === undefined ? null : migrate(JSON.parse(data[PROFILE_KEY]!));
  const story = loadStory(loaded.save.story);
  return { data, kv, save: loaded.save, profile, story };
}

test("every fixture is listed, and every listed fixture exists", () => {
  assert.deepEqual(readdirSync(DIR).sort(), [...FIXTURES].sort());
});

test("there is a fixture for every save format up to FP_SAVE_VERSION", () => {
  assert.equal(FP_SAVE_VERSION, 1);
  for (let v = 1; v <= FP_SAVE_VERSION; v++) assert.ok(FIXTURES.some((f) => f.startsWith(`v${v}-`)), `no fixture for format ${v}`);
  for (const f of FIXTURES) assert.match(f, /^v\d+-[a-z0-9-]+\.json$/);
});

test("v1-monday.json: in the office after orientation, no case taken", () => {
  const { save, profile, story } = boot("v1-monday.json");
  assert.equal(save.at.location, "office");
  assert.equal(save.active, null);
  assert.deepEqual(save.cases, {});
  assert.equal(profile, null);
  assert.equal(story.day, 1);
});

test("v1-first-case.json: night-shift signed, its best score in the profile", () => {
  const { save, profile, story } = boot("v1-first-case.json");
  assert.deepEqual(Object.keys(save.cases), ["night-shift"]);
  assert.ok(profile!.records["case:night-shift"], "best score kept");
  assert.ok(Object.keys(profile!.skills).length > 0, "skills kept");
  assert.ok(story.seen.includes("started:night-shift"));
});

test("v1-week-done.json: the first week's three cases signed, the last debrief talk still to come", () => {
  const { save, profile, story } = boot("v1-week-done.json");
  assert.deepEqual(Object.keys(save.cases).sort(), ["basement-stairs", "kitchen-floor", "night-shift"]);
  for (const id of ["night-shift", "kitchen-floor", "basement-stairs"]) assert.ok(profile!.records[`case:${id}`], `${id}: best score kept`);
  assert.equal(story.day, 4);
  assert.equal(story.beat, "debrief");
  assert.equal(objective(story, save.active), "Talk to Dr. Achterberg about your certificate");
});

test("loading a fixture and saving straight away writes back the same strings", () => {
  for (const name of FIXTURES) {
    const { data, kv, save, profile, story } = boot(name);
    assert.equal(JSON.stringify(story), JSON.stringify(save.story), `${name}: story state`);
    storeSave(kv, save);
    assert.equal(kv.data[FP_SAVE_KEY], data[FP_SAVE_KEY], `${name}: first-person save`);
    if (profile) assert.equal(JSON.stringify(profile), data[PROFILE_KEY], `${name}: profile`);
  }
});
