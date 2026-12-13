import { describe, expect, it } from "vitest";
import { actions, attacks, catalog, exactTargets, initialPosition, legalMoves, missionById, opponent, play, solution, step, targetSquares, validateCatalog, type Mission, type Piece } from "../../src/engine";

describe("the published curriculum", () => {
  it("validates exactly 50 activities and every bounded route against its actual objective", () => {
    expect(validateCatalog(catalog)).toHaveLength(50);
    expect(Object.fromEntries(["piece", "coordinate", "knight", "rook", "bishop", "danger", "fork", "pawn"].map(k => [k, catalog.filter(m => m.kind === k).length])))
      .toEqual({ piece: 6, coordinate: 6, knight: 8, rook: 6, bishop: 6, danger: 6, fork: 6, pawn: 6 });
    for (const m of catalog.filter(m => "pieces" in m && m.kind !== "danger")) {
      const route = solution(m);
      expect(route, m.id).not.toBeNull();
      let position = initialPosition(m);
      for (const move of route!) position = play(m, position, move);
      expect(position.result, m.id).toBe("won");
    }
  });
  it("rejects overlapping, mismatched and impossible objectives", () => {
    const knight = missionById("knight-01");
    if (knight.kind !== "knight") throw new Error("Fixture must be a knight.");
    expect(() => validateCatalog([{ ...knight, pieces: [...knight.pieces, knight.pieces[0]] }])).toThrow("Overlapping");
    expect(() => validateCatalog([{ ...knight, targets: ["h8"] }])).toThrow("Invalid goals");
    expect(() => validateCatalog([{ ...knight, from: "e6" }])).toThrow("Missing learner");
    const impossible = { ...knight, targets: ["f4"] };
    expect(() => validateCatalog([impossible])).toThrow("Unsolvable");
    expect(() => validateCatalog([knight, knight])).toThrow("Duplicate");
  });
  it("computes exact foundation and danger sets without accepting partial or extra answers", () => {
    expect(targetSquares(missionById("square-02"))).toEqual(["a1", "b2"]);
    expect(targetSquares(missionById("square-06"))).toEqual(["h1", "g2"]);
    expect(targetSquares(missionById("square-03"))).toEqual(["b1", "b2", "b3", "b4", "b5", "b6", "b7", "b8"]);
    expect(targetSquares(missionById("danger-04"))).toEqual(["a5", "d8"]);
    expect(targetSquares(missionById("danger-05"))).toEqual(["d4", "f4"]);
    expect(exactTargets(missionById("danger-05"), ["d4", "f4"])).toBe(true);
    expect(exactTargets(missionById("danger-05"), ["d4"])).toBe(false);
    expect(exactTargets(missionById("danger-05"), ["d4", "f4", "e4"])).toBe(false);
    expect(exactTargets(missionById("danger-05"), ["d4", "d4"])).toBe(false);
  });
});

describe("mini-game rules, not standard check/mate", () => {
  it("blocks sliding rays at either color, allows the first enemy capture, and never allows diagonal rook motion", () => {
    const rook: Piece = { square: "d4", type: "rook", color: "white" };
    const pieces: Piece[] = [rook, { square: "d6", type: "pawn", color: "white" }, { square: "g4", type: "pawn", color: "black" }];
    const moves = legalMoves(rook, pieces);
    expect(moves).toContain("d5");
    expect(moves).toContain("g4");
    for (const invalid of ["d6", "d7", "h4", "e5", "d4"]) expect(moves).not.toContain(invalid);
    const bishop: Piece = { square: "c1", type: "bishop", color: "white" };
    expect(legalMoves(bishop, [bishop, { square: "e3", type: "pawn", color: "black" }])).toContain("e3");
    expect(legalMoves(bishop, [bishop, { square: "e3", type: "pawn", color: "black" }])).not.toContain("f4");
    expect(attacks({ square: "e5", type: "pawn", color: "black" }, "d4", [])).toBe(true);
    expect(attacks({ square: "e5", type: "pawn", color: "black" }, "e4", [])).toBe(false);
  });
  it("jumps blockers, accumulates capture objectives, and treats exhausted moves as retry rather than victory", () => {
    const m = missionById("knight-07");
    let p = initialPosition(m);
    expect(() => play(m, p, { from: "a1", to: "a3" })).toThrow("not allowed");
    p = play(m, p, { to: "c2", from: "a1" });
    expect(p.remaining).toEqual(["d4"]);
    expect(p.result).toBe("playing");
    expect(p.pieces.filter(p => p.color === "black")).toHaveLength(1);
    expect(play(m, p, { from: "c2", to: "d4" }).result).toBe("won");
    expect(play(m, p, { from: "c2", to: "a1" }).result).toBe("lost");
    const jump = missionById("knight-04");
    expect(play(jump, initialPosition(jump), { from: "c3", to: "e4" }).result).toBe("won");
  });
  it("accepts both distinct valid fork destinations rather than one answer string", () => {
    const fixture: Mission = {
      id: "two-forks", kind: "fork", title: "Two forks", introduction: "Try either route.", instruction: "Fork two pieces.", hint: "Look both ways.",
      from: "d4", pieces: [
        { square: "d4", type: "knight", color: "white" },
        { square: "c5", type: "rook", color: "black" }, { square: "g5", type: "rook", color: "black" },
        { square: "a5", type: "bishop", color: "black" }, { square: "e5", type: "bishop", color: "black" },
      ],
    };
    expect(play(fixture, initialPosition(fixture), { from: "d4", to: "e6" }).result).toBe("won");
    expect(play(fixture, initialPosition(fixture), { from: "d4", to: "c6" }).result).toBe("won");
  });
  it("enforces pawn double-step blockers, captures, promotion, deterministic replies and forced passes", () => {
    const pawn: Piece = { square: "c2", type: "pawn", color: "white" };
    expect(legalMoves(pawn, [pawn])).toEqual(["c4", "c3"]);
    expect(legalMoves(pawn, [pawn, { square: "c3", type: "pawn", color: "black" }])).toEqual([]);
    expect(legalMoves(pawn, [pawn, { square: "d3", type: "pawn", color: "black" }])).toContain("d3");
    const race = missionById("pawn-01");
    let p = initialPosition(race);
    expect(() => step(race, p, { pass: true })).toThrow();
    p = step(race, p, { from: "a6", to: "a7" });
    expect(opponent(race, p)).toEqual({ from: "h5", to: "h4" });
    expect(opponent(race, p)).toEqual(opponent(race, p));
    p = step(race, p, opponent(race, p));
    expect(step(race, p, { from: "a7", to: "a8" }).result).toBe("won");
    if (race.kind !== "pawn") throw new Error("Fixture must be pawn.");
    const blocked: Mission = { ...race, pieces: [{ square: "a4", type: "pawn", color: "white" }, { square: "a5", type: "pawn", color: "black" }] };
    expect(actions(blocked, initialPosition(blocked))).toEqual([{ pass: true }]);
    expect(play(blocked, initialPosition(blocked), { pass: true }).result).toBe("draw");
    const capped = { ...race, maxTurns: 2 };
    expect(play(capped, initialPosition(capped), { from: "a6", to: "a7" }).result).toBe("draw");
    const losing = { ...race, pieces: [{ square: "a2", type: "pawn", color: "white" }, { square: "h2", type: "pawn", color: "black" }] } satisfies Mission;
    expect(play(losing, initialPosition(losing), { from: "a2", to: "a3" }).result).toBe("lost");
  });
});
