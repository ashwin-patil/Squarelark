import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { beginVision, continueJourney, createProfile, deleteProfile, emptyState, ensureAdventure, ensureDailyPuzzles, exportBackup, finishJourneyOuting, importBackup, introduce, loadLearning, migrate, practice, recordEvent, renameProfile, replayJourney, resetProfile, retainHelp, saveLearning, setNotationStage, setVisionCoordinates, setVisionOrientation, validateState, weekKey, type LearningState, type RecordInput } from "../../src/learning";
import { catalog, dailyCatalog, dailyKinds, kinds, missionById, movementActivities, pieceTeachingOrder, skills, visionRoundIds, worldDefinitions } from "../../src/engine";
import { foundationTopics, pieceTopics, recommend } from "../../src/curriculum";
import { classicPositionFor, classicStops, isVisionJourneyStop, journeyStops, journeyWorld, stopsFor } from "../../src/journey";
import { beforePrizeReceipts, classicStart, dailyHistory, pendingRookBadge, saves, seedProgress, v4Route } from "../fixtures/progress";
import { catalogAttempts } from "../fixtures/masters";

const scout = () => createProfile(emptyState(), "Scout", "owl");
const event = (activityId: string, sessionId = "session-one", more: Partial<RecordInput> = {}): RecordInput => ({
  id: crypto.randomUUID(), activityId, sessionId, outcome: "completed", assistance: "independent", now: new Date("2026-12-13T12:00:00"), ...more,
});
const learner = (state: LearningState) => state.profiles.find(p => p.id === state.activeId)!;
beforeEach(async () => {
  await new Promise<void>((resolve, reject) => {
    const request = indexedDB.deleteDatabase("squarelark");
    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error);
  });
});

describe("evidence-backed learning", () => {
  it.each([
    ["pieces", "piece-01", "piece-02", "piece-03"],
    ["board", "square-02", "square-03", "square-04"],
    ["knight", "knight-01", "knight-02", "knight-03"],
    ["rook", "rook-01", "rook-02", "rook-03"],
    ["bishop", "bishop-01", "bishop-02", "bishop-03"],
    ["danger", "danger-01", "danger-02", "danger-03"],
    ["fork", "fork-01", "fork-02", "fork-03"],
    ["pawn", "pawn-01", "pawn-02", "pawn-03"],
    ["route-planner", "rook-01", "rook-02", "bishop-01"],
    ["threat-reader", "danger-01", "danger-02", "fork-01"],
  ])("links the %s badge only to independent completions across sessions", (badge, first, second, third) => {
    let state = scout();
    const id = state.activeId!;
    const a = event(first), b = event(second), c = event(third, "return");
    const hinted = event(third, "return", { assistance: "hinted" });
    const outcome = ["piece", "coordinate", "danger"].includes(missionById(third).kind) ? "wrong-answer" : "illegal-move";
    for (const attempt of [a, b, event(third, "return", { outcome }), hinted]) {
      state = recordEvent(state, id, attempt);
    }
    expect(learner(state).badges).toEqual([]);
    state = recordEvent(state, id, c);
    expect(learner(state).badges).toEqual([{ id: badge, evidence: [a.id, b.id, c.id], awardedAt: c.now!.toISOString() }]);
    const corrupt = structuredClone(state);
    learner(corrupt).badges[0].evidence[2] = hinted.id;
    expect(() => validateState(corrupt)).toThrow("Broken badge evidence");
  });
  it("retains hint assistance across reload until completion without counting a hint as practice", async () => {
    let state = scout();
    const id = state.activeId!;
    state = retainHelp(state, id, "knight-01", "demonstrated");
    state = retainHelp(state, id, "knight-01", "hinted");
    expect(practice(learner(state)).days).toBe(0);
    await saveLearning(state);
    state = recordEvent(await loadLearning(), id, event("knight-01"));
    expect(learner(state).history[0].assistance).toBe("demonstrated");
    expect(learner(state).pendingHelp).toEqual({});
    expect(learner(state).completed["knight-01"]).toBe("demonstrated");
    state = recordEvent(state, id, event("knight-01", "later-session"));
    expect(learner(state).history[1].assistance).toBe("independent");
  });
  it("makes all ten badges achievable from real catalog variants without rewarding assisted completion", () => {
    let state = scout();
    const id = state.activeId!;
    function complete(input: RecordInput) {
      for (const attempt of catalogAttempts(input)) state = recordEvent(state, id, attempt);
    }
    for (const m of catalog) complete(event(m.id, "assisted", { assistance: "demonstrated" }));
    expect(learner(state).badges).toEqual([]);
    for (const [index, m] of catalog.entries()) complete(event(m.id, index % 2 ? "independent-one" : "independent-two"));
    expect(learner(state).badges.map(b => b.id).sort()).toEqual(skills.map(s => s.id).sort());
    expect(validateState(state)).toEqual(state);
  });
  it("requires three distinct independent variants and two sessions; stores qualifying event links once", () => {
    let state = scout();
    const id = state.activeId!;
    for (const mission of ["rook-01", "rook-02", "rook-03"]) state = recordEvent(state, id, event(mission));
    expect(learner(state).badges).toEqual([]);
    state = recordEvent(state, id, event("rook-03", "session-two", { assistance: "hinted" }));
    expect(learner(state).badges).toEqual([]);
    const independent = event("rook-01", "session-two");
    state = recordEvent(state, id, independent);
    expect(learner(state).badges.map(b => b.id)).toEqual(["rook"]);
    const badge = learner(state).badges[0];
    expect(badge.evidence).toHaveLength(4);
    expect(badge.evidence.every(id => learner(state).history.some(e => e.id === id && e.assistance === "independent"))).toBe(true);
    expect(recordEvent(state, id, independent)).toEqual(state);
    state = recordEvent(state, id, event("bishop-01", "session-two"));
    expect(learner(state).badges.map(b => b.id)).toEqual(["rook", "route-planner"]);
    expect(validateState(state)).toEqual(state);
    const corrupt = structuredClone(state);
    corrupt.profiles[0].badges[0].evidence.push("not-an-event");
    expect(() => validateState(corrupt)).toThrow("Broken badge");
  });
  it("counts submitted practice, deduplicates dates/weeks and never resets milestones after a break", () => {
    let state = scout();
    const id = state.activeId!;
    for (const day of ["2026-12-28", "2026-12-29", "2027-01-01", "2027-01-01", "2027-01-20", "2027-02-01"]) {
      state = recordEvent(state, id, event("piece-01", "visit", { outcome: "wrong-answer", assistance: "demonstrated", now: new Date(`${day}T12:00:00`) }));
    }
    expect(practice(learner(state))).toEqual({ dates: ["2026-12-28", "2026-12-29", "2027-01-01", "2027-01-20", "2027-02-01"], days: 5, weeks: 3 });
    expect(weekKey("2027-01-03")).toBe("2026-12-28");
    expect(weekKey("2027-01-04")).toBe("2027-01-04");
    expect(learner(state).milestones).toEqual(["days-1", "weeks-2", "days-5"]);
    expect(learner(state).completed).toEqual({});
    expect(practice(learner(importBackup(exportBackup(state), state.revision)))).toEqual(practice(learner(state)));
  });
  it("keeps captured local dates across timezone changes and rejects contradictory backup dates", () => {
    let state = scout();
    state = recordEvent(state, state.activeId!, event("piece-01"));
    const e = learner(state).history[0];
    e.timestamp = "2026-12-31T23:30:00.000Z";
    e.timezoneOffset = -120;
    e.localDate = "2027-01-01";
    const restored = importBackup(exportBackup(state), state.revision);
    expect(practice(learner(restored)).dates).toEqual(["2027-01-01"]);
    e.localDate = "2026-12-31";
    expect(() => validateState(state)).toThrow("recorded timezone");
  });
  it("never mixes late events, profile renames/deletion or introductory skips", () => {
    let state = scout();
    const firstId = state.activeId!;
    state = createProfile(state, "Other", "fox");
    const secondId = state.activeId!;
    state = recordEvent(state, firstId, event("knight-01", "first"));
    expect(learner(state).history).toEqual([]);
    state = introduce(state, secondId, ["knight", "rook"]);
    expect(learner(state).badges).toEqual([]);
    state = renameProfile(state, firstId, "Renamed", "frog");
    expect(state.profiles[0].history).toHaveLength(1);
    state = resetProfile(state, firstId);
    expect(state.profiles[0].history).toEqual([]);
    expect(learner(state).introduced).toEqual(["knight", "rook"]);
    state = deleteProfile(state, firstId);
    expect(state.profiles).toHaveLength(1);
    expect(state.activeId).toBe(secondId);
    expect(() => recordEvent(state, firstId, event("knight-01"))).toThrow("no longer exists");
  });
});

describe("attempt diagnostics", () => {
  it("round-trips committed actions and strongest help without rewarding practice or duplicating a retry", async () => {
    let state = scout();
    const id = state.activeId!;
    state = retainHelp(state, id, "rook-01", "hinted");
    for (const [activityId, outcome] of [
      ["danger-01", "wrong-answer"], ["move-knight-02", "bad-trace"], ["rook-01", "illegal-move"],
      ["rook-01", "progress"], ["fork-01", "unsolved"],
    ] as const) {
      const attempt = event(activityId, "visit", { outcome });
      state = recordEvent(state, id, attempt);
      expect(recordEvent(state, id, attempt)).toEqual(state);
    }
    expect(learner(state).completed).toEqual({});
    expect(learner(state)).toMatchObject({ badges: [], milestones: ["days-1"] });
    expect(learner(state).history.map(e => [e.outcome, e.diagnostic, e.assistance])).toEqual([
      ["practice", "wrong-answer", "independent"], ["practice", "bad-trace", "independent"],
      ["practice", "illegal-move", "hinted"], ["practice", "progress", "hinted"], ["practice", "unsolved", "independent"],
    ]);
    state = retainHelp(state, id, "rook-01", "demonstrated");
    const solve = event("rook-01");
    await saveLearning(recordEvent(state, id, solve));
    const restored = importBackup(exportBackup(await loadLearning()), 1);
    expect(recordEvent(restored, id, solve)).toEqual(restored);
    expect(learner(restored).history.filter(e => e.outcome === "completed")).toMatchObject([
      { id: solve.id, diagnostic: "solved", assistance: "demonstrated", skills: ["rook"], contentVersion: 1 },
    ]);
    expect(learner(restored).pendingHelp).not.toHaveProperty("rook-01");
  });

  it("never infers a failure from a legacy practice twin or unfinished entry", () => {
    const state = migrate(saves.legacyPair);
    const { history, badges } = learner(importBackup(exportBackup(state), state.revision));
    expect(history.filter(e => e.outcome === "practice").map(e => [e.id, e.diagnostic])).toEqual([
      ["unclassified", undefined], ["unfinished", undefined],
    ]);
    expect(history.filter(e => e.activityId === "knight-01" && e.outcome === "completed")).toHaveLength(1);
    expect(badges).toEqual(saves.v2.profiles[0].badges);
  });

  it("rejects incompatible, duplicate, raw or backdated diagnostic evidence before replacement", async () => {
    const state = await saveLearning(scout());
    const next = recordEvent(state, state.activeId!, event("piece-01", "visit", { outcome: "wrong-answer" }));
    const profile = learner(next), entry = profile.history[0];
    const restore = (history: unknown[], version = 5) => importBackup(JSON.stringify({
      format: "squarelark-backup", version: 1,
      state: { ...next, version, profiles: [{ ...profile, stars: undefined, viewedPrizeIds: undefined, history }] },
    }), state.revision);
    expect(() => restore([entry, entry])).toThrow("Duplicate learning evidence");
    expect(() => restore([entry], 4)).toThrow();
    for (const patch of [{ diagnostic: "illegal-move" }, { diagnostic: "solved" }, { diagnostic: "cancelled" },
      { outcome: "completed" }, { contentVersion: 2 }, { path: ["b2", "c4"] }]) {
      expect(() => restore([{ ...entry, ...patch }])).toThrow();
    }
    expect(await loadLearning()).toEqual(state);
  });
});

describe("daily adventures", () => {
  it("selects the same Daily set for equivalent paired legacy and single-solve play", () => {
    const choose = (state: LearningState) => learner(ensureAdventure(state, "fern", "2026-12-14")).adventure!.missionIds;
    const old = choose(migrate(dailyHistory(true)));
    expect(old).toEqual(["fork-02", "piece-06", "square-03", "fork-03"]);
    let current = migrate(dailyHistory(false));
    current = recordEvent(current, "fern", event("rook-05", "return"));
    current = recordEvent(current, "fern", event("fork-02", "return", { outcome: "illegal-move" }));
    expect(choose(current)).toEqual(old);
    const newExplorer = scout();
    const tried = recordEvent(newExplorer, newExplorer.activeId!, event("rook-01", "first", { outcome: "illegal-move" }));
    expect(learner(tried).introduced).toEqual([]);
  });
  it("does not treat practice leading to a completed route as frustration, but counts later attempts", () => {
    let state = scout();
    const id = state.activeId!;
    state = introduce(state, id, [...kinds]);
    for (const mission of dailyCatalog.filter(m => !["knight-08", "rook-06"].includes(m.id))) {
      const outcome = ["piece", "coordinate", "danger"].includes(mission.kind) ? "wrong-answer" : "unsolved";
      for (let move = 0; move < 4; move++) state = recordEvent(state, id, event(mission.id, "earlier", { outcome }));
    }
    for (let move = 0; move < 3; move++) state = recordEvent(state, id, event("knight-08", "successful-route", { outcome: "progress" }));
    state = recordEvent(state, id, event("knight-08", "successful-route"));
    state = recordEvent(state, id, event("rook-06", "unfinished-route", { outcome: "progress" }));
    const stops = learner(ensureAdventure(state, id, "2026-12-14")).adventure!.missionIds;
    expect(stops.slice(0, 2)).toEqual(["knight-08", "rook-06"]);
    for (let move = 0; move < 2; move++) state = recordEvent(state, id, event("knight-08", "later-attempt", { outcome: "unsolved" }));
    const later = learner(ensureAdventure(state, id, "2026-12-14")).adventure!.missionIds;
    expect(later.slice(0, 2)).toEqual(["rook-06", "knight-08"]);
  });
  it("persists four/five stops, at most one new activity skill, natural finish and date-boundary resume", () => {
    const profileId = vi.spyOn(crypto, "randomUUID").mockReturnValueOnce("00000000-0000-4000-8000-000000000000");
    let state = scout();
    profileId.mockRestore();
    const id = state.activeId!;
    const secondCopy = ensureAdventure(state, id, "2026-12-13");
    state = ensureAdventure(state, id, "2026-12-13");
    expect(learner(state).adventure!.missionIds).toEqual(learner(secondCopy).adventure!.missionIds);
    expect(learner(state).adventure!.missionIds).toHaveLength(4);
    expect(new Set(learner(state).adventure!.missionIds.map(id => missionById(id).kind))).toEqual(new Set(["piece"]));
    expect(ensureAdventure(state, id, "2026-12-14")).toEqual(state);
    const daily = learner(state).adventure!;
    for (const activityId of daily.missionIds) state = recordEvent(state, id, event(activityId, daily.id, { adventureId: daily.id }));
    expect(learner(state).adventure!.cursor).toBe(4);
    expect(ensureAdventure(state, id, "2026-12-13")).toEqual(state);
    expect(validateState(state)).toEqual(state);
    state.profiles[0].settings.sessionLength = 5;
    state = ensureAdventure(state, id, "2026-12-14");
    expect(learner(state).adventure!.missionIds).toHaveLength(5);
    expect(learner(state).adventure!.introducedKind).toBe("coordinate");
    expect(new Set(learner(state).adventure!.missionIds.map(id => missionById(id).kind))).toEqual(new Set(["piece", "coordinate"]));
    expect(() => recordEvent(state, id, event(daily.missionIds[0], daily.id, { adventureId: daily.id }))).toThrow("adventure has changed");
    const broken = structuredClone(state);
    broken.profiles[0].adventure!.cursor = 1;
    expect(() => validateState(broken)).toThrow("no completion evidence");
  });
  it("keeps practice separate from cursor advancement and rejects paused learning", () => {
    let state = scout();
    state = ensureAdventure(state, state.activeId!);
    const daily = learner(state).adventure!;
    state = recordEvent(state, state.activeId!, event(daily.missionIds[0], daily.id, { adventureId: daily.id, outcome: "wrong-answer" }));
    expect(learner(state).adventure!.cursor).toBe(0);
    state.profiles[0].settings.paused = true;
    expect(() => recordEvent(state, state.activeId!, event(daily.missionIds[0]))).toThrow("paused");
  });
});

describe("foundation and vision progress", () => {
  it("keeps classic board practice and less familiar revisits after other practice or a later visit", () => {
    let state = migrate(classicStart);
    const id = state.activeId!;
    const complete = (activityId: string, sessionId = "visit", more: Partial<RecordInput> = {}) => {
      state = recordEvent(state, id, event(activityId, sessionId, more));
    };
    const next = (session = "visit") => recommend(learner(state), session);
    complete("rook-01");
    expect(next()).toMatchObject({ kind: "foundation", mission: { id: "file-01" } });
    for (const topic of foundationTopics) for (const stop of topic.activities.slice(0, 2)) {
      expect(next()).toMatchObject({ kind: "foundation", mission: { id: stop } });
      complete(stop);
    }
    expect(learner(state).completed["file-01"]).toBe("demonstrated");
    expect(next()).toEqual({ kind: "vision" });
    state = beginVision(state, id);
    const round = learner(state).vision.round!;
    for (const stop of visionRoundIds(round.index)) complete(stop, "visit", { visionRoundId: round.id });
    expect(next()).toMatchObject({ kind: "explore", mission: { id: "piece-04" } });
    complete("piece-04");
    expect(next()).toMatchObject({ kind: "review", mission: { id: "square-03" } });
    complete("square-03", "visit", { assistance: "hinted" });
    expect(next()).toMatchObject({ kind: "explore", mission: { id: "move-pawn-01" } });
    complete("rank-03"); complete("shade-02"); complete("place-02"); complete("file-03"); complete("square-04");
    complete("move-pawn-01", "after-break", { now: new Date("2027-01-20T12:00:00") });
    expect(next("after-break")).toMatchObject({ kind: "review", mission: { id: "square-06" } });
    expect(practice(learner(state)).days).toBe(2);
    expect(learner(state).completed["square-03"]).toBe("hinted");
  });
  it("resumes a round with pending help and orientation, records assisted placement, and keeps explorers separate", async () => {
    let state = scout();
    const id = state.activeId!;
    state = beginVision(state, id);
    const { id: roundId } = learner(state).vision.round!;
    state = retainHelp(state, id, "vision-a4", "hinted");
    state = setVisionOrientation(state, id, "black");
    state = await saveLearning(state);
    expect(await loadLearning()).toEqual(state);
    state = recordEvent(state, id, event("vision-a4", "visit", { visionRoundId: roundId }));
    expect(learner(state).history.at(-1)).toMatchObject({ assistance: "hinted", vision: { roundId, orientation: "black" } });
    expect(learner(state).vision.round?.cursor).toBe(1);
    expect(learner(state).badges).toEqual([]);
    expect(beginVision(state, id)).toEqual(state);
    expect(() => recordEvent(state, id, event("vision-a4", "visit", { visionRoundId: roundId }))).toThrow("round has changed");
    state = createProfile(state, "Other", "frog");
    expect(learner(state).vision).toEqual({ orientation: "white", showCoordinates: true, round: null });
    expect(importBackup(exportBackup(state), state.revision)).toEqual(state);
    const broken = structuredClone(state);
    broken.profiles[0].vision.round!.cursor = 2;
    expect(() => validateState(broken)).toThrow("completion evidence");
  });
  it("records grown-up-selected Vision targets per explorer without advancing an app-chosen round", () => {
    let state = scout();
    const id = state.activeId!;
    state = setVisionOrientation(state, id, "black");
    state = recordEvent(state, id, event("parent-vision-a4", "visit", { visionMode: "parent" }));
    expect(learner(state).history.at(-1)).toMatchObject({
      activityId: "parent-vision-a4", assistance: "independent", skills: ["board"],
      vision: { mode: "parent", orientation: "black" },
    });
    expect(learner(state).vision.round).toBeNull();
    expect(() => recordEvent(state, id, event("parent-vision-b4", "visit"))).toThrow("vision round has changed");
    state = createProfile(state, "Other", "frog");
    expect(learner(state).history).toHaveLength(0);
    expect(learner(state).vision).toEqual({ orientation: "white", showCoordinates: true, round: null });
    expect(importBackup(exportBackup(state), state.revision)).toEqual(state);
  });
  it("persists visual coordinate preferences without changing progress and defaults older backups to visible labels", async () => {
    let state = scout();
    const id = state.activeId!;
    state = beginVision(state, id);
    state = setVisionOrientation(state, id, "black");
    state = retainHelp(state, id, "vision-a4", "hinted");
    const before = structuredClone(learner(state));
    state = setVisionCoordinates(state, id, false);
    expect(learner(state)).toEqual({ ...before, vision: { ...before.vision, showCoordinates: false } });
    state = await saveLearning(state);
    expect(await loadLearning()).toEqual(state);
    expect(importBackup(exportBackup(state), state.revision)).toEqual(state);
    state = createProfile(state, "Other", "frog");
    expect(learner(state).vision.showCoordinates).toBe(true);
    expect(state.profiles[0].vision.showCoordinates).toBe(false);
    const older = {
      ...state,
      profiles: state.profiles.map(profile => ({
        ...profile, vision: { orientation: profile.vision.orientation, round: profile.vision.round },
      })),
    };
    const migrated = migrate(older);
    expect(migrated.profiles[0]).toEqual({ ...before, vision: { ...before.vision, showCoordinates: true } });
    expect(() => validateState({ ...state, profiles: [{ ...learner(state), vision: { ...learner(state).vision, showCoordinates: "off" } }] })).toThrow();
  });
  it("preserves v2 board awards without using a revealed answer as new independent evidence", () => {
    let state = scout();
    const id = state.activeId!;
    for (const [i, id] of ["square-01", "square-02", "square-03"].entries()) {
      state = recordEvent(state, state.activeId!, event(id, `visit-${i}`));
    }
    expect(learner(state).badges).toEqual([]);
    const { vision, notationStage, journey: _journey, stars, ...legacy } = beforePrizeReceipts(learner(state));
    expect(_journey.cursor).toBe(0);
    expect(stars.start).toBe(0);
    const old = structuredClone(legacy);
    for (const entry of old.history) delete entry.diagnostic;
    old.history[0].assistance = "independent";
    old.completed["square-01"] = "independent";
    const oldBadge = { id: "board", evidence: old.history.map(e => e.id), awardedAt: old.history[2].timestamp };
    old.badges.push(oldBadge);
    const loaded = migrate({ version: 2, revision: 1, activeId: id, profiles: [old] });
    expect(learner(loaded)).toEqual({ ...old, vision, notationStage, stars: { start: 3, awards: [] },
      viewedPrizeIds: [JSON.stringify([id, old.history[0].localDate, old.history[0].id])],
      journey: { cursor: 0, start: 0, outingProgress: 0, run: 0, classicThroughRun: 0 } });
    state = recordEvent(loaded, id, event("square-01", "new-visit"));
    expect(learner(state).history.at(-1)?.assistance).toBe("demonstrated");
    expect(learner(state).badges).toEqual([oldBadge]);
  });
});

describe("new curriculum progress without legacy mastery inflation", () => {
  it("saves notation stage and assisted evidence per explorer without changing old badges or adventure selection", async () => {
    let state = scout();
    const id = state.activeId!;
    expect(learner(state).notationStage).toBe("basics");
    const original = learner(state);
    state = setNotationStage(state, id, "complete");
    expect(learner(state)).toEqual({ ...original, notationStage: "complete" });
    state = retainHelp(state, id, "notation-promotion-02", "demonstrated");
    state = await saveLearning(state);
    state = await loadLearning();
    state = recordEvent(state, id, event("notation-promotion-02"));
    state = recordEvent(state, id, event("notation-pawns-01"));
    expect(learner(state).history.map(e => e.assistance)).toEqual(["demonstrated", "demonstrated"]);
    expect(learner(state).history[0].skills).toEqual(["notation-promotion"]);
    expect(learner(state).badges).toEqual([]);
    expect(learner(state).adventure).toBeNull();
    state = createProfile(state, "New reader", "frog");
    expect(learner(state).notationStage).toBe("basics");
    expect(learner(state).completed).toEqual({});
    expect(state.profiles[0].notationStage).toBe("complete");
    expect(importBackup(exportBackup(state), state.revision)).toEqual(state);
    const old = { ...state, profiles: state.profiles.map(({ notationStage, ...profile }) => {
      expect(notationStage).toBeTruthy();
      return profile;
    }) };
    const migrated = migrate(old);
    expect(migrated.profiles.every(p => p.notationStage === "basics")).toBe(true);
    expect(migrated.profiles[0].history).toEqual(state.profiles[0].history);
  });
  it("persists guided and helped movement separately per explorer, with valid backups but no old badges", async () => {
    let state = scout();
    const id = state.activeId!;
    state = recordEvent(state, id, event("move-knight-01"));
    expect(learner(state).history.at(-1)).toMatchObject({ assistance: "demonstrated", skills: ["movement-knight"] });
    const corrupt = structuredClone(state);
    corrupt.profiles[0].history[0].assistance = "independent";
    expect(() => validateState(corrupt)).toThrow("Guided practice is not independent");
    state = retainHelp(state, id, "move-knight-02", "demonstrated");
    await saveLearning(state);
    state = await loadLearning();
    state = recordEvent(state, id, event("move-knight-02", "after-reload"));
    expect(learner(state).history.at(-1)?.assistance).toBe("demonstrated");
    for (const piece of pieceTeachingOrder) for (const m of movementActivities(piece)) {
      state = recordEvent(state, id, event(m.id, "first"));
      state = recordEvent(state, id, event(m.id, "second"));
    }
    expect(learner(state).badges).toEqual([]);
    expect(learner(state).history.at(-1)?.skills).toEqual(["movement-king"]);
    state = introduce(state, id, dailyKinds);
    state = ensureAdventure(state, id);
    expect(learner(state).adventure?.introducedKind).toBeNull();
    expect(learner(state).adventure?.missionIds.every(id => missionById(id).kind !== "movement")).toBe(true);
    const first = structuredClone(learner(state));
    state = createProfile(state, "Another", "fox");
    expect(learner(state).history).toEqual([]);
    expect(learner(state).pendingHelp).toEqual({});
    expect(learner(state).completed).toEqual({});
    expect(importBackup(exportBackup(state), state.revision).profiles[0]).toEqual(first);
  });
  it("starts with a playable piece, leaving notation and advanced tactics open for side practice", () => {
    const { journey } = learner(scout());
    const ids = journeyStops.filter(stop => !isVisionJourneyStop(stop)).map(stop => stop.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids.every(id => missionById(id).id === id)).toBe(true);
    expect(journeyStops.some(isVisionJourneyStop)).toBe(true);
    const worlds = journeyStops.map(stop => journeyWorld(stop, journey));
    const transitions = worlds.filter((world, index) => world !== worlds[index - 1]);
    expect(transitions).toEqual(worldDefinitions.slice(0, 8).map(world => world.name));
    expect(journeyStops[0]).toMatchObject({ id: "piece-04", answer: "pawn" });
    expect(recommend(learner(scout()))).toMatchObject({ kind: "explore", mission: journeyStops[0] });
    expect(journeyStops[1]).toMatchObject({ kind: "movement", piece: "pawn", guided: true });
    expect(journeyStops.some(stop => stop.kind === "notation")).toBe(false);
    expect(classicStops.some(stop => stop.kind === "notation")).toBe(true);
    expect(journeyStops.some(stop => !isVisionJourneyStop(stop) && stop.kind === "movement")).toBe(true);
    expect(journeyStops.some(stop => !isVisionJourneyStop(stop) && stop.kind === "interaction")).toBe(true);
    expect(journeyStops.some(stop => !isVisionJourneyStop(stop) && stop.kind === "tactic")).toBe(true);
  });
  it("finishes the recommended route once, restores its end and replays without side credit", () => {
    let state = scout();
    const id = state.activeId!;
    const play = (activityId: string, extra: Partial<RecordInput>) => {
      state = recordEvent(state, id, event(activityId, "outing", extra));
    };
    play("notation-pawns-01", {});
    play("tactic-checkmate-01", {});
    expect(learner(state).journey.cursor).toBe(0);
    for (const [position, stop] of journeyStops.entries()) {
      if (isVisionJourneyStop(stop)) {
        state = beginVision(state, id);
        const round = learner(state).vision.round!;
        visionRoundIds(round.index).forEach((activityId, i) => play(activityId, {
          visionRoundId: round.id, journeyPosition: i === 3 ? position : undefined,
        }));
      } else play(stop.id, { journeyPosition: position });
    }
    const restored = importBackup(exportBackup(state), 1);
    const { journey, history } = learner(restored);
    expect(journey.cursor).toBe(journeyStops.length);
    expect(stopsFor(journey)[journey.cursor]).toBeUndefined();
    expect(() => play("piece-04", { journeyPosition: journey.cursor })).toThrow("journey has changed");
    const replay = learner(validateState(replayJourney(restored, id)));
    expect(replay.history).toEqual(history);
    expect(stopsFor(replay.journey)[replay.journey.cursor].id).toBe("piece-04");
  });
  it("saves journey position per explorer, advances only on a journey completion and honors outing choices", async () => {
    let state = scout();
    const id = state.activeId!;
    const first = journeyStops[0];
    expect(learner(state).journey).toEqual({ cursor: 0, start: 0, outingProgress: 0, run: 0 });
    state = recordEvent(state, id, event(first.id, "journey", { journeyPosition: 0 }));
    expect(learner(state).journey).toEqual({ cursor: 1, start: 0, outingProgress: 1, run: 0 });
    state = await saveLearning(state);
    state = await loadLearning();
    const detour = journeyStops[2];
    state = recordEvent(state, id, event(detour.id, "detour"));
    expect(learner(state).journey.cursor).toBe(1);
    state = createProfile(state, "Other", "frog");
    const otherId = state.activeId!;
    expect(learner(state).journey.cursor).toBe(0);
    expect(state.profiles.find(profile => profile.id === id)?.journey).toEqual({ cursor: 1, start: 0, outingProgress: 1, run: 0 });
    for (let index = 1; index < 4; index++) {
      state = recordEvent(state, id, event(journeyStops[index].id, `journey-${index}`, { journeyPosition: index }));
    }
    expect(state.profiles.find(profile => profile.id === id)?.journey).toEqual({ cursor: 4, start: 0, outingProgress: 4, run: 0 });
    state = continueJourney(state, id);
    expect(state.profiles.find(profile => profile.id === id)?.journey.outingProgress).toBe(0);
    state = finishJourneyOuting(state, id);
    expect(state.profiles.find(profile => profile.id === id)?.journey.cursor).toBe(4);
    expect(state.profiles.find(profile => profile.id === id)?.journey.outingProgress).toBe(0);
    state = replayJourney(state, id);
    expect(state.profiles.find(profile => profile.id === id)?.journey).toEqual({ cursor: 0, start: 0, outingProgress: 0, run: 1 });
    expect(state.profiles.find(profile => profile.id === otherId)?.journey.cursor).toBe(0);
    expect(validateState(state)).toEqual(state);
  });
  it("migrates version 3 explorers without changing evidence and starts after already completed route stops", () => {
    let state = scout();
    const id = state.activeId!;
    state = recordEvent(state, id, event("file-01", "old-session"));
    const { journey: _journey, stars, ...oldProfile } = beforePrizeReceipts(learner(state));
    delete oldProfile.history[0].diagnostic;
    expect(_journey.cursor).toBe(0);
    const oldState = { version: 3, revision: state.revision, activeId: id, profiles: [oldProfile] };
    const migrated = migrate(oldState);
    expect(stars.awards).not.toEqual([]);
    expect(migrated.profiles[0].stars).toEqual({ start: 1, awards: [] });
    expect(migrated.profiles[0].history).toEqual(oldProfile.history);
    expect(migrated.profiles[0].completed).toEqual(oldProfile.completed);
    expect(migrated.profiles[0].journey).toEqual({ cursor: 1, start: 1, outingProgress: 0, run: 0, classicThroughRun: 0 });
    expect(classicPositionFor(migrated.profiles[0])).toBe(1);
  });
  it("continues piece-by-piece after foundations and Vision, interleaving board revisits without gates", async () => {
    let state = migrate(classicStart);
    const id = state.activeId!;
    for (const topic of foundationTopics) for (const stop of topic.activities.slice(0, 2)) state = recordEvent(state, id, event(stop, "visit"));
    state = beginVision(state, id);
    for (const stop of visionRoundIds(0)) state = recordEvent(state, id, event(stop, "visit", { visionRoundId: learner(state).vision.round!.id }));
    for (const [index, m] of pieceTopics.flatMap(topic => topic.activities).entries()) {
      let next = recommend(learner(state), "visit");
      if (next.kind === "review") {
        state = recordEvent(state, id, event(next.mission.id, "visit"));
        next = recommend(learner(state), "visit");
      }
      expect(next).toMatchObject({ kind: "explore", mission: { id: m.id } });
      state = recordEvent(state, id, event(m.id, "visit"));
      if (index === 2) {
        await saveLearning(state);
        state = await loadLearning();
        expect(learner(state).completed["move-pawn-02"]).toBe("independent");
      }
    }
    expect(pieceTopics.map(topic => topic.piece)).toEqual(pieceTeachingOrder);
  });
});

describe("saved explorer compatibility", () => {
  it("restores a pre-stars pending badge and saves its award on the next completion", async () => {
    await seedProgress(pendingRookBadge);
    const loaded = await loadLearning();
    expect(learner(loaded).badges).toEqual([]);
    expect(learner(loaded).history).toEqual(pendingRookBadge.profiles[0].history);
    const backup = JSON.stringify({ format: "squarelark-backup", version: 1, state: pendingRookBadge });
    expect(importBackup(backup, loaded.revision)).toEqual(loaded);

    const promotion = event("notation-promotion-03", "promotion");
    const completed = recordEvent(loaded, loaded.activeId!, promotion);
    await saveLearning(completed);
    const saved = await loadLearning();
    expect(learner(saved).badges).toEqual([{
      id: "rook",
      evidence: pendingRookBadge.profiles[0].history.map(event => event.id),
      awardedAt: promotion.now!.toISOString(),
    }]);
    expect(learner(saved).history.at(-1)?.activityId).toBe("notation-promotion-03");
  });

  it.each(Object.entries(saves))("loads %s from IndexedDB and a backup, preserving both explorers through a rewrite", async (_, raw) => {
    await seedProgress(raw);
    const loaded = await loadLearning();
    expect(loaded).toMatchObject({ ...raw, version: 7, revision: "revision" in raw ? raw.revision : 0 });
    if (raw.version === 1) {
      for (const profile of loaded.profiles) {
        expect(profile).toMatchObject({ history: [], badges: [], milestones: [], adventure: null });
        expect(profile.pendingHelp).toEqual({});
      }
    }
    if (raw.version < 4) {
      const cursor = raw.version === 3 ? 4 : 0;
      expect(loaded.profiles[0].journey).toEqual({ cursor, start: cursor, outingProgress: 0, run: 0, classicThroughRun: 0 });
      expect(loaded.profiles[1].journey).toEqual({ cursor: 0, start: 0, outingProgress: 0, run: 0, classicThroughRun: 0 });
      expect(loaded.profiles.map(p => [p.notationStage, p.vision.showCoordinates])).toEqual([["basics", true], ["basics", true]]);
      if (raw.version === 3) expect(loaded.profiles[0].history.at(-1)?.vision?.mode).toBe("round");
    } else expect(loaded).toEqual({ ...raw, version: 7, profiles: raw.profiles.map(p => {
      if (!("journey" in p)) throw new Error("Missing saved journey");
      const firstSolve = p.history.find(event => event.outcome === "completed");
      return { ...p, journey: { ...p.journey, classicThroughRun: p.journey.run }, stars: { start: p.history.length, awards: [] },
        viewedPrizeIds: firstSolve ? [JSON.stringify([p.id, firstSolve.localDate, firstSolve.id])] : [] };
    }) });
    const backup = JSON.stringify({ format: "squarelark-backup", version: 1, state: raw });
    expect(importBackup(backup, 42)).toEqual({ ...loaded, revision: 42 });
    const restored = importBackup(exportBackup(loaded), loaded.revision);
    await saveLearning(restored);
    expect(await loadLearning()).toEqual({ ...loaded, revision: loaded.revision + 1 });
  });

  it("resumes a partial round as one journey stop without consuming daily progress or its hint", async () => {
    await seedProgress(saves.v4);
    let state = await loadLearning();
    const { adventure } = learner(state);
    for (const [i, square] of ["b4", "h8", "f2"].entries()) {
      const input = event(`vision-${square}`, "return", { visionRoundId: "markers" });
      if (i < 2) expect(() => recordEvent(state, "fern", { ...input, journeyPosition: 4 })).toThrow("journey has changed");
      else input.journeyPosition = 4;
      state = recordEvent(state, "fern", input);
      expect(learner(state).journey.cursor).toBe(i === 2 ? 5 : 4);
      expect(learner(state).vision.round?.cursor).toBe(i + 2);
      if (i === 0) expect(learner(state).history.at(-1)?.assistance).toBe("demonstrated");
    }
    expect(learner(state).pendingHelp).toEqual({ "piece-02": "hinted" });
    expect(learner(state).adventure).toEqual(adventure);
    const next = event("piece-02", "outing", { adventureId: "outing" });
    await saveLearning(recordEvent(state, "fern", next));
    const resumed = learner(await loadLearning());
    expect(resumed.pendingHelp).toEqual({});
    expect(resumed).toMatchObject({
      journey: { cursor: 5, outingProgress: 1 }, adventure: { cursor: 2 }, completed: { "piece-02": "hinted" },
    });
  });

  it("keeps completed route evidence on replay and ignores duplicate delivery from the previous run", async () => {
    await seedProgress(saves.v4);
    const state = await loadLearning();
    expect(classicStops.map(stop => stop.id)).toEqual(v4Route);
    const finished = state.profiles[1];
    expect(finished.journey.cursor).toBe(classicStops.length);
    const replay = replayJourney(state, finished.id);
    expect(() => recordEvent(replay, finished.id, event("file-01", "again", { journeyPosition: 0 }))).toThrow("journey has changed");
    const first = event("piece-04", "again", { journeyPosition: 0 });
    expect(recordEvent(replay, finished.id, { ...first, id: finished.history[0].id })).toEqual(replay);
    await saveLearning(recordEvent(replay, finished.id, first));
    const [other, resumed] = (await loadLearning()).profiles;
    expect(other).toEqual(state.profiles[0]);
    expect(resumed.journey).toEqual({ cursor: 1, start: 0, outingProgress: 1, run: 1, classicThroughRun: 0 });
    expect(resumed.history.slice(0, -1)).toEqual(finished.history);
    expect(resumed.history.at(-1)).toMatchObject({ id: first.id, journeyRun: 1, journeyPosition: 0 });
  });

  it("validates v5 replay and no-Daily diagnostics against their original route, including after another replay", () => {
    const state = migrate(saves.v5);
    const [fern, moss] = state.profiles;
    expect(fern.adventure).toBeNull();
    expect(stopsFor(fern.journey)[fern.journey.cursor].id).toBe("vision-round");
    expect(fern.history.slice(-2).map(e => e.diagnostic)).toEqual(["wrong-answer", "solved"]);
    expect(stopsFor(moss.journey)[moss.journey.cursor].id).toBe("rank-01");
    const continued = recordEvent(state, moss.id, event("rank-01", "classic", { journeyPosition: 1 }));
    const replay = replayJourney(continued, moss.id);
    const mixed = recordEvent(replay, moss.id, event("piece-04", "new", { journeyPosition: 0 }));
    const restored = importBackup(exportBackup(mixed), 10);
    expect(restored.profiles[0]).toEqual(fern);
    const { journey, history } = restored.profiles[1];
    expect(history.slice(0, -2)).toEqual(moss.history);
    expect(stopsFor(journey)[journey.cursor].id).toBe("move-pawn-01");
    for (const boundary of [0, 2, 3]) {
      journey.classicThroughRun = boundary;
      expect(() => validateState(restored)).toThrow(/journey/i);
    }
    const invalid = structuredClone(saves.v5);
    invalid.profiles[0].journey.cursor++;
    expect(() => migrate(invalid)).toThrow(/journey/i);
  });

  it("distinguishes repeated first-stop resets from unrelated edits across saves and backups", async () => {
    const start = scout(), id = start.activeId!;
    const reset = await saveLearning(resetProfile(start, id));
    expect(learner(reset).journey).not.toEqual(learner(start).journey);
    const renamed = renameProfile(await loadLearning(), id, "Fern", "frog");
    const restored = importBackup(exportBackup(renamed), renamed.revision);
    expect(learner(restored).journey).toEqual(learner(reset).journey);
    const again = resetProfile(restored, id);
    expect(learner(again).journey).not.toEqual(learner(reset).journey);
    expect(learner(again).journey).toMatchObject({ run: 0, cursor: 0 });
  });

  it("#119 AC-03: round-trips a per-explorer board theme as a play setting, not learning progress", async () => {
    await seedProgress(saves.v4);
    const original = await loadLearning();
    const [fern, moss] = original.profiles;
    expect(fern.boardTheme).toBeUndefined();
    const saved = await saveLearning({ ...original, profiles: [{ ...fern, boardTheme: "orchard" }, moss] });
    const restored = importBackup(exportBackup(await loadLearning()), saved.revision);
    expect(restored.profiles).toEqual([{ ...fern, boardTheme: "orchard" }, moss]);
    const reset = await saveLearning(resetProfile(restored, fern.id));
    expect(learner(reset)).toMatchObject({ history: [], boardTheme: "orchard" });
    expect(reset.profiles[1]).toEqual(moss);
    expect(() => validateState({ ...saved, profiles: [{ ...fern, boardTheme: "unknown" }, moss] })).toThrow();
  });

  it("keeps pause and reset local to the selected legacy explorer", async () => {
    await seedProgress(saves.v3);
    const state = await loadLearning();
    expect(() => recordEvent(state, "moss", event("piece-03"))).toThrow("paused");
    expect(() => beginVision(state, "moss")).toThrow("paused");
    expect(() => retainHelp(state, "moss", "piece-03", "hinted")).toThrow("paused");
    const updated = recordEvent(state, "fern", event("piece-03"));
    await saveLearning(resetProfile(updated, "moss"));
    const [fern, moss] = (await loadLearning()).profiles;
    expect(fern).toEqual(updated.profiles[0]);
    expect(moss.completed).toEqual({});
    expect(moss).toMatchObject({ settings: { paused: true, sessionLength: 5 }, history: [], milestones: [] });
    await saveLearning(deleteProfile(await loadLearning(), "moss"));
    expect((await loadLearning()).profiles).toEqual([fern]);
  });

  it("checks positions, runs, ordered round evidence and cursor even without a Daily adventure", async () => {
    await seedProgress(saves.replayed);
    const state = await loadLearning();
    expect(learner(state).adventure).toBeNull();
    const reject = (change: (profile: ReturnType<typeof learner>) => void) => {
      const invalid = structuredClone(state);
      change(learner(invalid));
      const backup = JSON.stringify({ format: "squarelark-backup", version: 1, state: invalid });
      expect(() => importBackup(backup, state.revision)).toThrow(/journey/i);
    };
    reject(p => { p.journey.cursor = classicStops.length + 1; });
    reject(p => { p.journey.cursor++; });
    reject(p => { p.journey.start = p.journey.cursor; });
    reject(p => { p.history.at(-1)!.journeyPosition = 1; });
    reject(p => { p.history.at(-1)!.journeyRun = 2; });
    reject(p => { delete p.history.at(-1)!.journeyRun; });
    reject(p => { p.history.at(-1)!.outcome = "practice"; });
    reject(p => { p.history.push({ ...p.history.at(-1)!, id: "repeat" }); });
    reject(p => { [p.history[4], p.history[5]] = [p.history[5], p.history[4]]; });
    const invalid = structuredClone(state);
    learner(invalid).history.pop();
    await expect(saveLearning(invalid)).rejects.toThrow("Journey cursor");
    expect(await loadLearning()).toEqual(state);
    const empty = scout();
    learner(empty).journey = { start: 1, cursor: 1, run: 0, outingProgress: 0 };
    expect(() => validateState(empty)).toThrow("Invalid journey cursor");
  });

  it("rejects changed historical skills before replacing either explorer", async () => {
    await seedProgress(saves.v4);
    const altered = structuredClone(saves.v2);
    altered.profiles[0].history[0].skills = ["rook"];
    const backup = JSON.stringify({ format: "squarelark-backup", version: 1, state: altered });
    expect(() => importBackup(backup, saves.v4.revision)).toThrow("Unknown skill evidence");
    expect(await loadLearning()).toEqual(migrate(saves.v4));
  });

  it("rolls back a failed write and retries once without losing help or accepting a stale replacement", async () => {
    await seedProgress(saves.v4);
    const state = await loadLearning();
    const input = event("piece-02", "outing", { adventureId: "outing" });
    const next = recordEvent(state, "fern", input);
    const put = vi.spyOn(IDBObjectStore.prototype, "put").mockImplementationOnce(() => {
      throw new DOMException("Storage full", "QuotaExceededError");
    });
    try {
      await expect(saveLearning(next)).rejects.toMatchObject({ name: "QuotaExceededError" });
    } finally { put.mockRestore(); }
    expect(await loadLearning()).toEqual(state);
    const committed = await saveLearning(next);
    expect(recordEvent(committed, "fern", input)).toEqual(committed);
    await expect(saveLearning(resetProfile(state, "fern"))).rejects.toThrow("Another tab");
    expect(await loadLearning()).toEqual({ ...next, revision: state.revision + 1 });
  });
});

describe("storage, migration and backups", () => {
  it("SQ-13 AC-02: discards pre-restore puzzle actions even when the backup pins the same board", async () => {
    const state = scout();
    const id = state.activeId!;
    const day = "2028-02-28";
    const seeded = createProfile(resetProfile(state, id), "Fern", "fox");
    const before = await saveLearning(ensureDailyPuzzles({ ...seeded, activeId: id }, id, day));
    const backup = exportBackup(before);
    const profile = learner(before);
    const puzzle = { day, position: 0 } as const;
    const activityId = profile.puzzles![day].steps[0].activityId;
    const pending = event(activityId, "old-tab", { puzzle, puzzleResetId: profile.journey.resetId });
    const later = await saveLearning(recordEvent(before, id, { ...pending, id: "another-answer" }));
    const preview = importBackup(backup, later.revision);
    expect(preview).toEqual({ ...before, revision: later.revision });
    expect(await loadLearning()).toEqual(later);

    await saveLearning(preview, { replaceProfiles: true });
    const latest = await loadLearning();
    expect(() => recordEvent(latest, id, pending)).toThrow("This set has changed");
    expect(() => retainHelp(latest, id, activityId, "hinted", { ...puzzle, resetId: pending.puzzleResetId }))
      .toThrow("This set has changed");
    const markers = latest.profiles.map(p => p.journey.resetId);
    expect(new Set(markers).size).toBe(2);
    expect(latest).toEqual({
      ...preview, revision: later.revision + 1,
      profiles: preview.profiles.map((p, index) => {
        expect(markers[index]).toBeDefined();
        expect(markers[index]).not.toBe(p.journey.resetId);
        return { ...p, journey: { ...p.journey, resetId: markers[index] } };
      }),
    });
    const resumed = await saveLearning(recordEvent(latest, id, {
      ...pending, id: "fresh-answer", puzzleResetId: learner(latest).journey.resetId,
    }));
    expect(learner(resumed).puzzles![day].solvedEventIds).toEqual(["fresh-answer"]);
  });

  it("round-trips Unicode backups at the byte limit and rejects larger exports and imports without changing state", () => {
    let state = scout();
    state = renameProfile(state, state.activeId!, "Zoë 🦉", "owl");
    state = recordEvent(state, state.activeId!, event("knight-01"));
    const entry = learner(state).history[0];
    entry.title = "🦉";
    const bytes = (text: string) => new TextEncoder().encode(text).byteLength;
    entry.title += "x".repeat(10_000_000 - bytes(exportBackup(state)));
    const backup = exportBackup(state);
    expect(bytes(backup)).toBe(10_000_000);
    expect(importBackup(backup, state.revision)).toEqual(state);
    entry.title += "é";
    const tooLarge = JSON.stringify({ format: "squarelark-backup", version: 1, state }, null, 2);
    expect(tooLarge.length).toBeLessThan(10_000_000);
    expect(() => exportBackup(state)).toThrow("10 MB");
    expect(() => importBackup(tooLarge, state.revision)).toThrow("10 MB");
    expect(learner(state).history).toHaveLength(1);
    expect(entry.title.endsWith("é")).toBe(true);
  });
  it("preserves old keepsakes without fabricating historical evidence and rejects unsupported data", () => {
    const old = { version: 1, activeId: "one", profiles: [{ id: "one", name: "Scout", avatar: "owl", completed: { "knight-01": "hinted" } }] };
    const migrated = migrate(old);
    expect(migrated.profiles[0].completed).toEqual(old.profiles[0].completed);
    expect(migrated.profiles[0].history).toEqual([]);
    expect(migrated.profiles[0].badges).toEqual([]);
    expect(() => migrate({ ...old, activeId: "missing" })).toThrow("Invalid profile");
    expect(() => migrate({ ...old, version: 99 })).toThrow();
    expect(() => importBackup('{"format":"squarelark-backup","version":99}', 0)).toThrow();
  });
  it("atomically rejects stale tabs without replacing saved progress, and imports only validated replacement data", async () => {
    const saved = await saveLearning(scout());
    const otherTab = await loadLearning();
    const updated = await saveLearning(recordEvent(saved, saved.activeId!, event("knight-01")));
    await expect(saveLearning(renameProfile(otherTab, otherTab.activeId!, "Stale", "fox"))).rejects.toThrow("Another tab");
    expect(await loadLearning()).toEqual(updated);
    const backup = exportBackup(updated);
    const restored = importBackup(backup, updated.revision);
    expect(await saveLearning(restored)).toEqual({ ...updated, revision: updated.revision + 1 });
    expect(() => importBackup(backup.replace('"activityId": "knight-01"', '"activityId": "unknown"'), 0)).toThrow("Unknown activity");
    expect(() => importBackup("x".repeat(10_000_001), 0)).toThrow("10 MB");
    expect((await loadLearning()).profiles[0].history).toHaveLength(1);
  });
});
