import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { Puzzles } from "../../src/components/ExplorerPages";
import { currentPracticeTurn } from "../../src/practice";
import { curriculum } from "../../src/curriculumMap";
import { dailyPuzzleCatalog, dailyPuzzleSetFor, type DailyPuzzleSet } from "../../src/dailyPuzzles";
import { correctMovementTrace, exactTargets, missionById, validateCatalog } from "../../src/engine";
import { adventurePlanFor, beginPractice, createProfile, ensureDailyPuzzles, exportBackup, importBackup, localDate, recordEvent, resetProfile, retainHelp, validateState } from "../../src/learning";
import { explorer, play, returning, start, visit } from "../fixtures/recall";
import { recallFor } from "../../src/recall";
import { planPractice } from "../../src/practice";

const learner = () => explorer().profiles[0];
const activityIds = (set: DailyPuzzleSet) => set.steps.map(step => step.activityId);
const clockIn = (instant: Date, timeZone: string) => {
  const parts = new Intl.DateTimeFormat("en", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" })
    .formatToParts(instant);
  return ["year", "month", "day"].map(type => parts.find(part => part.type === type)!.value).join("-");
};

describe("SQ-35 AC-02: adaptive returns", () => {
  it("offers a guided rook warm-up after Show me, but a Detective revisit after a hint", () => {
    const familiar = play(explorer(), "place-01");
    const demonstrated = play(familiar, "move-rook-02", visit, { assistance: "demonstrated" });
    const hinted = play(familiar, "move-rook-02", visit, { assistance: "hinted" });
    const profile = demonstrated.profiles[0];
    expect(recallFor(profile, returning).queue).toContainEqual(expect.objectContaining({
      activityId: "move-rook-01", selection: "guided", reason: { kind: "assisted", eventId: "turn-1" },
    }));
    expect(dailyPuzzleSetFor(profile, {}, returning.today).steps).toMatchObject([
      { activityId: "move-rook-01", purpose: "reinforcement" },
      { activityId: "square-01", purpose: "starter" },
      { activityId: "place-01", purpose: "starter" },
    ]);
    expect(dailyPuzzleSetFor(hinted.profiles[0], {}, returning.today).steps[1])
      .toMatchObject({ activityId: "move-rook-02", purpose: "detective" });
    expect(planPractice(profile, returning, "quick").activityIds[0]).toBe("move-rook-01");
    const plan = adventurePlanFor(profile, returning.today);
    expect(plan.missionIds.slice(0, 2)).toEqual(["place-01", "move-rook-01"]);
    expect(plan.roles).toEqual(["warm-up", "guided", "learn", "puzzle"]);
    expect(profile.adventure).toBeNull();
  });

  it("changes a missed defender only after independent movement of the replacement piece", () => {
    const missed = (state: ReturnType<typeof explorer>) =>
      play(state, "interaction-defend-01", visit, { outcome: "unsolved" }).profiles[0];
    for (const [state, defender] of [
      [explorer(), "interaction-defend-01"],
      [play(explorer(), "move-bishop-02", visit, { assistance: "hinted" }), "interaction-defend-01"],
      [play(explorer(), "move-bishop-02"), "interaction-defend-02"],
      [play(explorer(), "move-bishop-02", { ...returning, today: "2028-03-01" }), "interaction-defend-01"],
    ] as const) {
      const profile = missed(state);
      expect(recallFor(profile, returning).queue.find(item => item.conceptId === "interaction.defend")?.activityId).toBe(defender);
      expect(dailyPuzzleSetFor(profile, {}, returning.today).steps[1])
        .toMatchObject({ activityId: defender, purpose: "detective" });
    }
  });

  it("pins the guided set, records its solve as assisted, and offers an unseen non-transfer board later", () => {
    const future = { today: "2028-03-01", sessionId: "later" };
    let state = play(explorer(), "move-rook-02", visit, { assistance: "demonstrated" });
    state = ensureDailyPuzzles(state, state.activeId!, returning.today, returning.sessionId);
    const set = state.profiles[0].puzzles![returning.today];
    expect(set.steps[0]).toMatchObject({ activityId: "move-rook-01", purpose: "reinforcement" });
    state = importBackup(exportBackup(state), state.revision);
    expect(ensureDailyPuzzles(state, state.activeId!, future.today)).toEqual(state);
    for (const position of [0, 1, 2] as const) {
      state = play(state, set.steps[position].activityId, returning, {
        puzzle: { day: returning.today, position },
        puzzleResetId: state.profiles[0].journey.resetId,
      });
    }
    state = play(state, "move-rook-01", { ...returning, sessionId: "world" });
    const profile = state.profiles[0];
    expect(profile.history[1].assistance).toBe("demonstrated");
    expect(recallFor(profile, future).concepts.find(item => item.conceptId === "movement.rook"))
      .toMatchObject({ level: "Learning" });
    const next = dailyPuzzleSetFor(profile, profile.puzzles!, future.today);
    expect(next.steps[1]).toMatchObject({ activityId: "move-rook-03", purpose: "try-again" });
    expect(next.steps[2].purpose).not.toBe("transfer");
    expect(dailyPuzzleSetFor(profile, {}, returning.today).steps.map(step => step.activityId)).not.toContain("move-rook-03");
    expect(validateState(state)).toEqual(state);
  });

  it("fills a thin set without immediately testing the concept being reinforced", () => {
    const state = play(explorer(), "place-01", visit, { assistance: "demonstrated" });
    const saved = ensureDailyPuzzles(state, state.activeId!, returning.today, returning.sessionId);
    const profile = saved.profiles[0];
    const set = profile.puzzles![returning.today];
    expect(set.steps[0]).toMatchObject({ activityId: "square-01", purpose: "reinforcement" });
    expect(new Set(activityIds(set)).size).toBe(3);
    expect(set.steps.slice(1).map(step => curriculum.lookup(step).conceptId)).not.toContain("board.coordinates");
    const restored = importBackup(exportBackup(saved), saved.revision);
    expect(restored.profiles[0].puzzles![returning.today]).toEqual(set);
  });
});

describe("SQ-13 AC-01: daily puzzle selection and calendar", () => {
  it("uses a progressive, guided-first board route on the first cold-start day without claiming a difficulty", () => {
    const profile = learner();
    const set = dailyPuzzleSetFor(profile, {}, start);
    expect(set).toMatchObject({
      localDate: start, cursor: 0,
      steps: [
        { activityId: "square-01", purpose: "starter" },
        { activityId: "place-01", purpose: "starter" },
        { activityId: "place-02", purpose: "starter" },
      ],
    });
    expect(dailyPuzzleSetFor(profile, {}, start)).toEqual(set);
    expect(profile.history).toEqual([]);
  });

  it.each(["rook", "knight"])("revisits a recent difficulty and transfers a learned %s rule to an unseen board", piece => {
    let state = play(explorer(), `move-${piece}-02`);
    state = play(state, "place-01", visit, { outcome: "wrong-answer" });
    const set = dailyPuzzleSetFor(state.profiles[0], {}, returning.today);
    expect(set.steps).toMatchObject([
      { activityId: `move-${piece}-02`, purpose: "warm-up" },
      { activityId: "square-05", purpose: "detective" },
      { activityId: `move-${piece}-04`, purpose: "transfer" },
    ]);
  });

  it("uses honest, distinct alternatives when the learned concept has no new board", () => {
    const state = play(explorer(), "place-01");
    const set = dailyPuzzleSetFor(state.profiles[0], {}, returning.today);
    expect(set.steps).toMatchObject([
      { activityId: "place-01", purpose: "warm-up" },
      { activityId: "square-01", purpose: "starter" },
      { activityId: "place-02", purpose: "starter" },
    ]);
    expect(new Set(activityIds(set)).size).toBe(3);
  });

  it("chooses a familiar board rather than an introductory piece choice", () => {
    const state = play(play(explorer(), "place-01"), "piece-01");
    const set = dailyPuzzleSetFor(state.profiles[0], {}, returning.today);
    expect(set.steps[0]).toMatchObject({ activityId: "place-01", purpose: "warm-up" });
    expect(dailyPuzzleCatalog.some(mission => mission.kind === "piece")).toBe(false);
  });

  it("restores an already pinned piece choice without changing the saved route", () => {
    const state = explorer();
    const profile = state.profiles[0];
    const set = dailyPuzzleSetFor(profile, {}, start);
    const saved: DailyPuzzleSet = { ...set, steps: [{ ...set.steps[0], activityId: "piece-01", purpose: "warm-up" }, set.steps[1], set.steps[2]] };
    const restored = importBackup(exportBackup({ ...state, profiles: [{ ...profile, puzzles: { [start]: saved } }] }), state.revision);
    expect(dailyPuzzleSetFor(restored.profiles[0], restored.profiles[0].puzzles!, start)).toEqual(saved);
  });

  it("uses a qualifying source after an independent sibling but not a quick correction or assisted source", () => {
    const sibling = play(explorer(), "move-rook-03");
    const source = "move-rook-02";
    const finished = play(sibling, source);
    const corrected = play(play(sibling, source, visit, { outcome: "bad-trace" }), source);
    const hinted = play(sibling, source, visit, { assistance: "hinted" });
    expect(dailyPuzzleSetFor(finished.profiles[0], {}, returning.today).steps[2])
      .toMatchObject({ activityId: "move-rook-04", purpose: "transfer" });
    for (const state of [corrected, hinted]) {
      expect(dailyPuzzleSetFor(state.profiles[0], {}, returning.today).steps[2].purpose).not.toBe("transfer");
    }
  });

  it.each(["hinted", "demonstrated"] as const)("does not present a board with pending %s help as unseen transfer", assistance => {
    const solved = play(explorer(), "move-rook-02");
    const helped = retainHelp(solved, solved.activeId!, "move-rook-04", assistance);
    expect(dailyPuzzleSetFor(helped.profiles[0], {}, returning.today).steps[2].purpose).not.toBe("transfer");
  });

  it("uses the active miss when a quick correction did not resolve the scheduler's retry", () => {
    const miss = play(explorer(), "place-01", visit, { outcome: "wrong-answer" });
    const corrected = play(miss, "place-01", visit);
    expect(dailyPuzzleSetFor(corrected.profiles[0], {}, returning.today).steps[1])
      .toMatchObject({ activityId: "square-05", purpose: "detective" });
  });

  it("uses an assisted review still due after an independent sibling in the same visit", () => {
    const hinted = play(explorer(), "move-rook-02", visit, { assistance: "hinted" });
    const sibling = play(hinted, "move-rook-03");
    expect(dailyPuzzleSetFor(sibling.profiles[0], {}, returning.today).steps[1].purpose).toBe("detective");
  });

  it("uses a different familiar warm-up when it would consume the only detective board", () => {
    const familiar = play(explorer(), "place-01");
    const hinted = play(familiar, "move-rook-02", visit, { assistance: "hinted" });
    const set = dailyPuzzleSetFor(hinted.profiles[0], {}, returning.today);
    expect(set.steps.slice(0, 2)).toMatchObject([
      { activityId: "place-01", purpose: "warm-up" },
      { activityId: "move-rook-02", purpose: "detective" },
    ]);
    expect(activityIds(set)).not.toContain("move-rook-04");
    expect(new Set(activityIds(set)).size).toBe(3);
    expect(dailyPuzzleSetFor(hinted.profiles[0], {}, returning.today)).toEqual(set);
    const sparse = play(explorer(), "move-rook-02", visit, { assistance: "hinted" });
    expect(dailyPuzzleSetFor(sparse.profiles[0], {}, returning.today).steps.slice(0, 2)).toMatchObject([
      { activityId: "move-rook-02", purpose: "warm-up" },
      { activityId: "square-01", purpose: "starter" },
    ]);
  });

  it("does not spend an unseen transfer as a detective board after a miss", () => {
    const missed = play(explorer(), "move-rook-02", visit, { outcome: "bad-trace" });
    const set = dailyPuzzleSetFor(missed.profiles[0], {}, returning.today);
    expect(set.steps[1].purpose).toBe("detective");
    expect(activityIds(set)).not.toContain("move-rook-04");
  });

  it("revisits a familiar attack rule and allows a different attacker only with evidence", () => {
    const rookMiss = (state: ReturnType<typeof explorer>) => play(state, "danger-01", visit, { outcome: "wrong-answer" });
    const setFor = (state: ReturnType<typeof explorer>) => dailyPuzzleSetFor(state.profiles[0], {}, returning.today);
    expect(setFor(rookMiss(explorer())).steps[1]).toMatchObject({ activityId: "danger-04", purpose: "detective" });
    expect(setFor(rookMiss(play(explorer(), "move-bishop-02", visit, { assistance: "hinted" }))).steps[1])
      .toMatchObject({ activityId: "danger-04", purpose: "detective" });
    expect(setFor(rookMiss(play(explorer(), "move-bishop-02"))).steps[1])
      .toMatchObject({ activityId: "danger-02", purpose: "detective" });
    expect(setFor(rookMiss(play(explorer(), "danger-04", visit, { assistance: "hinted" }))).steps[1])
      .toMatchObject({ activityId: "danger-01", purpose: "detective" });
  });

  it("does not mistake a white pawn step for knowledge of a black pawn attack", () => {
    let state = play(explorer(), "move-pawn-02");
    for (const id of ["danger-02", "danger-03", "danger-04", "danger-01"]) {
      state = play(state, id, visit, { outcome: "wrong-answer" });
    }
    const set = dailyPuzzleSetFor(state.profiles[0], {}, returning.today);
    expect(set.steps[1]).toMatchObject({ purpose: "detective" });
    expect(activityIds(set)).not.toContain("danger-05");
  });

  it("does not label solved, stale, future-dated, or ineligible difficulty as detective work", () => {
    const miss = play(explorer(), "place-01", visit, { outcome: "wrong-answer" });
    const recovered = play(miss, "place-02", returning);
    const future = play(explorer(), "place-01", returning, { outcome: "wrong-answer" });
    const ineligible = play(explorer(), "file-02", visit, { outcome: "wrong-answer" });
    for (const [profile, day] of [
      [recovered.profiles[0], "2028-03-01"],
      [miss.profiles[0], "2028-03-15"],
      [future.profiles[0], start],
      [ineligible.profiles[0], returning.today],
    ] as const) {
      expect(dailyPuzzleSetFor(profile, {}, day).steps[1].purpose).not.toBe("detective");
    }
  });

  describe("SQ-13 AC-02: puzzle provenance", () => {
    it("round-trips both practice modes without sharing their checkpoint or attempt provenance", () => {
      let state = explorer();
      const id = state.activeId!;
      state = beginPractice(state, id, ["place-01"]);
      state = ensureDailyPuzzles(state, id, start);
      const practice = currentPracticeTurn(state.profiles[0].practice)!;
      state = play(state, "square-01", visit, { puzzle: { day: start, position: 0 } });
      expect(state.profiles[0].practice?.completedEventIds).toEqual([]);
      state = play(state, practice.activityId, visit, { practice });
      const saved = importBackup(exportBackup(state), state.revision).profiles[0];
      expect(saved.puzzles?.[start]?.solvedEventIds).toEqual(["turn-0"]);
      expect(saved.practice?.completedEventIds).toEqual(["turn-1"]);
      expect(saved.history.map(event => [event.puzzle?.day, event.practiceSetId]))
        .toEqual([[start, undefined], [undefined, practice.id]]);
    });
    it("renders a readable status alongside each board's title and role", () => {
      const set = dailyPuzzleSetFor(learner(), {}, start);
      const noop = () => {};
      const html = renderToStaticMarkup(createElement(Puzzles, {
        set: { ...set, cursor: 1 }, paused: false, onBack: noop, onStart: noop, onToday: noop,
      }));
      const rows = [...html.matchAll(/<li\b([^>]*)>(.*?)<\/li>/g)];
      const rowText = rows.map(([, , body]) => body.replace(/<svg.*?<\/svg>|<[^>]+>/g, " ").replace(/\s+/g, " ").trim());
      expect(rowText).toEqual(set.steps.map((step, i) => expect.stringContaining(
        `Board practice ${missionById(step.activityId).title} ${["Solved", "Up next", "Ahead"][i]}`,
      )));
      expect(rows.filter(([, attributes]) => attributes.includes('aria-current="step"'))).toEqual([rows[1]]);
    });
    it.each([
      ["pinned step", "hinted"],
      ["older activity-only save", "hinted"],
      ["pinned step", "demonstrated"],
    ] as const)("preserves help (%s, %s) through an Explore solve, backup and puzzle resume", (helpSource, assistance) => {
      let state = explorer();
      const id = state.activeId!;
      state = ensureDailyPuzzles(state, id, start);
      state = play(state, "square-01", visit, { puzzle: { day: start, position: 0 } });
      state = retainHelp(state, id, "place-01", "hinted", helpSource === "pinned step" ? { day: start, position: 1 } : undefined);
      if (assistance === "demonstrated") {
        state = retainHelp(state, id, "place-01", assistance, { day: start, position: 1 });
      }
      state = play(state, "place-01");
      expect(state.profiles[0].pendingHelp).toEqual({});
      state = importBackup(exportBackup(state), state.revision);
      state = play(state, "place-01", returning, { puzzle: { day: start, position: 1 } });
      expect(state.profiles[0].history.at(-1)?.assistance).toBe(assistance);
      state = play(state, "place-02", returning, { puzzle: { day: start, position: 2 } });
      expect(state.profiles[0].history.at(-1)?.assistance).toBe("independent");
    });
    it("rejects a pre-reset attempt even when the new set has the same date and first board", () => {
      const state = explorer();
      const id = state.activeId!;
      const opened = ensureDailyPuzzles(state, id, start);
      const recreated = ensureDailyPuzzles(resetProfile(opened, id), id, start);
      const before = opened.profiles[0].puzzles![start];
      expect(recreated.profiles[0].puzzles![start]).toEqual(before);
      const stale = {
        id: "stale", activityId: before.steps[0].activityId, sessionId: "old-tab",
        outcome: "completed", assistance: "independent",
        puzzle: { day: start, position: 0 }, puzzleResetId: opened.profiles[0].journey.resetId,
      } as const;
      expect(() => recordEvent(recreated, id, stale)).toThrow("This set has changed");
      const fresh = { ...stale, id: "fresh", puzzleResetId: recreated.profiles[0].journey.resetId };
      expect(recordEvent(recreated, id, fresh).profiles[0].puzzles![start].solvedEventIds).toEqual(["fresh"]);
    });

    it("advances only the pinned puzzle cursor and keeps the visit and actual solve date", () => {
      const state = explorer();
      const profile = state.profiles[0];
      const set = { ...dailyPuzzleSetFor(profile, {}, start), solvedEventIds: [] };
      const initialized = { ...state, profiles: [{ ...profile, puzzles: { [start]: set } }] };
      const attempt = {
        id: "puzzle-event", activityId: set.steps[0].activityId, sessionId: "real-visit",
        outcome: "completed", assistance: "independent",
        puzzle: { day: start, position: 0 }, now: new Date(`${returning.today}T10:00:00`),
      } as const;
      const recorded = recordEvent(initialized, profile.id, attempt);
      expect(recorded.profiles[0]).toMatchObject({
        puzzles: { [start]: { cursor: 1, solvedEventIds: [attempt.id] } },
        history: [{ sessionId: attempt.sessionId, localDate: returning.today, puzzle: attempt.puzzle }],
        journey: profile.journey, adventure: profile.adventure, vision: profile.vision,
      });
      expect(recordEvent(recorded, profile.id, attempt)).toEqual(recorded);
    });

    it("finishes two distinct selected days even when both sets are first solved on the same day", () => {
      let state = explorer();
      const id = state.activeId!;
      const now = new Date(`${returning.today}T10:00:00`);
      for (const [i, day] of [start, returning.today].entries()) {
        state = ensureDailyPuzzles(state, id, day, "real-visit");
        const set = state.profiles[0].puzzles![day];
        for (const position of [0, 1, 2] as const) {
          const activityId = set.steps[position].activityId;
          if (position === 1) state = retainHelp(state, id, activityId, "hinted");
          state = recordEvent(state, id, {
            id: `${i}-puzzle-${position}`, activityId, sessionId: "real-visit",
            now, assistance: "independent", outcome: "completed", puzzle: { day, position },
          });
        }
      }
      const restored = importBackup(exportBackup(state), state.revision);
      const profile = restored.profiles[0];
      expect(Object.values(profile.puzzles!).map(set => [set.localDate, set.cursor])).toEqual([[start, 3], [returning.today, 3]]);
      expect(profile.history.map(event => event.localDate)).toEqual(Array(6).fill(returning.today));
      expect(profile.history[1].assistance).toBe("hinted");
      expect(profile.pendingHelp).toEqual({});
      expect(profile).toMatchObject({ introduced: [], adventure: null, vision: { round: null }, journey: { cursor: 0 } });
    });

    it("rejects foreign sets, invalid dates, ineligible content and out-of-order attempts", () => {
      let state = explorer();
      const id = state.activeId!;
      state = ensureDailyPuzzles(state, id, start);
      const set = state.profiles[0].puzzles![start];
      expect(() => recordEvent(state, id, {
        id: "skip", activityId: set.steps[1].activityId, sessionId: "visit", assistance: "independent", outcome: "completed",
        puzzle: { day: start, position: 1 },
      })).toThrow("This set has changed");
      const second = createProfile(state, "Another explorer", "fox");
      const [first, other] = second.profiles;
      expect(() => validateState({ ...second, profiles: [first, { ...other, puzzles: first.puzzles }] })).toThrow("Invalid Daily Puzzles set");
      for (const puzzles of [
        { "2028-02-31": set },
        { [start]: { ...set, steps: [set.steps[0], set.steps[0], set.steps[2]] } },
        { [start]: { ...set, steps: [set.steps[0], { ...set.steps[1], activityId: "vision-a4" }, set.steps[2]] } },
        { [start]: { ...set, steps: [set.steps[0], { ...set.steps[1], contentVersion: 2 }, set.steps[2]] } },
        { [start]: { ...set, cursor: 1, solvedEventIds: ["missing"] } },
      ]) {
        expect(() => validateState({ ...state, profiles: [{ ...first, puzzles }] })).toThrow();
      }
    });
  });

  describe("SQ-13 AC-03: puzzle content", () => {
    it("validates the eligible pool and every starter's exact square answer", () => {
      validateCatalog(dailyPuzzleCatalog);
      for (const [id, answer] of [["square-01", "d4"], ["place-01", "b4"], ["place-02", "g7"]]) {
        const mission = missionById(id);
        expect(exactTargets(mission, [answer]), id).toBe(true);
        expect(exactTargets(mission, [answer, "h8"])).toBe(false);
      }
    });

    it("accepts either valid L ribbon on the knight transfer board, not a shortcut", () => {
      const profile = play(explorer(), "move-knight-02").profiles[0];
      const final = missionById(dailyPuzzleSetFor(profile, {}, returning.today).steps[2].activityId);
      if (final.kind !== "movement") throw new Error("Expected a movement transfer");
      expect(correctMovementTrace(final, ["b2", "b3", "b4", "c4"])).toBe(true);
      expect(correctMovementTrace(final, ["b2", "c2", "c3", "c4"])).toBe(true);
      expect(correctMovementTrace(final, ["b2", "c4"])).toBe(false);
    });
  });

  it("pins initialized selections across new evidence and resumes unfinished work at local midnight", () => {
    const state = explorer();
    const day = localDate(new Date(2028, 1, 28, 23, 59));
    const midnight = localDate(new Date(2028, 1, 29));
    const initial = dailyPuzzleSetFor(state.profiles[0], {}, day);
    const paused = { ...initial, cursor: 1 as const };
    const saved = { [day]: paused };
    const changed = play(state, "move-knight-02", returning).profiles[0];
    expect(dailyPuzzleSetFor(changed, saved, day)).toBe(paused);
    expect(dailyPuzzleSetFor(changed, saved, midnight)).toBe(paused);
    const finished = { ...paused, cursor: 3 as const };
    expect(dailyPuzzleSetFor(changed, { [day]: finished }, midnight)).toMatchObject({ localDate: midnight, cursor: 0 });
  });

  it("reuses a saved day after timezone travel without granting a second set for that date", () => {
    const instant = new Date("2028-02-29T04:30:00Z");
    const west = clockIn(instant, "America/Los_Angeles");
    const east = clockIn(instant, "Europe/Paris");
    expect([west, east]).toEqual([start, returning.today]);
    const profile = learner();
    const first = { ...dailyPuzzleSetFor(profile, {}, west), cursor: 3 as const };
    const second = dailyPuzzleSetFor(profile, { [west]: first }, east);
    expect(second.id).not.toBe(first.id);
    expect(dailyPuzzleSetFor(profile, { [west]: first, [east]: second }, west)).toBe(second);
    const both = { [west]: first, [east]: { ...second, cursor: 3 as const } };
    expect(dailyPuzzleSetFor(profile, both, west)).toBe(first);
    expect(dailyPuzzleSetFor(profile, both, east)).toBe(both[east]);
    expect(dailyPuzzleSetFor(learner(), {}, west).id).not.toBe(first.id);
  });
});
