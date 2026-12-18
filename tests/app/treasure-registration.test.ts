import { describe, expect, it } from "vitest";
import { buildCurriculum, curriculum, curriculumPlan } from "../../src/curriculumMap";
import { dailyPuzzleCatalog } from "../../src/dailyPuzzles";
import { dailyCatalog, isGuided, missionById, playableWorld, registeredMissions } from "../../src/engine";
import { journeyStops } from "../../src/journey";
import { planPractice, practiceCheckpoint, practiceSkills } from "../../src/practice";
import { treasureCatalog } from "../../src/treasureTraders";
import { explorer, visit } from "../fixtures/recall";

const ref = (activityId: string) => ({ activityId, contentVersion: 1 });
const ids = treasureCatalog.map(({ id }) => id);

describe("Treasure Traders registration", () => {
  it("maps the complete pack once to the existing Treasure world without changing Journey", () => {
    expect(registeredMissions.filter(mission => ids.includes(mission.id)).map(({ id }) => id)).toEqual(ids);
    expect(playableWorld("treasure").stagedActivities.map(({ id }) => id)).toEqual(ids);
    expect(journeyStops.some(stop => ids.includes(stop.id))).toBe(false);
    for (const id of ids) {
      expect(curriculum.lookup(ref(id))).toMatchObject({ worldId: "treasure", mode: "staged" });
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
    for (const mission of playableWorld("treasure").stagedActivities) {
      expect(isGuided(mission), mission.id).toBe(curriculum.lookup(ref(mission.id)).variant.kind === "guided");
    }
    const invalid = structuredClone(curriculumPlan);
    invalid.find(concept => concept.id === "treasure.piece-value")!.exercises[0].variant = { kind: "example" };
    expect(() => buildCurriculum(invalid)).toThrow("Guidance mismatch: treasure-match-pawn");
  });

  it("keeps registered, unplayable lessons out of world launch, Practice and both Daily pools", () => {
    expect(() => curriculum.lookup(ref(ids[0]))).not.toThrow();
    const practice = planPractice(explorer().profiles[0], visit, "big", { kind: "world", id: "treasure" });
    expect(practice.activityIds.length).toBeGreaterThan(0);
    expect(practiceSkills.some(({ id }) => id.startsWith("treasure."))).toBe(false);
    for (const id of ids) {
      expect(() => missionById(id)).toThrow("Unknown activity");
      expect(playableWorld("treasure").activities.some(mission => mission.id === id)).toBe(false);
      expect(practice.activityIds).not.toContain(id);
      expect(dailyCatalog.some(mission => mission.id === id)).toBe(false);
      expect(dailyPuzzleCatalog.some(mission => mission.id === id)).toBe(false);
    }
    expect(practiceCheckpoint.safeParse({
      id: "00000000-0000-4000-8000-000000000001",
      activityIds: ["treasure-match-rook"],
      completedEventIds: [],
    }).success).toBe(false);
  });
});
