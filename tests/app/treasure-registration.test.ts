import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { Worlds } from "../../src/components/ExplorerPages";
import { buildCurriculum, curriculum, curriculumPlan } from "../../src/curriculumMap";
import { dailyPuzzleCatalog } from "../../src/dailyPuzzles";
import { dailyCatalog, isGuided, missionById, playableWorld, registeredMissions } from "../../src/engine";
import { classicStops, journeyStops } from "../../src/journey";
import { exportBackup, importBackup, recordEvent, retainHelp } from "../../src/learning";
import { planPractice, practiceCheckpoint, practiceSkills } from "../../src/practice";
import { recallFor } from "../../src/recall";
import { treasureAttempt } from "../../src/treasurePlay";
import { treasureCatalog } from "../../src/treasureTraders";
import { explorer, play, returning, visit } from "../fixtures/recall";

const ref = (activityId: string) => ({ activityId, contentVersion: 1 });
const ids = treasureCatalog.map(({ id }) => id);

describe("Treasure Traders registration", () => {
  it("maps the complete pack once to the existing Treasure world without changing Journey", () => {
    expect(registeredMissions.filter(mission => ids.includes(mission.id)).map(({ id }) => id)).toEqual(ids);
    expect(playableWorld("treasure").activities.filter(mission => ids.includes(mission.id)).map(({ id }) => id)).toEqual(ids);
    expect([...journeyStops, ...classicStops].some(stop => ids.includes(stop.id))).toBe(false);
    const markup = renderToStaticMarkup(createElement(Worlds, {
      profile: explorer().profiles[0], world: "Treasure Traders", onAdventure: () => undefined,
      onWorld: () => undefined, onStart: () => undefined, onVision: () => undefined, onNotation: () => undefined,
    }));
    for (const id of ids) {
      expect(curriculum.lookup(ref(id))).toMatchObject({ worldId: "treasure", mode: "world" });
      expect(markup.replaceAll("&#x27;", "'")).toContain(`<strong>${missionById(id).title}</strong>`);
    }
    expect(curriculum.forConcept("treasure.piece-value")).toHaveLength(7);
    expect(curriculum.forConcept("treasure.safe-capture")).toHaveLength(4);
    expect(curriculum.forConcept("treasure.exchange")).toHaveLength(7);
  });

  it("distinguishes authored guidance and board side from independent evidence", () => {
    expect(() => curriculum.lookup(ref("treasure-match-pawn"))).not.toThrow();
    expect(curriculum.lookup(ref("treasure-match-pawn"))).toMatchObject({
      side: "none", stage: "introduce", variant: { kind: "guided" },
    });
    expect(curriculum.lookup(ref("treasure-match-rook"))).toMatchObject({
      side: "none", stage: "practice", variant: { kind: "example" },
    });
    expect(curriculum.lookup(ref("treasure-free-pinned"))).toMatchObject({
      side: "white", stage: "introduce", variant: { kind: "guided" },
    });
    expect(curriculum.lookup(ref("treasure-free-black"))).toMatchObject({
      side: "black", stage: "apply", variant: { kind: "example" },
    });
    for (const mission of ids.map(missionById)) {
      expect(isGuided(mission), mission.id).toBe(curriculum.lookup(ref(mission.id)).variant.kind === "guided");
    }
    const invalid = structuredClone(curriculumPlan);
    invalid.find(concept => concept.id === "treasure.piece-value")!.exercises[0].variant = { kind: "example" };
    expect(() => buildCurriculum(invalid)).toThrow("Guidance mismatch: treasure-match-pawn");
  });

  it("offers a Treasure skill in Practice and recall but does not change either Daily pool", () => {
    expect(practiceSkills.some(({ id }) => id === "treasure.safe-capture")).toBe(true);
    const practice = planPractice(explorer().profiles[0], visit, "big", { kind: "skill", id: "treasure.safe-capture" });
    expect(practice.activityIds.toSorted()).toEqual(["treasure-free-black", "treasure-free-blocked", "treasure-free-choices", "treasure-free-pinned"]);
    for (const id of ids) {
      expect(dailyCatalog.some(mission => mission.id === id)).toBe(false);
      expect(dailyPuzzleCatalog.some(mission => mission.id === id)).toBe(false);
    }
    expect(practiceCheckpoint.safeParse({
      id: "00000000-0000-4000-8000-000000000001",
      activityIds: ["treasure-match-rook"],
      completedEventIds: [],
    }).success).toBe(true);
    const coached = play(explorer(), "treasure-free-blocked");
    const { concepts, queue } = recallFor(coached.profiles[0], returning);
    expect(concepts[0]).toMatchObject({ conceptId: "treasure.safe-capture", level: "Learning" });
    expect(queue[0]).toMatchObject({ activityId: "treasure-free-black" });
  });

  it("persists support over a reload and retry, distinguishes independent practice, and avoids duplicate rewards", () => {
    const card = treasureCatalog.find(example => example.id === "treasure-free-choices")!;
    let state = explorer();
    const profileId = state.activeId!;
    const roundTrip = () => importBackup(exportBackup(state), state.revision);
    state = play(state, "treasure-match-pawn");
    state = retainHelp(state, profileId, card.id, "hinted");
    state = roundTrip();
    expect(state.profiles[0].pendingHelp[card.id]).toBe("hinted");
    expect(() => play(state, card.id, visit, { outcome: "illegal-move" })).toThrow("Invalid attempt diagnostic");
    state = play(state, card.id, visit, treasureAttempt(card, "f3h4", "independent"));
    expect(state.profiles[0].pendingHelp[card.id]).toBe("hinted");
    const attempt = {
      ...treasureAttempt(card, "a2a5", "independent"),
      id: "retry-receipt", activityId: card.id, sessionId: visit.sessionId,
      now: new Date(`${visit.today}T12:00:00`),
    };
    state = recordEvent(state, profileId, attempt);
    const afterRetry = recordEvent(state, profileId, attempt);
    expect(afterRetry.profiles[0].history).toEqual(state.profiles[0].history);
    state = play(state, card.id, returning, treasureAttempt(card, "f3e5", "independent"));
    state = play(state, card.id, returning, treasureAttempt(card, "a2a5", "independent"));
    const [profile] = roundTrip().profiles;
    expect(profile.pendingHelp[card.id]).toBeUndefined();
    expect(profile.history.map(({ diagnostic, assistance }) => [diagnostic, assistance])).toEqual([
      ["solved", "demonstrated"], ["wrong-answer", "hinted"], ["solved", "hinted"],
      ["solved", "independent"], ["solved", "independent"],
    ]);
    expect(profile.badges).toEqual([]);
    expect(profile.stars.awards.filter(award => award.subject === `${card.id}@1`).map(award => award.reason)).toEqual([
      "completion", "independent",
    ]);
  });
});
