import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { recommend } from "../../src/curriculum";
import { recallFor } from "../../src/recall";
import {
  beginPractice, createProfile, ensureAdventure, ensureDailyPuzzles, exportBackup, importBackup, loadLearning, migrate, recordEvent, resetProfile, retainHelp,
  rankFor, saveEvent, saveLearning, starsFor, type LearningState, type RecordInput,
} from "../../src/learning";
import { beforePrizeReceipts, saves, seedProgress } from "../fixtures/progress";
import { explorer, play, returning, start, visit } from "../fixtures/recall";

const totals = (state: LearningState, day = start) => starsFor(state.profiles[0], day);
const solve = (id: string, activityId = "knight-01", time = `${start}T12:00:00`): RecordInput => ({
  id, activityId, sessionId: "visit", outcome: "completed", assistance: "independent", now: new Date(time),
});
const returnBoard = "move-bishop-04";
const recovery = { starEvidence: { recallOf: "miss" } };
function requestHelp(state: LearningState, mode: "hinted" | "demonstrated" = "hinted") {
  vi.useFakeTimers({ toFake: ["Date"], now: new Date(`${start}T23:30:00`) });
  try { return retainHelp(state, state.activeId!, returnBoard, mode); }
  finally { vi.useRealTimers(); }
}
function spacedMiss(state: LearningState) {
  const miss = play(state, "move-bishop-02", visit, { id: "miss", outcome: "bad-trace" });
  return play(play(miss, "knight-01"), "knight-02");
}

describe("AC-01: Lark Star identities", () => {
  it("pays a helped completion and later independent solution once, not practice or replays", () => {
    let state = explorer();
    const id = state.activeId!;
    state = retainHelp(state, id, "knight-01", "hinted");
    state = play(state, "knight-01", visit, { outcome: "illegal-move" });
    expect(state.profiles[0].stars).toMatchObject({ awards: [] });
    const helped = solve("helped");
    state = recordEvent(state, id, helped);
    expect(recordEvent(state, id, helped)).toEqual(state);
    expect(totals(state)).toMatchObject({ lifetime: 5, daily: 5, awards: [
      { reason: "completion", eventId: "helped", points: 5 },
    ] });
    state = play(state, "knight-01", returning);
    state = play(state, "knight-01", returning);
    expect(totals(state, returning.today)).toMatchObject({ lifetime: 10, daily: 5 });
    expect(totals(state).awards.map(a => a.reason)).toEqual(["completion", "independent"]);
    expect(totals(play(state, "move-knight-01")).lifetime).toBe(15);
  });

  it("stacks first independent solves, one challenge per world and a new badge", () => {
    let state = play(explorer(), "fork-01");
    expect(totals(state).awards.map(a => a.points)).toEqual([5, 5, 25]);
    state = play(state, "fork-02");
    state = play(state, "fork-03", returning);
    expect(totals(state)).toMatchObject({ lifetime: 85, daily: 45, rank: "Pawn Pioneer" });
    expect(totals(state).awards.at(-1)).toMatchObject({ reason: "badge", subject: "fork", eventId: "turn-2", points: 30 });
    expect(totals(play(state, "fork-03"))).toEqual(totals(state));
    expect(totals(play(state, "pawn-01")).lifetime).toBe(120);
  });

  it("requires a spaced independent recovery of the named miss, once per concept", () => {
    const missed = play(explorer(), "move-bishop-02", visit, { outcome: "bad-trace" });
    const claim = { starEvidence: { recallOf: "turn-0" } };
    for (const attempt of [
      () => play(missed, "move-bishop-02", visit, claim),
      () => play(missed, "move-rook-02", returning, claim),
      () => play(missed, "move-bishop-04", returning, { ...claim, assistance: "hinted" }),
      () => play(missed, "move-bishop-04", returning, { starEvidence: { recallOf: "unknown" } }),
    ]) expect(attempt).toThrow(/recall/i);
    expect(totals(play(missed, "move-bishop-04", returning)).lifetime).toBe(10);
    let state = play(missed, "move-bishop-04", returning, claim);
    expect(totals(state).awards.at(-1)).toMatchObject({ reason: "recall", subject: "movement.bishop", points: 10 });
    state = play(state, "move-bishop-02", returning, { outcome: "bad-trace" });
    state = play(state, "move-bishop-04", { today: "2028-03-02", sessionId: "later" }, { starEvidence: { recallOf: "turn-2" } });
    expect(totals(state).lifetime).toBe(20);
  });

  it("counts distinct intervening boards, not repeated solves, progress or a copied answer", () => {
    const claim = { starEvidence: { recallOf: "turn-0" } };
    const missed = play(explorer(), "move-bishop-02", visit, { outcome: "bad-trace" });
    const repeated = play(play(missed, "knight-01"), "knight-01");
    expect(() => play(repeated, "move-bishop-02", visit, claim)).toThrow(/recall/i);
    const spaced = play(repeated, "knight-02");
    expect(totals(play(spaced, "move-bishop-02", visit, claim)).awards.at(-1)?.points).toBe(10);
    const progress = play(explorer(), "rook-01", visit, { outcome: "progress" });
    expect(() => play(progress, "rook-01", returning, claim)).toThrow(/recall/i);
    const copied = play(explorer(), "move-bishop-04", visit, { assistance: "demonstrated" });
    const retry = play(copied, "move-bishop-02", visit, { outcome: "bad-trace" });
    expect(() => play(play(play(retry, "knight-01"), "knight-02"), "move-bishop-04", visit,
      { starEvidence: { recallOf: "turn-1" } })).toThrow(/recall/i);
  });

  it.each([
    ["completed", "solved"], ["practice", "bad-trace"], ["completed", undefined], ["practice", undefined],
  ] as const)("checks same-day v6 help without paying it: %s, diagnostic %s", (outcome, diagnostic) => {
    const { stars, ...profile } = beforePrizeReceipts(explorer().profiles[0]);
    const state = migrate({ version: 6, activeId: profile.id, revision: 1, profiles: [{
      ...profile, history: [{ id: "old", activityId: "move-bishop-04", sessionId: "old-visit", contentVersion: 1,
        mode: "digital", title: "Trace", skills: ["movement-bishop"], timestamp: `${start}T12:00:00.000Z`,
        timezoneOffset: 0, localDate: start, assistance: "demonstrated", diagnostic, outcome }],
      pendingHelp: diagnostic === "bad-trace" ? { "move-bishop-04": "demonstrated" } : {},
    }] });
    expect(state.profiles[0].stars.awards).toEqual(stars.awards);
    // Clear outstanding help on another date so only the legacy row can disqualify today's claim.
    const completed = diagnostic === "bad-trace" ? play(state, "move-bishop-04", { ...visit, today: "2028-02-27" }) : state;
    const missed = play(completed, "move-bishop-02", visit, { id: "miss", outcome: "bad-trace" });
    const spaced = play(play(missed, "knight-01"), "knight-02");
    const claim = { starEvidence: { recallOf: "miss" } };
    const today = () => play(spaced, "move-bishop-04", visit, claim);
    if (outcome === "practice" && !diagnostic) expect(totals(today()).awards.at(-1)?.reason).toBe("recall");
    else expect(today).toThrow(/recall/i);
    expect(totals(play(spaced, "move-bishop-04", returning, claim)).awards.at(-1)?.reason).toBe("recall");
  });

  it("requires three ordered matching set solves and keeps the assigned day across midnight", () => {
    const step = (position: 1 | 2 | 3, day = start) => ({ starEvidence: { dailySet: { day, position } } });
    let state = play(explorer(), "knight-01", visit, step(1));
    expect(() => play(state, "knight-02", visit, step(3))).toThrow(/daily/i);
    expect(() => play(state, "knight-02", visit, { ...step(2), outcome: "unsolved" })).toThrow(/daily/i);
    expect(() => play(state, "knight-01", visit, step(2))).toThrow(/daily/i);
    state = play(state, "knight-02", visit, step(2));
    expect(() => play(state, "move-rook-02", returning, step(3, returning.today))).toThrow(/daily/i);
    expect(totals(state).lifetime).toBe(20);
    state = play(state, "move-rook-02", returning, step(3));
    expect(totals(state, returning.today)).toMatchObject({ lifetime: 45, daily: 25 });
    expect(totals(state).awards.at(-1)).toMatchObject({ reason: "daily-set", subject: start, points: 15 });
    expect(() => play(state, "rook-02", returning, step(3))).toThrow(/daily/i);
    expect(totals(play(state, "move-rook-02"))).toEqual(totals(state));
    expect(importBackup(exportBackup(state), 0)).toEqual(state);
    state.profiles[0].history[1].starEvidence = step(1).starEvidence;
    expect(() => exportBackup(state)).toThrow(/daily/i);
  });

  it("selects each rank at its boundary and keeps it until the next threshold", () => {
    const levels = [
      [0, "Little Explorer"], [50, "Pawn Pioneer"], [150, "Rook Ranger"], [300, "Bishop Adventurer"],
      [500, "Knight Scout"], [750, "Castle Guardian"], [1000, "Royal Explorer"], [1500, "Chess Hero"],
      [2500, "Squarelark Champion"],
    ] as const;
    for (const [index, [threshold, rank]] of levels.entries()) {
      expect(rankFor(threshold)).toBe(rank);
      if (index) expect(rankFor(threshold - 1)).toBe(levels[index - 1][1]);
    }
    expect(rankFor(5000)).toBe("Squarelark Champion");
  });
});

describe("AC-02: saved rewards", () => {
  beforeEach(async () => {
    await new Promise<void>((resolve, reject) => {
      const request = indexedDB.deleteDatabase("squarelark");
      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    });
  });

  it("does not pay old practice/completion pairs, diagnostics or badges on upgrade", async () => {
    expect(totals(migrate(saves.legacyPair)).lifetime).toBe(0);
    const [fern, moss] = saves.v5.profiles;
    const raw = { ...saves.v5, version: 6, profiles: [
      { ...fern, journey: { ...fern.journey, classicThroughRun: 0 } },
      { ...moss, journey: { ...moss.journey, classicThroughRun: 0 }, history: [
        ...moss.history.slice(0, -1),
        { ...moss.history.at(-1)!, id: "again:piece-04", activityId: "piece-04", title: "Meet the pawn", skills: ["pieces"] },
      ] },
    ] };
    await seedProgress(raw);
    const state = await loadLearning();
    expect(state.profiles).toEqual(raw.profiles.map(p => ({ ...p, stars: { start: p.history.length, awards: [] },
      viewedPrizeIds: [JSON.stringify([p.id, p.history[0].localDate, p.history[0].id])] })));
    expect(importBackup(JSON.stringify({ format: "squarelark-backup", version: 1, state: raw }), raw.revision)).toEqual(state);
    expect(state.profiles.map(p => starsFor(p, start).lifetime)).toEqual([0, 0]);
    const saved = await saveEvent(state, "fern", solve("fresh"));
    expect(saved.newAwards.map(a => a.reason)).toEqual(["completion", "independent"]);
    expect(totals(await loadLearning()).lifetime).toBe(10);
  });

  it("pays each pinned puzzle day once on its final solve, even when two sets are solved tomorrow", async () => {
    let state = explorer();
    const id = state.activeId!;
    for (const day of [start, returning.today]) {
      state = await saveLearning(ensureDailyPuzzles(state, id, day));
      const set = state.profiles[0].puzzles![day];
      for (const position of [0, 1, 2] as const) {
        const activityId = set.steps[position].activityId, puzzle = { day, position };
        if (position === 1) state = await saveLearning(retainHelp(state, id, activityId, "hinted", puzzle));
        const input = { ...solve(`${day}-${position}`, activityId, `${returning.today}T10:00:00`), puzzle };
        const saved = await saveEvent(state, id, input);
        state = saved.state;
        expect(saved.newAwards.filter(a => a.reason === "daily-set")).toEqual(position === 2
          ? [{ reason: "daily-set", subject: day, eventId: input.id, points: 15, localDate: returning.today }] : []);
        expect(await saveEvent(state, id, input)).toEqual({ state, newAwards: [] });
      }
    }
    const restored = importBackup(exportBackup(await loadLearning()), state.revision);
    expect(totals(restored).daily).toBe(0);
    expect(totals(restored).awards.filter(a => a.reason === "daily-set").map(a => a.subject)).toEqual([start, returning.today]);
    restored.profiles[0].stars.awards.find(a => a.reason === "daily-set")!.subject = returning.today;
    expect(() => importBackup(JSON.stringify({ format: "squarelark-backup", version: 1, state: restored }), 0)).toThrow(/award evidence/i);
  });

  it("does not acknowledge a different puzzle as a durable retry", async () => {
    const state = explorer(), id = state.activeId!;
    const saved = await saveLearning(ensureDailyPuzzles(state, id, start));
    const input = { ...solve("one", "square-01"), puzzle: { day: start, position: 0 as const } };
    const completed = await saveEvent(saved, id, input);
    await expect(saveEvent(completed.state, id, { ...input, puzzle: { day: returning.today, position: 0 } }))
      .rejects.toThrow(/already in use/i);
    expect(await loadLearning()).toEqual(completed.state);
  });

  it("requires three post-upgrade puzzle solves, not just a migrated final step or a second set tag", () => {
    const state = explorer(), id = state.activeId!;
    const opened = ensureDailyPuzzles(state, id, start);
    const first = { day: start, position: 0 } as const;
    const tagged = { puzzle: first, starEvidence: { dailySet: { day: start, position: 1 as const } } };
    const one = play(opened, "square-01", visit, { puzzle: first });
    for (const before of [opened, one]) {
      const { stars, ...legacy } = beforePrizeReceipts(before.profiles[0]);
      expect(stars.awards).toHaveLength(before === opened ? 0 : 1);
      const upgraded = migrate({ ...before, version: 6, profiles: [legacy] });
      const started = before === opened ? play(upgraded, "square-01", visit, { puzzle: first }) : upgraded;
      const two = play(started, "place-01", visit, { puzzle: { day: start, position: 1 } });
      const three = play(two, "place-02", returning, { puzzle: { day: start, position: 2 } });
      const restored = importBackup(exportBackup(three), 0);
      expect(totals(restored, returning.today)).toMatchObject(before === opened
        ? { daily: 25, lifetime: 40 } : { daily: 10, lifetime: 20 });
      expect(restored.profiles[0].puzzles![start].cursor).toBe(3);
    }
    expect(() => play(opened, "square-01", visit, tagged)).toThrow(/daily/i);
    const backup = JSON.parse(exportBackup(one));
    backup.state.profiles[0].history[0].starEvidence = tagged.starEvidence;
    expect(() => importBackup(JSON.stringify(backup), 0)).toThrow(/daily/i);
  });

  describe("pinned puzzle assistance", () => {
    const puzzle = { day: start, position: 1 } as const;
    function secondBoard() {
      const initial = explorer();
      return play(ensureDailyPuzzles(initial, initial.activeId!, start), "square-01", visit,
        { puzzle: { day: start, position: 0 } });
    }

    it.each(["hinted", "demonstrated"] as const)("validates %s activity help transferred before the first puzzle attempt", mode => {
      const initial = play(explorer(), "place-01", visit, { assistance: "hinted" });
      const opened = ensureDailyPuzzles(initial, initial.activeId!, start);
      expect(opened.profiles[0].puzzles![start].steps[0].activityId).toBe("place-01");
      const helped = retainHelp(opened, opened.activeId!, "place-01", mode);
      const explored = play(helped, "place-01");
      const backup = JSON.parse(exportBackup(explored));
      const restored = importBackup(JSON.stringify(backup), 0);
      const resumed = play(restored, "place-01", returning, { puzzle: { day: start, position: 0 } });
      expect(resumed.profiles[0].history.at(-1)?.assistance).toBe(mode);
      expect(totals(resumed).lifetime).toBe(5);
      delete backup.state.profiles[0].puzzles[start].pendingHelp;
      expect(() => importBackup(JSON.stringify(backup), 0)).toThrow(/puzzle.*help/i);
      const forged = JSON.parse(exportBackup(resumed));
      const last = forged.state.profiles[0].history.at(-1);
      last.assistance = "independent";
      forged.state.profiles[0].stars.awards.push({ reason: "independent", subject: "place-01@1", eventId: last.id });
      expect(() => importBackup(JSON.stringify(forged), 0)).toThrow(/puzzle.*help/i);
    });

    it("does not transfer help cleared before the set opens, even at the same history boundary", () => {
      const initial = play(explorer(), "place-01", visit, { assistance: "hinted" });
      const helped = retainHelp(initial, initial.activeId!, "place-01", "hinted");
      const explored = play(helped, "place-01");
      const opened = ensureDailyPuzzles(explored, explored.activeId!, start);
      const resumed = play(importBackup(exportBackup(opened), 0), "place-01", returning,
        { puzzle: { day: start, position: 0 } });
      expect(resumed.profiles[0].history.at(-1)?.assistance).toBe("independent");
      expect(totals(resumed).lifetime).toBe(10);
    });

    it("transfers already outstanding help when a set opens at the same history boundary", () => {
      const initial = play(explorer(), "place-01", visit, { assistance: "hinted" });
      const helped = retainHelp(initial, initial.activeId!, "place-01", "demonstrated");
      const opened = ensureDailyPuzzles(helped, helped.activeId!, start);
      const explored = play(opened, "place-01");
      const backup = JSON.parse(exportBackup(explored));
      expect(play(importBackup(JSON.stringify(backup), 0), "place-01", returning,
        { puzzle: { day: start, position: 0 } }).profiles[0].history.at(-1)?.assistance).toBe("demonstrated");
      backup.state.profiles[0].puzzles[start].pendingHelp = "hinted";
      expect(() => importBackup(JSON.stringify(backup), 0)).toThrow(/puzzle.*help/i);
    });

    it("validates the opening boundary and accepts an older set without one", () => {
      const initial = play(explorer(), "place-01", visit, { assistance: "hinted" });
      const opened = ensureDailyPuzzles(initial, initial.activeId!, start);
      const solved = play(opened, "place-01", visit, { puzzle: { day: start, position: 0 } });
      const backup = JSON.parse(exportBackup(solved));
      const set = backup.state.profiles[0].puzzles[start];
      set.openedAfter = backup.state.profiles[0].history.length;
      expect(() => importBackup(JSON.stringify(backup), 0)).toThrow(/puzzle/i);
      set.openedAfter++;
      expect(() => importBackup(JSON.stringify(backup), 0)).toThrow(/puzzle/i);
      delete set.openedAfter;
      expect(importBackup(JSON.stringify(backup), 0).profiles[0].puzzles![start].cursor).toBe(1);
    });

    it("preserves post-upgrade transfers on a genuinely unstarted v6 set", () => {
      const initial = play(explorer(), "place-01", visit, { assistance: "hinted" });
      const opened = ensureDailyPuzzles(initial, initial.activeId!, start);
      const { stars, ...legacy } = beforePrizeReceipts(opened.profiles[0]);
      const { openedAfter, ...oldSet } = legacy.puzzles![start];
      expect(stars.awards).toHaveLength(1);
      expect(openedAfter).toBe(1);
      const upgraded = migrate({ ...opened, version: 6, profiles: [{ ...legacy, puzzles: { [start]: oldSet } }] });
      const helped = retainHelp(upgraded, upgraded.activeId!, "place-01", "hinted");
      const explored = play(helped, "place-01");
      const backup = JSON.parse(exportBackup(explored));
      const original = play(importBackup(JSON.stringify(backup), 0), "place-01", returning,
        { puzzle: { day: start, position: 0 } });
      expect(original.profiles[0].history.at(-1)?.assistance).toBe("hinted");
      expect(totals(original).lifetime).toBe(5);
      delete backup.state.profiles[0].puzzles[start].pendingHelp;
      expect(() => importBackup(JSON.stringify(backup), 0)).toThrow(/puzzle.*help/i);
    });

    it("does not invent a pre-upgrade transfer and preserves already-started v6 sets", () => {
      const initial = play(explorer(), "place-01", visit, { assistance: "hinted" });
      const helped = retainHelp(initial, initial.activeId!, "place-01", "hinted");
      const explored = play(helped, "place-01");
      const opened = ensureDailyPuzzles(explored, explored.activeId!, start);
      const started = play(opened, "place-01", visit, { puzzle: { day: start, position: 0 }, outcome: "wrong-answer" });
      for (const before of [opened, started]) {
        const { stars, ...legacy } = beforePrizeReceipts(before.profiles[0]);
        const { openedAfter, ...oldSet } = legacy.puzzles![start];
        expect(stars.awards.length).toBeGreaterThan(0);
        expect(openedAfter).toBe(2);
        const upgraded = migrate({ ...before, version: 6, profiles: [{ ...legacy, puzzles: { [start]: oldSet } }] });
        const resumed = play(importBackup(exportBackup(upgraded), 0), "place-01", returning,
          { puzzle: { day: start, position: 0 } });
        expect(resumed.profiles[0].history.at(-1)?.assistance).toBe("independent");
        expect(totals(resumed).lifetime).toBe(10);
      }
    });

    it.each(["hinted", "demonstrated"] as const)("validates %s activity help transferred when Explore clears it", mode => {
      const state = secondBoard();
      const helped = retainHelp(state, state.activeId!, "place-01", mode);
      const explored = play(importBackup(exportBackup(helped), 0), "place-01");
      expect(explored.profiles[0].pendingHelp).toEqual({});
      const resumed = play(importBackup(exportBackup(explored), 0), "place-01", returning, { puzzle });
      expect(resumed.profiles[0].history.at(-1)?.assistance).toBe(mode);
      expect(totals(resumed).lifetime).toBe(10);
      const backup = JSON.parse(exportBackup(explored));
      delete backup.state.profiles[0].puzzles[start].pendingHelp;
      expect(() => importBackup(JSON.stringify(backup), 0)).toThrow(/puzzle.*help/i);
      const forged = JSON.parse(exportBackup(resumed));
      const profile = forged.state.profiles[0], last = profile.history.at(-1);
      last.assistance = "independent";
      profile.stars.awards.push({ reason: "independent", subject: "place-01@1", eventId: last.id });
      expect(() => importBackup(JSON.stringify(forged), 0)).toThrow(/puzzle.*help/i);
    });

    it("preserves the strongest transferred help from a classified pre-upgrade miss", () => {
      const missed = play(secondBoard(), "place-01", visit, { outcome: "wrong-answer", assistance: "demonstrated" });
      const { stars, ...legacy } = beforePrizeReceipts(missed.profiles[0]);
      expect(stars.awards).toHaveLength(1);
      const upgraded = migrate({ ...missed, version: 6, profiles: [legacy] });
      const explored = play(upgraded, "place-01");
      const requested = retainHelp(explored, explored.activeId!, "place-01", "hinted");
      const again = play(requested, "place-01");
      const saved = importBackup(exportBackup(again), 0);
      expect(play(saved, "place-01", returning, { puzzle }).profiles[0].history.at(-1)?.assistance).toBe("demonstrated");
      saved.profiles[0].puzzles![start].pendingHelp = "hinted";
      expect(() => exportBackup(saved)).toThrow(/puzzle.*help/i);
    });

    it("does not infer a transfer from a one-off assisted solve or help cleared before the step opens", () => {
      const state = secondBoard();
      const helped = retainHelp(state, state.activeId!, "place-02", "hinted");
      const early = play(helped, "place-02");
      const explored = play(early, "place-01", visit, { assistance: "hinted" });
      const two = play(importBackup(exportBackup(explored), 0), "place-01", returning, { puzzle });
      const three = play(two, "place-02", returning, { puzzle: { day: start, position: 2 } });
      const restored = importBackup(exportBackup(three), 0);
      expect(restored.profiles[0].history.slice(-2).map(e => e.assistance)).toEqual(["independent", "independent"]);
    });

    it.each([6, 7])("rejects lost pinned help after an Explore solve in a v%i backup", version => {
      const miss = play(secondBoard(), "place-01", visit, { puzzle, assistance: "hinted", outcome: "wrong-answer" });
      const explored = play(miss, "place-01");
      const backup = JSON.parse(exportBackup(explored));
      const profile = backup.state.profiles[0];
      if (version === 6) {
        backup.state.version = 6;
        delete profile.stars;
        delete profile.viewedPrizeIds;
      }
      expect(profile.pendingHelp).toEqual({});
      const restored = importBackup(JSON.stringify(backup), 0);
      const resumed = play(restored, "place-01", returning, { puzzle });
      expect(resumed.profiles[0].history.at(-1)?.assistance).toBe("hinted");
      expect(totals(importBackup(exportBackup(resumed), 0)).lifetime).toBe(version === 6 ? 5 : 10);
      delete profile.puzzles[start].pendingHelp;
      expect(() => importBackup(JSON.stringify(backup), 0)).toThrow(/puzzle.*help/i);
    });

    it("checks a trailing pinned demonstration and keeps it through a detour until its own solve", () => {
      const state = secondBoard();
      const demo = retainHelp(state, state.activeId!, "place-01", "demonstrated", puzzle);
      const helped = retainHelp(demo, state.activeId!, "place-01", "hinted", puzzle);
      const explored = play(helped, "place-01");
      const saved = importBackup(exportBackup(explored), 0);
      const resumed = play(saved, "place-01", returning, { puzzle });
      expect(resumed.profiles[0].history.at(-1)?.assistance).toBe("demonstrated");
      const finished = play(resumed, "place-02", returning, { puzzle: { day: start, position: 2 } });
      const later = play(finished, "place-01", returning);
      expect(importBackup(exportBackup(later), 0).profiles[0].history.at(-1)?.assistance).toBe("independent");
      for (const before of [helped, explored]) {
        const backup = JSON.parse(exportBackup(before));
        backup.state.profiles[0].puzzles[start].pendingHelp = "hinted";
        expect(() => importBackup(JSON.stringify(backup), 0)).toThrow(/puzzle.*help/i);
        delete backup.state.profiles[0].puzzles[start].pendingHelp;
        expect(() => importBackup(JSON.stringify(backup), 0)).toThrow(/puzzle.*help/i);
      }
    });

    it("ties hint-only requests to the selected day and open step at that history prefix", () => {
      const state = secondBoard();
      const helped = retainHelp(state, state.activeId!, "place-01", "hinted", puzzle);
      for (const change of [{ after: 0 }, { puzzle: { ...puzzle, day: returning.today } }, { puzzle: { ...puzzle, position: 2 } }]) {
        const backup = JSON.parse(exportBackup(helped));
        Object.assign(backup.state.profiles[0].stars.helpRequests[0], change);
        expect(() => importBackup(JSON.stringify(backup), 0)).toThrow(/puzzle.*help/i);
      }
    });

    it("rejects a downgraded puzzle completion even with matching independent stars", () => {
      const miss = play(secondBoard(), "place-01", visit, { puzzle, assistance: "demonstrated", outcome: "wrong-answer" });
      const resumed = play(play(miss, "place-01"), "place-01", returning, { puzzle });
      const backup = JSON.parse(exportBackup(resumed));
      const profile = backup.state.profiles[0], solve = profile.history.at(-1);
      solve.assistance = "hinted";
      expect(() => importBackup(JSON.stringify(backup), 0)).toThrow(/puzzle.*help/i);
      solve.assistance = "independent";
      profile.stars.awards.push({ reason: "independent", subject: "place-01@1", eventId: solve.id });
      expect(() => importBackup(JSON.stringify(backup), 0)).toThrow(/puzzle.*help/i);
      backup.state.version = 6;
      delete profile.stars;
      delete profile.viewedPrizeIds;
      expect(() => importBackup(JSON.stringify(backup), 0)).toThrow(/puzzle.*help/i);
    });

    it("keeps older activity-only help when no pinned field was saved", () => {
      const miss = play(secondBoard(), "place-01", visit, { puzzle, assistance: "hinted", outcome: "wrong-answer" });
      const backup = JSON.parse(exportBackup(miss));
      backup.state.version = 6;
      delete backup.state.profiles[0].stars;
      delete backup.state.profiles[0].viewedPrizeIds;
      delete backup.state.profiles[0].puzzles[start].pendingHelp;
      const restored = importBackup(JSON.stringify(backup), 0);
      const explored = play(restored, "place-01");
      const resumed = play(importBackup(exportBackup(explored), 0), "place-01", returning, { puzzle });
      expect(resumed.profiles[0].history.at(-1)?.assistance).toBe("hinted");
      expect(totals(resumed).lifetime).toBe(5);
    });
  });

  it("resumes a v6 Practice checkpoint without paying for the earlier solve", async () => {
    const { stars, ...old } = beforePrizeReceipts(play(explorer(), "knight-01").profiles[0]);
    expect(stars.awards).toHaveLength(2);
    const set = { id: crypto.randomUUID(), activityIds: ["knight-01", "knight-02"], completedEventIds: ["turn-0"] };
    old.history[0].practiceSetId = set.id;
    const raw = { version: 6, revision: 4, activeId: old.id, profiles: [{ ...old, practice: set }] };
    await seedProgress(raw);
    const migrated = await loadLearning();
    expect(migrated.profiles[0]).toEqual({ ...raw.profiles[0], stars: { start: 1, awards: [] },
      viewedPrizeIds: [JSON.stringify([old.id, start, "turn-0"])] });
    const turn = { id: set.id, cursor: 1 };
    const helped = await saveLearning(retainHelp(migrated, old.id, "knight-02", "hinted", turn));
    const input = { ...solve("resume", "knight-02"), practice: turn };
    const saved = await saveEvent(helped, old.id, input);
    expect(saved.newAwards.map(a => a.reason)).toEqual(["completion"]);
    expect(saved.state.profiles[0]).toMatchObject({
      practice: { completedEventIds: ["turn-0", "resume"] }, stars: { helpRequests: [{ after: 1 }] },
    });
    expect(await saveEvent(saved.state, old.id, input)).toEqual({ state: saved.state, newAwards: [] });
    expect(importBackup(exportBackup(await loadLearning()), saved.state.revision)).toEqual(saved.state);
    expect(resetProfile(saved.state, old.id).profiles[0]).toMatchObject({ practice: undefined, stars: { start: 0, awards: [] } });
  });

  it("rejects Practice attempts relabeled as a Daily adventure or daily puzzle set", () => {
    const initial = explorer(), id = initial.activeId!;
    const started = beginPractice(initial, id, ["knight-01"]);
    const practice = { id: started.profiles[0].practice!.id, cursor: 0 };
    const starEvidence = { dailySet: { day: start, position: 1 as const } };
    const saved = play(started, "knight-01", visit, { practice });
    expect(totals(saved).lifetime).toBe(10);
    expect(() => play(started, "knight-01", visit, { practice, starEvidence })).toThrow(/daily|practice/i);
    for (const extra of [{ dailyAdventure: true }, { starEvidence }]) {
      const backup = JSON.parse(exportBackup(saved));
      Object.assign(backup.state.profiles[0].history[0], extra);
      expect(() => importBackup(JSON.stringify(backup), 0)).toThrow(/daily|practice/i);
    }
  });

  it("preserves a linked recall bonus and its captured date across a timezone change and restore", async () => {
    let state = play(explorer(), "move-bishop-02", visit, { outcome: "bad-trace" });
    Object.assign(state.profiles[0].history[0], { timestamp: "2028-02-28T10:30:00.000Z", timezoneOffset: 0 });
    state = play(state, "move-bishop-04", returning, { starEvidence: { recallOf: "turn-0" } });
    Object.assign(state.profiles[0].history[1], { timestamp: "2028-02-28T11:30:00.000Z", timezoneOffset: -840 });
    await saveLearning(importBackup(exportBackup(state), 0));
    const restored = await loadLearning();
    expect(totals(restored)).toMatchObject({ daily: 0, lifetime: 20 });
    expect(totals(restored, returning.today).daily).toBe(20);
    expect(totals(restored).awards.at(-1)).toMatchObject({ reason: "recall", localDate: returning.today });
    restored.profiles[0].history[0].assistance = "hinted";
    restored.profiles[0].pendingHelp["move-bishop-02"] = "hinted";
    await expect(saveLearning(restored)).rejects.toThrow(/recall/i);
    expect(totals(await loadLearning()).lifetime).toBe(20);
  });

  it.each(["hinted", "demonstrated"] as const)("remembers a %s request before midnight after finishing and reversing the clock", async mode => {
    const saved = await saveLearning(requestHelp(explorer(), mode));
    expect(saved.profiles[0]).toMatchObject({ history: [], badges: [], milestones: [], stars: { awards: [] } });
    const finished = await saveLearning(play(await loadLearning(), returnBoard, returning));
    expect(finished.profiles[0].pendingHelp).toEqual({});
    expect(totals(finished).lifetime).toBe(5);
    const spaced = spacedMiss(importBackup(exportBackup(finished), finished.revision));
    const later = { sessionId: "later", today: "2028-03-01" };
    expect(totals(play(spaced, returnBoard, later, recovery)).awards.at(-1)?.reason).toBe("recall");
    const ordinary = play(spaced, returnBoard);
    expect(totals(ordinary).lifetime).toBe(30);
    expect(() => play(spaced, returnBoard, visit, recovery)).toThrow(/recall/i);
  });

  it("rejects a forged recall after a dated hint even with a matching award in the backup", () => {
    const state = play(spacedMiss(play(requestHelp(explorer()), returnBoard, returning)), returnBoard);
    const profile = state.profiles[0];
    const last = profile.history.at(-1)!;
    last.starEvidence = recovery.starEvidence;
    profile.stars.awards.push({ reason: "recall", subject: "movement.bishop", eventId: last.id });
    expect(() => importBackup(JSON.stringify({ format: "squarelark-backup", version: 1, state }), 0)).toThrow(/recall/i);
  });

  it("rejects a trailing demonstration downgraded before any attempt is made", () => {
    const requested = requestHelp(explorer(), "demonstrated");
    requested.profiles[0].pendingHelp[returnBoard] = "hinted";
    expect(() => exportBackup(requested)).toThrow(/pending help/i);
  });

  it("orders requests by full history length, including pre-upgrade rows and trailing requests", () => {
    const original = play(explorer(), "knight-03");
    const { stars, ...old } = beforePrizeReceipts(original.profiles[0]);
    expect(stars.awards).not.toHaveLength(0);
    const upgraded = migrate({ ...original, version: 6, profiles: [old] });
    const first = requestHelp(upgraded, "demonstrated");
    const state = requestHelp(play(first, "rook-01"));
    const { helpRequests } = state.profiles[0].stars;
    expect(helpRequests?.map(h => h.after)).toEqual([1, 2]);
    const restored = importBackup(exportBackup(state), 0);
    const completed = play(restored, returnBoard, returning);
    expect(completed.profiles[0].history.at(-1)?.assistance).toBe("demonstrated");
    expect(() => play(spacedMiss(completed), returnBoard, visit, recovery)).toThrow(/recall/i);
    completed.profiles[0].history.at(-1)!.assistance = "hinted";
    expect(() => exportBackup(completed)).toThrow(/recorded help/i);
    for (const [a, b] of [[0, 2], [1, 3], [2, 1]]) {
      helpRequests![0].after = a;
      helpRequests![1].after = b;
      expect(() => importBackup(JSON.stringify({ format: "squarelark-backup", version: 1, state }), 0)).toThrow(/help request/i);
    }
  });

  it("keeps undated pending help without guessing a request day on older saves", () => {
    const { stars, ...old } = beforePrizeReceipts(explorer().profiles[0]);
    old.pendingHelp[returnBoard] = "hinted";
    const saved = { activeId: old.id, revision: 1 };
    for (const state of [
      migrate({ ...saved, version: 6, profiles: [old] }),
      migrate({ ...saved, version: 7, profiles: [{ ...old, stars }] }),
    ]) {
      const finished = play(state, returnBoard, returning);
      expect(finished.profiles[0].history[0].assistance).toBe("hinted");
      const eligible = play(spacedMiss(finished), returnBoard, visit, recovery);
      expect(totals(importBackup(exportBackup(eligible), 1)).awards.at(-1)?.reason).toBe("recall");
    }
  });

  it("does not revoke an earlier same-day recall when later help is saved or completed", async () => {
    const earned = play(spacedMiss(explorer()), returnBoard, visit, recovery);
    expect(totals(earned).awards.at(-1)?.reason).toBe("recall");
    const hinted = await saveLearning(requestHelp(earned));
    const completed = play(importBackup(exportBackup(hinted), hinted.revision), returnBoard, returning);
    await saveLearning(completed);
    expect(totals(await loadLearning())).toEqual(totals(earned));
  });

  it("does not leak failed, other-explorer or reset help into recall eligibility", async () => {
    const state = await saveLearning(explorer());
    const put = vi.spyOn(IDBObjectStore.prototype, "put").mockImplementationOnce(() => {
      throw new DOMException("Storage full", "QuotaExceededError");
    });
    try { await expect(saveLearning(requestHelp(state))).rejects.toMatchObject({ name: "QuotaExceededError" }); }
    finally { put.mockRestore(); }
    const unchanged = await loadLearning();
    expect(unchanged).toEqual(state);
    const helped = await saveLearning(requestHelp(unchanged));
    for (const fresh of [unchanged, createProfile(helped, "Other", "fox"), resetProfile(helped, helped.activeId!)]) {
      const earned = play(spacedMiss(fresh), returnBoard, visit, recovery);
      const active = earned.profiles.find(p => p.id === earned.activeId)!;
      expect(starsFor(active, start).awards.at(-1)?.reason).toBe("recall");
    }
  });

  it.each(["none", "event", "explorer"])("keeps the first puzzle's day and offset across timezone changes (interleaved: %s)", async interleaved => {
    const state = await saveLearning(explorer()), id = state.activeId!;
    const now = new Date(`${start}T23:30:00`), offset = now.getTimezoneOffset();
    const input: RecordInput = { ...solve("first"), now, starEvidence: { dailySet: { day: start, position: 1 } } };
    const put = vi.spyOn(IDBObjectStore.prototype, "put").mockImplementationOnce(() => {
      throw new DOMException("Storage full", "QuotaExceededError");
    });
    try {
      await expect(saveEvent(state, id, input)).rejects.toMatchObject({ name: "QuotaExceededError" });
    } finally { put.mockRestore(); }
    vi.spyOn(now, "getDate").mockReturnValue(29);
    vi.spyOn(now, "getTimezoneOffset").mockReturnValue(offset - 120);
    if (interleaved !== "none") {
      const next = interleaved === "explorer" ? createProfile(state, "Other", "fox") : state;
      const attemptId = interleaved === "explorer" ? input.id : "other";
      const other = recordEvent(next, next.activeId!, { ...solve(attemptId, "knight-02"), now });
      expect(other.profiles.at(-1)!.history[0]).toMatchObject({ localDate: returning.today, timezoneOffset: offset - 120 });
    }
    const saved = await saveEvent(state, id, { ...input });
    expect(saved.newAwards.map(a => a.localDate)).toEqual([start, start]);
    expect((await saveEvent(saved.state, id, input)).newAwards).toEqual([]);
    expect((await loadLearning()).profiles[0].history).toMatchObject([
      { id: "first", timestamp: now.toISOString(), timezoneOffset: offset, localDate: start },
    ]);
  });

  it("rejects daily set credit from a replaced Daily adventure", () => {
    let state = explorer();
    const id = state.activeId!;
    state = ensureAdventure(state, id, start);
    const daily = state.profiles[0].adventure!;
    for (const mission of daily.missionIds) {
      state = play(state, mission, visit, { sessionId: daily.id, adventureId: daily.id });
    }
    state = ensureAdventure(state, id, returning.today);
    expect(state.profiles[0].adventure?.id).not.toBe(daily.id);
    const saved = importBackup(exportBackup(state), 0);
    const { history, stars } = saved.profiles[0];
    for (const position of [1, 2, 3] as const) history[position - 1].starEvidence = { dailySet: { day: start, position } };
    const next = stars.awards.findIndex(a => a.eventId === history[3].id);
    stars.awards.splice(next, 0, { reason: "daily-set", subject: start, eventId: history[2].id });
    const restore = () => importBackup(JSON.stringify({ format: "squarelark-backup", version: 1, state: saved }), 0);
    expect(restore).toThrow(/daily/i);
    for (const event of history.slice(0, 3)) delete event.dailyAdventure;
    expect(restore).toThrow(/daily/i);
  });

  it("returns only committed deltas, survives abort/retry and rejects stale tabs", async () => {
    const state = await saveLearning(explorer()), id = state.activeId!;
    const input = solve("first");
    const put = vi.spyOn(IDBObjectStore.prototype, "put").mockImplementationOnce(() => {
      throw new DOMException("Storage full", "QuotaExceededError");
    });
    try {
      await expect(saveEvent(state, id, input)).rejects.toMatchObject({ name: "QuotaExceededError" });
    } finally { put.mockRestore(); }
    expect(await loadLearning()).toEqual(state);
    const committed = await saveEvent(state, id, input);
    expect(committed.newAwards.map(a => a.points)).toEqual([5, 5]);
    await expect(saveEvent(state, id, solve("stale", "rook-01"))).rejects.toThrow("Another tab");
    const retry = await saveEvent(await loadLearning(), id, input);
    expect(retry.newAwards).toEqual([]);
    const later = await saveEvent(retry.state, id, solve("stale", "rook-01"));
    expect(later.newAwards.map(a => [a.eventId, a.points])).toEqual([["stale", 5], ["stale", 5], ["stale", 25]]);
    expect(totals(await loadLearning()).lifetime).toBe(45);
  });

  it("rejects a solve reusing a saved miss ID without changing legacy recordEvent replay", async () => {
    const state = await saveLearning(explorer()), id = state.activeId!, completion = solve("attempt");
    const miss = { ...completion, outcome: "illegal-move" as const };
    const { state: saved } = await saveEvent(state, id, miss);
    expect(recordEvent(saved, id, completion)).toEqual(saved);
    await expect(saveEvent(state, id, completion)).rejects.toThrow(/another tab/i);
    await expect(saveEvent(saved, id, completion)).rejects.toThrow(/already in use/i);
    expect(await saveEvent(saved, id, miss)).toEqual({ state: saved, newAwards: [] });
    expect(await loadLearning()).toEqual(saved);
    const retry = await saveEvent(saved, id, { ...completion, id: "solve" });
    expect(retry.newAwards.map(a => a.reason)).toEqual(["completion", "independent"]);
    expect((await loadLearning()).profiles[0].history.map(e => e.diagnostic)).toEqual(["illegal-move", "solved"]);
  });

  it("matches ordinary receipts by board, visit and bonus evidence, not just ID", async () => {
    const state = await saveLearning(explorer()), id = state.activeId!;
    const dailySet = { day: start, position: 1 as const };
    const input = { ...solve("first"), starEvidence: { dailySet } };
    const { state: saved } = await saveEvent(state, id, input);
    for (const change of [
      { activityId: "knight-02" }, { sessionId: "other" }, { starEvidence: undefined },
      { starEvidence: { dailySet: { ...dailySet, day: returning.today } } },
      { starEvidence: { dailySet: { ...dailySet, position: 2 as const } } },
      { starEvidence: { dailySet, recallOf: "another-miss" } },
    ]) {
      await expect(saveEvent(saved, id, { ...input, ...change })).rejects.toThrow(/already in use/i);
    }
    const retry = { ...input, starEvidence: { dailySet: { position: 1 as const, day: start } } };
    expect(await saveEvent(saved, id, retry)).toEqual({ state: saved, newAwards: [] });
    expect(await loadLearning()).toEqual(saved);
  });

  it("distinguishes durable Journey receipts from ordinary Explore attempts", async () => {
    const state = await saveLearning(explorer()), id = state.activeId!;
    const ordinary = solve("explore", "piece-04");
    const { state: saved } = await saveEvent(state, id, ordinary);
    const journey = { ...ordinary, journeyPosition: 0 };
    expect(recordEvent(saved, id, journey)).toEqual(saved);
    await expect(saveEvent(state, id, journey)).rejects.toThrow(/another tab/i);
    await expect(saveEvent(saved, id, journey)).rejects.toThrow(/already in use/i);
    expect(await saveEvent(saved, id, ordinary)).toEqual({ state: saved, newAwards: [] });
    expect(await loadLearning()).toEqual(saved);
    const next = { ...journey, id: "journey" };
    const { state: advanced } = await saveEvent(saved, id, next);
    expect(advanced.profiles[0].journey.cursor).toBe(1);
    expect(await saveEvent(advanced, id, next)).toEqual({ state: advanced, newAwards: [] });
    await expect(saveEvent(advanced, id, { ...next, journeyPosition: undefined })).rejects.toThrow(/already in use/i);
    await expect(saveEvent(advanced, id, { ...next, journeyPosition: 1 })).rejects.toThrow(/already in use/i);
    expect(await loadLearning()).toEqual(advanced);
  });

  it("does not accept an unrelated recall link as the saved return", async () => {
    const state = await saveLearning(spacedMiss(explorer())), id = state.activeId!;
    const input = { ...solve("return", returnBoard), ...recovery };
    const { state: saved } = await saveEvent(state, id, input);
    await expect(saveEvent(saved, id, { ...input, starEvidence: { recallOf: "other" } })).rejects.toThrow(/already in use/i);
    expect(await saveEvent(saved, id, input)).toEqual({ state: saved, newAwards: [] });
    expect(await loadLearning()).toEqual(saved);
  });

  it("derives and persists one recall bonus from the exact eligible miss, including after a failed write", async () => {
    const state = await saveLearning(spacedMiss(explorer())), id = state.activeId!;
    const input = solve("automatic-return", returnBoard, `${start}T23:59:00`);
    const capture = { earnRecall: true };
    const put = vi.spyOn(IDBObjectStore.prototype, "put").mockImplementationOnce(() => {
      throw new DOMException("Storage full", "QuotaExceededError");
    });
    try { await expect(saveEvent(state, id, input, capture)).rejects.toMatchObject({ name: "QuotaExceededError" }); }
    finally { put.mockRestore(); }
    expect(await loadLearning()).toEqual(state);
    const offset = input.now!.getTimezoneOffset();
    vi.spyOn(input.now!, "getDate").mockReturnValue(29);
    vi.spyOn(input.now!, "getTimezoneOffset").mockReturnValue(offset - 120);
    const receipt = await saveEvent(state, id, { ...input }, capture);
    expect(receipt.newAwards.filter(a => a.reason === "recall")).toEqual([
      { reason: "recall", subject: "movement.bishop", eventId: input.id, points: 10, localDate: start },
    ]);
    const reloaded = await loadLearning();
    expect(reloaded.profiles[0].history.at(-1)).toMatchObject({
      starEvidence: { recallOf: "miss" }, localDate: start, timezoneOffset: offset,
    });
    expect(await saveEvent(reloaded, id, { ...input, now: new Date(input.now!.toISOString()) }, capture))
      .toEqual({ state: reloaded, newAwards: [] });
    expect(importBackup(exportBackup(reloaded), reloaded.revision)).toEqual(reloaded);
  });

  it("does not convert a quick correction or a helped return into a recall claim", async () => {
    const missed = play(explorer(), "move-bishop-02", visit, { id: "miss", outcome: "bad-trace" });
    const state = await saveLearning(missed), id = state.activeId!;
    const capture = { earnRecall: true };
    const quick = await saveEvent(state, id, solve("quick", returnBoard), capture);
    expect(quick.state.profiles[0].history.at(-1)?.starEvidence).toBeUndefined();
    const missedAgain = play(quick.state, "move-bishop-02", visit, { id: "miss-again", outcome: "bad-trace" });
    const withHelp = await saveLearning(requestHelp(play(play(missedAgain, "knight-01"), "knight-02")));
    const helped = await saveEvent(withHelp, id, solve("helped", returnBoard), capture);
    expect(helped.state.profiles[0].history.at(-1)).toMatchObject({ assistance: "hinted" });
    expect(helped.state.profiles[0].history.at(-1)?.starEvidence).toBeUndefined();
    expect(helped.newAwards.some(a => a.reason === "recall")).toBe(false);
  });

  it("does not swap a captured recall link for a newer miss after a stale-tab retry", async () => {
    const state = await saveLearning(spacedMiss(explorer())), id = state.activeId!;
    const input = { ...solve("original-return", returnBoard, `${returning.today}T12:00:00`), sessionId: returning.sessionId };
    const newer = await saveLearning(play(state, "move-bishop-02", visit, { id: "new-miss", outcome: "bad-trace" }));
    await expect(saveEvent(state, id, input, { earnRecall: true })).rejects.toThrow(/another tab/i);
    await expect(saveEvent(newer, id, { ...input, starEvidence: { recallOf: "miss" } }, { earnRecall: true }))
      .rejects.toThrow(/invalid recall evidence/i);
    const retried = await saveEvent(newer, id, { ...input }, { earnRecall: true });
    expect(retried.state.profiles[0].history.at(-1)).toMatchObject({
      id: input.id, timestamp: input.now!.toISOString(), localDate: returning.today,
    });
    expect(retried.state.profiles[0].history.at(-1)?.starEvidence).toBeUndefined();
    expect(retried.newAwards.map(a => a.reason)).toEqual(["completion", "independent"]);
    expect(await saveEvent(retried.state, id, input, { earnRecall: true })).toEqual({ state: retried.state, newAwards: [] });
  });

  it("does not invalidate another tab when redelivering a committed event", async () => {
    const state = await saveLearning(explorer()), id = state.activeId!, input = solve("first");
    const { state: tabA } = await saveEvent(state, id, input);
    const tabB = await loadLearning();
    const duplicate = await saveEvent(tabA, id, input);
    const next = await saveEvent(tabB, id, solve("second", "knight-02"));
    expect(duplicate).toEqual({ state: tabB, newAwards: [] });
    expect(next.state.revision).toBe(tabB.revision + 1);
    expect(totals(await loadLearning()).lifetime).toBe(20);
    await expect(saveEvent(tabA, id, input)).rejects.toThrow("Another tab");
    expect(await loadLearning()).toEqual(next.state);
  });

  it("acknowledges a durable duplicate without a quota-sensitive write or returning unsaved state", async () => {
    const state = await saveLearning(explorer()), id = state.activeId!, input = solve("first");
    const { state: saved } = await saveEvent(state, id, input);
    const draft = recordEvent(saved, id, solve("pending", "knight-02"));
    const put = vi.spyOn(IDBObjectStore.prototype, "put").mockImplementation(() => {
      throw new DOMException("Storage full", "QuotaExceededError");
    });
    try {
      expect(await saveEvent(draft, id, input)).toEqual({ state: saved, newAwards: [] });
      expect(put).not.toHaveBeenCalled();
    } finally { put.mockRestore(); }
    expect(await loadLearning()).toEqual(saved);
  });

  it("rejects a caller-only duplicate even when another explorer saved the same ID", async () => {
    const state = await saveLearning(createProfile(explorer(), "Other", "fox"));
    const [a, b] = state.profiles, input = solve("shared");
    const { state: saved } = await saveEvent(state, a.id, input);
    const proposed = recordEvent(saved, b.id, input);
    await expect(saveEvent(proposed, b.id, input)).rejects.toThrow(/reload|not saved/i);
    expect(await loadLearning()).toEqual(saved);
    expect((await saveEvent(saved, b.id, input)).newAwards.map(a => a.points)).toEqual([5, 5]);
  });

  it("does not pay a durable event again when the caller's same-revision history omits it", async () => {
    const state = await saveLearning(explorer()), id = state.activeId!, input = solve("first");
    const { state: saved } = await saveEvent(state, id, input);
    const incomplete = { ...state, revision: saved.revision };
    expect(await saveEvent(incomplete, id, input)).toEqual({ state: saved, newAwards: [] });
    expect(await loadLearning()).toEqual(saved);
  });

  it("groups by captured local day through clock reversals, breaks, backup, restore and reset", async () => {
    let state = createProfile(explorer(), "Other", "fox");
    const [a, b] = state.profiles;
    const first = solve("same", "knight-01", `${start}T23:59:59`);
    state = recordEvent(state, a.id, first);
    state = recordEvent(state, b.id, first);
    state = recordEvent(state, a.id, solve("midnight", "rook-01", `${returning.today}T00:00:00`));
    state = recordEvent(state, a.id, solve("back", "knight-01", `${start}T01:00:00`));
    state = await saveLearning(recordEvent(state, a.id, solve("later", "bishop-01", "2029-01-01T12:00:00")));
    expect(totals(state)).toMatchObject({ daily: 10, lifetime: 55 });
    expect(totals(state, returning.today).daily).toBe(35);
    expect(totals(state, "2028-12-31")).toMatchObject({ daily: 0, lifetime: 55 });
    const backup = exportBackup(state);
    const reset = await saveLearning(resetProfile(state, a.id));
    expect(reset.profiles.map(p => starsFor(p, start).lifetime)).toEqual([0, 10]);
    await saveLearning(importBackup(backup, reset.revision));
    expect((await loadLearning()).profiles).toEqual(state.profiles);
  });

  it("rejects forged, duplicated, missing and misattributed awards before replacement", async () => {
    const state = await saveLearning(play(explorer(), "fork-01"));
    const reject = (change: (profile: LearningState["profiles"][number]) => void) => {
      const backup = JSON.parse(exportBackup(state));
      change(backup.state.profiles[0]);
      expect(() => importBackup(JSON.stringify(backup), state.revision)).toThrow();
    };
    reject(p => p.stars.awards.push(p.stars.awards[0]));
    reject(p => p.stars.awards.pop());
    reject(p => { p.stars.awards[0].eventId = "elsewhere"; });
    reject(p => { p.stars.awards[1].reason = "badge"; });
    reject(p => { p.stars.awards[2].subject = "playground"; });
    reject(p => { p.history[0].assistance = "hinted"; });
    reject(p => { p.history[0].starEvidence = { recallOf: "turn-0" }; });
    reject(p => { Object.assign(p.stars.awards[0], { points: 500 }); });
    expect(await loadLearning()).toEqual(state);
  });

  it("rejects moving a badge bonus to a solve before all its evidence existed", () => {
    const state = play(play(play(explorer(), "fork-01"), "fork-02"), "fork-03", returning);
    const { badges, stars, history } = state.profiles[0];
    const bonus = stars.awards.pop()!;
    badges[0].evidence.reverse();
    badges[0].awardedAt = history[0].timestamp;
    stars.awards.splice(3, 0, { ...bonus, eventId: history[0].id });
    expect(() => importBackup(JSON.stringify({ format: "squarelark-backup", version: 1, state }), 0)).toThrow(/badge/i);
  });

  it("requires the badge and credit at the first eligible post-upgrade solve, not a later replay", () => {
    const earned = play(play(play(explorer(), "fork-01"), "fork-02"), "fork-03", returning);
    const state = play(earned, "fork-03", { today: "2028-03-02", sessionId: "later" });
    const restore = () => importBackup(JSON.stringify({ format: "squarelark-backup", version: 1, state }), 0);
    expect(totals(restore()).lifetime).toBe(85);
    const { badges, stars, history } = state.profiles[0];
    const badge = badges.pop()!, bonus = stars.awards.pop()!;
    expect(() => restore()).toThrow(/badge/i);
    const later = history.at(-1)!;
    badges.push({ ...badge, evidence: [...badge.evidence, later.id], awardedAt: later.timestamp });
    stars.awards.push({ ...bonus, eventId: later.id });
    expect(() => restore()).toThrow(/badge/i);
  });

  it("cannot import independent credit by dropping stronger help before the same board is finished", () => {
    let state = play(explorer(), "knight-01", visit, { outcome: "illegal-move", assistance: "hinted" });
    const missing = structuredClone(state);
    delete missing.profiles[0].pendingHelp["knight-01"];
    expect(() => exportBackup(missing)).toThrow(/pending help/i);
    state = play(state, "knight-02");
    state = play(state, "knight-01", returning);
    const valid = importBackup(exportBackup(state), 0);
    expect(totals(valid).lifetime).toBe(15);
    expect(totals(importBackup(exportBackup(play(valid, "knight-01", returning)), 0)).lifetime).toBe(20);
    const { history, completed, stars } = state.profiles[0];
    history[2].assistance = "independent";
    completed["knight-01"] = "independent";
    stars.awards.push({ ...stars.awards.at(-1)!, reason: "independent" });
    expect(() => importBackup(JSON.stringify({ format: "squarelark-backup", version: 1, state }), 0)).toThrow(/help|assistance/i);
  });

  it("acknowledges a committed Practice turn after replacement without accepting stale or relabeled turns", async () => {
    const initial = explorer(), id = initial.activeId!;
    const first = await saveLearning(beginPractice(initial, id, ["knight-01"]));
    const input = { ...solve("practice-retry"), practice: { id: first.profiles[0].practice!.id, cursor: 0 } };
    const completed = await saveEvent(first, id, input);
    const next = await saveLearning(beginPractice(completed.state, id, ["knight-01"]));
    const replacement = { id: next.profiles[0].practice!.id, cursor: 0 };
    await expect(saveEvent(completed.state, id, input)).rejects.toThrow(/another tab/i);
    expect(await saveEvent(next, id, input)).toEqual({ state: next, newAwards: [] });
    expect(recordEvent(next, id, input)).toEqual(next);
    await expect(saveEvent(next, id, { ...input, id: "stale" })).rejects.toThrow(/practice set has changed/i);
    for (const change of [
      { practice: replacement }, { practice: undefined }, { activityId: "knight-02" },
      { sessionId: "another-visit" }, { outcome: "illegal-move" as const },
    ]) {
      await expect(saveEvent(next, id, { ...input, ...change })).rejects.toThrow(/already in use/i);
    }
    expect(await loadLearning()).toEqual(next);
  });

  it("carries outstanding classified v6 help across the award boundary until the v7 solve", async () => {
    const { stars, ...profile } = beforePrizeReceipts(explorer().profiles[0]);
    expect(stars.awards).toEqual([]);
    const raw = { version: 6, activeId: profile.id, revision: 7, profiles: [{
      ...profile, introduced: ["knight"], pendingHelp: { "knight-01": "hinted" },
      history: [{ id: "v6-miss", activityId: "knight-01", title: "Jump", skills: ["knight"], contentVersion: 1,
        mode: "digital", sessionId: "older", assistance: "hinted", outcome: "practice", diagnostic: "illegal-move",
        timestamp: "2028-02-28T12:00:00.000Z", timezoneOffset: 0, localDate: start }],
    }] };
    const ambiguous = { ...raw, profiles: [{ ...raw.profiles[0], pendingHelp: {},
      history: [{ ...raw.profiles[0].history[0], diagnostic: undefined }] }] };
    expect(totals(play(migrate(ambiguous), "knight-01")).lifetime).toBe(10);
    await seedProgress(raw);
    const state = await loadLearning();
    expect(totals(state).lifetime).toBe(0);
    const saved = await saveEvent(state, profile.id, solve("helped"));
    expect(saved.newAwards.map(a => a.reason)).toEqual(["completion"]);
    const valid = importBackup(exportBackup(saved.state), saved.state.revision);
    expect(valid.profiles[0].pendingHelp).toEqual({});
    const replay = await saveEvent(valid, profile.id, solve("replay"));
    expect(replay.newAwards.map(a => a.reason)).toEqual(["independent"]);
    expect(totals(await loadLearning()).lifetime).toBe(10);
    const { history, completed, stars: ledger } = valid.profiles[0];
    history[1].assistance = "independent";
    completed["knight-01"] = "independent";
    ledger.awards.push({ ...ledger.awards[0], reason: "independent" });
    expect(() => importBackup(JSON.stringify({ format: "squarelark-backup", version: 1, state: valid }), 0)).toThrow(/help/i);
  });
});

it("AC-03: participation rank neither awards mastery nor changes readiness", () => {
  let state = explorer();
  for (const id of ["fork-01", "pawn-01"]) state = play(state, id, visit, { assistance: "hinted" });
  const profile = state.profiles[0];
  expect(totals(state).rank).toBe("Pawn Pioneer");
  expect(profile.badges).toEqual([]);
  const { stars, ...old } = beforePrizeReceipts(profile);
  const legacy = migrate({ ...state, version: 6, profiles: [old] }).profiles[0];
  expect(legacy.stars.awards.length).toBeLessThan(stars.awards.length);
  expect(recommend(profile)).toEqual(recommend(legacy));
  expect(recallFor(profile, returning)).toEqual(recallFor(legacy, returning));
  expect(profile.journey.cursor).toBe(0);
});
