import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it } from "vitest";
import { beginVision, continueJourney, createProfile, deleteProfile, emptyState, ensureAdventure, exportBackup, finishJourneyOuting, importBackup, introduce, loadLearning, migrate, practice, recordEvent, renameProfile, replayJourney, resetProfile, retainHelp, saveLearning, setNotationStage, setVisionCoordinates, setVisionOrientation, validateState, weekKey, type LearningState, type RecordInput } from "../../src/learning";
import { catalog, dailyKinds, kinds, missionById, movementActivities, pieceTeachingOrder, skills, visionRoundIds, worldDefinitions } from "../../src/engine";
import { foundationTopics, pieceTopics, recommend } from "../../src/curriculum";
import { isVisionJourneyStop, journeyPositionFor, journeyStops, journeyWorld } from "../../src/journey";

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
    for (const m of catalog) state = recordEvent(state, id, event(m.id, "assisted", { assistance: "demonstrated" }));
    expect(learner(state).badges).toEqual([]);
    for (const [index, m] of catalog.entries()) state = recordEvent(state, id, event(m.id, index % 2 ? "independent-one" : "independent-two"));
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
      state = recordEvent(state, id, event("piece-01", "visit", { outcome: "practice", assistance: "demonstrated", now: new Date(`${day}T12:00:00`) }));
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

describe("daily adventures", () => {
  it("does not treat practice leading to a completed route as frustration, but counts later attempts", () => {
    let state = scout();
    const id = state.activeId!;
    state = introduce(state, id, [...kinds]);
    for (const mission of catalog.filter(m => !["knight-08", "rook-06"].includes(m.id))) {
      for (let move = 0; move < 4; move++) state = recordEvent(state, id, event(mission.id, "earlier", { outcome: "practice" }));
    }
    for (let move = 0; move < 3; move++) state = recordEvent(state, id, event("knight-08", "successful-route", { outcome: "practice" }));
    state = recordEvent(state, id, event("knight-08", "successful-route"));
    state = recordEvent(state, id, event("rook-06", "unfinished-route", { outcome: "practice" }));
    const stops = learner(ensureAdventure(state, id, "2026-12-14")).adventure!.missionIds;
    expect(stops.slice(0, 2)).toEqual(["knight-08", "rook-06"]);
    for (let move = 0; move < 2; move++) state = recordEvent(state, id, event("knight-08", "later-attempt", { outcome: "practice" }));
    const later = learner(ensureAdventure(state, id, "2026-12-14")).adventure!.missionIds;
    expect(later.slice(0, 2)).toEqual(["rook-06", "knight-08"]);
  });
  it("persists four/five stops, at most one new activity skill, natural finish and date-boundary resume", () => {
    let state = scout();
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
    state = recordEvent(state, state.activeId!, event(daily.missionIds[0], daily.id, { adventureId: daily.id, outcome: "practice" }));
    expect(learner(state).adventure!.cursor).toBe(0);
    state.profiles[0].settings.paused = true;
    expect(() => recordEvent(state, state.activeId!, event(daily.missionIds[0]))).toThrow("paused");
  });
});

describe("foundation and vision progress", () => {
  it("recommends board practice first and a less familiar revisit after other practice or a later visit", () => {
    let state = scout();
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
    const { vision, notationStage, journey: _journey, ...legacy } = learner(state);
    expect(_journey.cursor).toBe(0);
    const old = structuredClone(legacy);
    old.history[0].assistance = "independent";
    old.completed["square-01"] = "independent";
    const oldBadge = { id: "board", evidence: old.history.map(e => e.id), awardedAt: old.history[2].timestamp };
    old.badges.push(oldBadge);
    const loaded = migrate({ version: 2, revision: 1, activeId: id, profiles: [old] });
    expect(learner(loaded)).toEqual({ ...old, vision, notationStage, journey: { cursor: 0, start: 0, outingProgress: 0, run: 0 } });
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
  it("defines one ordered, open route through all six worlds and the existing activity types", () => {
    const ids = journeyStops.filter(stop => !isVisionJourneyStop(stop)).map(stop => stop.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids.every(id => missionById(id).id === id)).toBe(true);
    expect(journeyStops.some(isVisionJourneyStop)).toBe(true);
    expect([...new Set(journeyStops.map(journeyWorld))]).toEqual(worldDefinitions.map(world => world.name));
    expect(journeyStops[0]).toMatchObject({ id: "file-01", title: "Follow the lanterns" });
    expect(journeyStops.some(stop => !isVisionJourneyStop(stop) && stop.kind === "notation")).toBe(true);
    expect(journeyStops.some(stop => !isVisionJourneyStop(stop) && stop.kind === "movement")).toBe(true);
    expect(journeyStops.some(stop => !isVisionJourneyStop(stop) && stop.kind === "interaction")).toBe(true);
    expect(journeyStops.some(stop => !isVisionJourneyStop(stop) && stop.kind === "tactic")).toBe(true);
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
    state = recordEvent(state, id, event(journeyStops[0].id, "old-session"));
    const { journey: _journey, ...oldProfile } = learner(state);
    expect(_journey.cursor).toBe(0);
    const oldState = { version: 3, revision: state.revision, activeId: id, profiles: [oldProfile] };
    const migrated = migrate(oldState);
    expect(migrated.profiles[0].history).toEqual(oldProfile.history);
    expect(migrated.profiles[0].completed).toEqual(oldProfile.completed);
    expect(migrated.profiles[0].journey).toEqual({ cursor: 1, start: 1, outingProgress: 0, run: 0 });
    expect(journeyPositionFor(migrated.profiles[0])).toBe(1);
  });
  it("continues piece-by-piece after foundations and Vision, interleaving board revisits without gates", async () => {
    let state = scout();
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

describe("storage, migration and backups", () => {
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
