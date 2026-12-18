import { expect, it } from "vitest";
import { advancedAdvice } from "../../src/advanced";
import { exportBackup, importBackup, recordEvent, retainHelp, type Learner } from "../../src/learning";
import { mastersStart } from "../../src/masters";
import { recallFor } from "../../src/recall";
import { planPractice } from "../../src/practice";
import { explorer, play, returning, visit } from "../fixtures/recall";

const advice = (profile: Learner, clock = returning) => advancedAdvice(profile, clock).find(a => a.topic === "rescue")!;
const warm = ["masters-02", "masters-06", "masters-10", "masters-14", "masters-18"];
const moves = ["d4e5", "a6a7", "e5g4", "b5a6", "c4b5"];
const solve = (state: ReturnType<typeof explorer>, id: string, clock = visit) =>
  play(state, id, clock, { mastersMove: moves[warm.indexOf(id)] });
const four = () => warm.slice(0, 4).reduce((state, id) => solve(state, id), explorer());

it("SQ-25 AC-01: five recent layouts, four independent wins across two days and an unfamiliar transfer", () => {
  const few = four();
  expect(advice(few.profiles[0]).ready).toBe(false);
  expect(advice(solve(few, warm[4]).profiles[0])).toMatchObject({ ready: false, days: 1 });
  const state = solve(play(solve(explorer(), warm[0]), warm[1], visit, { assistance: "hinted", mastersMove: moves[1] }), warm[2]);
  const ready = solve(solve(state, warm[3]), warm[4], returning);
  const profile = ready.profiles[0];
  expect(advice(profile)).toMatchObject({ ready: true, successes: 4, days: 2 });
  expect(advice({ ...profile, stars: { ...profile.stars, awards: Array(500).fill(profile.stars.awards[0]) } })).toEqual(advice(profile));
  expect(advice(play(ready, warm[3], returning, { outcome: "wrong-answer", mastersMove: "b5c4" }).profiles[0]).ready).toBe(false);
  expect(advice(profile, { ...returning, today: "2028-04-01" })).toMatchObject({ ready: false, successes: 0 });
  expect(planPractice(profile, returning, "quick").activityIds.every(id => !id.startsWith("masters-"))).toBe(true);
});

it("AC-01: repetitions, old unknowns, guided Strategy and previously seen transfer targets cannot qualify", () => {
  expect(advice(explorer().profiles[0]).ready).toBe(false);
  const repeated = warm.reduce(state => solve(state, warm[0]), explorer());
  expect(advice(solve(repeated, warm[0], returning).profiles[0]).successes).toBe(1);
  const guided = play(explorer(), "strategy-protect-a-friend");
  expect(advice(guided.profiles[0]).successes).toBe(0);
  const applied = play(guided, "strategy-protect-a-friend-apply", returning).profiles[0];
  expect(advice(applied)).toMatchObject({ successes: 1, transfer: false });
  expect(recallFor(applied, returning).concepts[0].evidence.transfer).toBeUndefined();
  const early = [...warm.slice(2), ...warm.slice(0, 2)].reduce((s, id, i) => solve(s, id, i < 3 ? visit : returning), guided);
  const replay = solve(early, warm[4], returning).profiles[0];
  expect(advice(replay)).toMatchObject({ successes: 5, days: 2, ready: false });
  expect(advice({ ...replay, history: replay.history.map(e => ({ ...e, diagnostic: undefined })) }).successes).toBe(0);
  const before = structuredClone(replay);
  advice(replay);
  expect(replay).toEqual(before);
});

it("AC-01: a future repeat cannot replace a recent source before transfer is evaluated", () => {
  const source = solve(explorer(), warm[0]);
  const future = solve(source, warm[0], { today: "2028-03-01", sessionId: "ahead" });
  const helped = play(future, warm[1], visit, { assistance: "hinted", mastersMove: moves[1] });
  const profile = solve(solve(solve(helped, warm[2]), warm[3]), warm[4], returning).profiles[0];
  const result = advice(profile);
  expect(result).toMatchObject({ ready: true, successes: 4, days: 2 });
  expect(result.rows.filter(row => row.source).map(row => [row.event.activityId, row.source?.id]))
    .toEqual([[warm[4], "turn-0"], [warm[2], "turn-0"]]);
  expect(recallFor(profile, returning).concepts[0].evidence.transfer).toEqual({ source: "turn-1", target: "turn-3" });
});

it("AC-01: correcting the clock cannot make a previously attempted layout unfamiliar", () => {
  const exposed = solve(explorer(), warm[2], { today: "2028-03-01", sessionId: "ahead" });
  const early = solve(solve(exposed, warm[3]), warm[4]);
  const sources = solve(solve(early, warm[0], returning), warm[1], returning);
  const profile = solve(sources, warm[2], returning).profiles[0];
  expect(advice(profile)).toMatchObject({ ready: false, transfer: false, successes: 5, days: 2 });
});

it("AC-01: a source learned after opening a line cannot qualify after a clock correction", () => {
  const opened = play(explorer(), "masters-21", { today: "2028-03-01", sessionId: "ahead" },
    { outcome: "progress", mastersMove: "a1a8" });
  const source = play(opened, "masters-01", returning, { mastersMove: "a1a8" });
  const profile = play(source, "masters-21", returning, { mastersMove: "a8e8" }).profiles[0];
  expect(advancedAdvice(profile, returning).find(row => row.topic === "mate"))
    .toMatchObject({ successes: 2, transfer: false });
});

it("AC-01: correction after coaching cannot create transfer; old source dates fall out of the window", () => {
  const source = solve(explorer(), warm[0]);
  const miss = play(source, warm[2], visit, { outcome: "wrong-answer", mastersMove: "g1h1" });
  const restored = importBackup(exportBackup(miss), 12);
  expect(restored.profiles[0].pendingHelp[warm[2]]).toBe("hinted");
  const corrected = solve(restored, warm[2], returning);
  expect(advice(corrected.profiles[0])).toMatchObject({ successes: 1, transfer: false });
  const late = { ...returning, today: "2028-03-29" };
  expect(advice(solve(source, warm[2], late).profiles[0], late)).toMatchObject({ successes: 1, transfer: false });
});

it("AC-03: only a valid saved first move can resume; completion clears it and stays assisted exactly once", () => {
  const id = "masters-21";
  const first = play(explorer(), id, visit, { outcome: "progress", mastersMove: "a1a8" });
  const helped = retainHelp(first, first.activeId!, id, "hinted");
  const restored = importBackup(exportBackup(helped), 42);
  expect(mastersStart(restored.profiles[0].history, id)).toBe("a1a8");
  expect(restored.profiles[0].stars.awards).toHaveLength(0);
  const input = { id: "finish", activityId: id, sessionId: "finish", outcome: "completed", assistance: "independent", mastersMove: "e1e8" } as const;
  const done = recordEvent(restored, restored.activeId!, input);
  expect(recordEvent(done, done.activeId!, input)).toEqual(done);
  expect(mastersStart(done.profiles[0].history, id)).toBeUndefined();
  expect(done.profiles[0].completed[id]).toBe("hinted");
  expect(done.profiles[0].stars.awards.map(a => [a.reason, a.subject])).toEqual([
    ["completion", "masters-21@1"], ["challenge", "puzzles"],
  ]);
  expect(() => recordEvent(done, done.activeId!, { ...input, id: "second" })).toThrow(/move/i);
  expect(() => importBackup(exportBackup(helped).replace("a1a8", "a1a3"), 42)).toThrow();
});

it("AC-01: a resumed line counts once only when the source predates the first move", () => {
  const source = (s: ReturnType<typeof explorer>) => play(s, "masters-01", visit, { mastersMove: "a1a8" });
  const begin = (s: ReturnType<typeof explorer>) => play(s, "masters-21", visit, { outcome: "progress", mastersMove: "a1a8" });
  const finish = (s: ReturnType<typeof explorer>) => play(s, "masters-21", returning, { mastersMove: "a8e8" });
  const mate = (s: ReturnType<typeof explorer>) => advancedAdvice(s.profiles[0], returning).find(a => a.topic === "mate");
  expect(mate(finish(begin(source(explorer()))))).toMatchObject({ successes: 2, transfer: true });
  expect(mate(finish(source(begin(explorer()))))).toMatchObject({ successes: 2, transfer: false });
  const helped = begin(source(explorer()));
  expect(mate(finish(retainHelp(helped, helped.activeId!, "masters-21", "demonstrated")))).toMatchObject({ successes: 1, transfer: false });
});
