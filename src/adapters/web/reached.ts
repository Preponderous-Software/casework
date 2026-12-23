// Play milestones: the page announces each one as an "arcade:reached" event, which only the arcade
// listens for. It reads what already happened and never changes play.
import type { Event } from "../../casework/case/play.ts";
import { isWeekDone, weekScores, type StoryState } from "../../casework/story/index.ts";

export type Announce = (id: string) => void;

export function announce(id: string): void {
  try {
    window.dispatchEvent(new CustomEvent("arcade:reached", { detail: id }));
  } catch {
    /* never into the game */
  }
}

/** After a reducer command on a case (first person or classic pages). */
export function caseReached(events: Event[], send: Announce = announce): void {
  for (const e of events) {
    if (e.type === "revealed" || (e.type === "ran" && e.revealed.length > 0)) send("first-finding");
    if (e.type === "signed") send("case-signed");
  }
}

/** After a story step: only what this step changed, so loading a save announces nothing. */
export function weekReached(before: StoryState, after: StoryState, send: Announce = announce): void {
  const signed = (s: StoryState) => Object.keys(weekScores(s)).length;
  if (signed(before) < 2 && signed(after) >= 2) send("second-case-signed");
  if (!isWeekDone(before) && isWeekDone(after)) send("week-finished");
}
