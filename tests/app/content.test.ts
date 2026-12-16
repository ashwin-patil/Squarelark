import { describe, expect, it } from "vitest";
import { activities, canJump, isDark, squares, validateActivities } from "../../src/game";
import { catalog, dailyCatalog, isGuided, missionById, missionSkills, validateCatalog, type Mission } from "../../src/engine";
import { originalDaily, originalWorlds, recognition } from "../fixtures/curriculum";

function checkWorlds(input: Mission[]) {
  const byId = new Map(validateCatalog(input).map(mission => [mission.id, mission]));
  for (const { id, skill, guided } of originalWorlds) {
    const mission = byId.get(id);
    if (!mission) throw new Error(`Missing activity: ${id}`);
    expect(missionSkills(mission), id).toEqual([skill]);
    expect(isGuided(mission), id).toBe(guided);
  }
}

describe("published activity identities", () => {
  it("preserves each world ID, skill, guidance and recognition answer, keeping Daily separate", () => {
    checkWorlds(catalog);
    for (const m of catalog) expect(missionById(m.id)).toEqual(m);
    expect(dailyCatalog.map(m => m.id).sort()).toEqual(originalDaily.map(m => m.id).sort());
    recognition.forEach((answer, i) => expect(missionById(`piece-0${i + 1}`)).toMatchObject({ kind: "piece", answer }));
  });

  it("allows a new solvable board but not a same-size substitution, duplicate or impossible addition", () => {
    const extra: Mission = {
      id: "extra-jump", kind: "knight", title: "Corner jump", introduction: "Jump once.",
      instruction: "Capture the pawn.", hint: "Two up and one left.", from: "h1",
      pieces: [{ square: "h1", color: "white", type: "knight" }, { square: "g3", color: "black", type: "pawn" }],
      targets: ["g3"], capture: true, maxMoves: 1,
    };
    checkWorlds([...catalog, extra]);
    expect(() => checkWorlds([...catalog.filter(m => m.id !== "knight-08"), extra])).toThrow("Missing activity: knight-08");
    expect(() => checkWorlds([extra, extra, ...catalog])).toThrow("Duplicate activity: extra-jump");
    const unreachable = { ...extra, from: "h8", pieces: [{ ...extra.pieces[0], square: "h8" }, extra.pieces[1]] };
    expect(() => checkWorlds([unreachable, ...catalog])).toThrow("Unsolvable activity: extra-jump");
  });
});

describe("first adventure content", () => {
  it("introduces recognition and coordinates before at least six valid knight activities", () => {
    expect(activities.slice(0, 2).map(({ kind }) => kind)).toEqual(["piece", "coordinate"]);
    expect(activities.filter(({ kind }) => kind === "knight").length).toBeGreaterThanOrEqual(6);
  });

  it("rejects an unreachable objective, extra valid answer, overlap, and duplicate identity", () => {
    const knight = activities.find((mission) => mission.kind === "knight")!;
    expect(() => validateActivities([{ ...knight, target: "h8" }])).toThrow("one reachable pawn");
    expect(() => validateActivities([{ ...knight, decoys: ["c6"] }])).toThrow("one reachable pawn");
    expect(() => validateActivities([{ ...knight, decoys: [knight.from] }])).toThrow("overlapping");
    expect(() => validateActivities([knight, knight])).toThrow("Duplicate activity");
  });

  it("rejects a missing piece choice and invalid coordinates", () => {
    expect(() => validateActivities([{ ...activities[0], choices: ["king", "queen"] }])).toThrow("Invalid piece choices");
    expect(() => validateActivities([{ ...activities[1], target: "j4" }])).toThrow();
  });

  it("orients the board for White and finds the only two legal jumps from a corner", () => {
    expect(new Set(squares).size).toBe(64);
    expect([squares[0], squares[7], squares[56], squares[63]]).toEqual(["a8", "h8", "a1", "h1"]);
    expect([isDark("a8"), isDark("h8"), isDark("a1"), isDark("h1")]).toEqual([false, true, true, false]);
    expect(squares.filter((target) => canJump("a1", target))).toEqual(["b3", "c2"]);
  });
});
