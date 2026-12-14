import { describe, expect, it } from "vitest";
import { actions, attacks, catalog, exactTargets, initialPosition, legalMoves, missionById, opponent, play, solution, step, targetSquares, validateCatalog, visionCatalog, visionRoundIds, worldDefinitions, worldFor, type Mission, type Piece } from "../../src/engine";
import { foundationTopics } from "../../src/curriculum";
import { boardSquares } from "../../src/game";

describe("the published curriculum", () => {
  it("organizes every existing activity into the open Foundation, piece, interaction and tactics worlds", () => {
    expect(worldDefinitions.map(world => world.name)).toEqual([
      "Foundation garden", "Piece Parade", "Movement Forest", "Pawn Paths", "Interactions Garden", "Tactics Trail",
    ]);
    expect(worldDefinitions.flatMap(world => world.kinds).toSorted()).toEqual([
      "bishop", "coordinate", "danger", "fork", "knight", "pawn", "piece", "rook",
    ]);
    expect(Object.fromEntries(worldDefinitions.map(world => [world.name, world.kinds]))).toEqual({
      "Foundation garden": ["coordinate"],
      "Piece Parade": ["piece"],
      "Movement Forest": ["knight", "rook", "bishop"],
      "Pawn Paths": ["pawn"],
      "Interactions Garden": ["danger"],
      "Tactics Trail": ["fork"],
    });
    const assigned = worldDefinitions.flatMap(world => world.kinds.flatMap(kind =>
      catalog.filter(mission => mission.kind === kind).map(mission => mission.id)));
    expect(assigned.toSorted()).toEqual(catalog.map(mission => mission.id).toSorted());
    expect(new Set(assigned).size).toBe(catalog.length);
    expect(worldFor("coordinate")).toBe("Foundation garden");
  });

  it("validates the world activities and every bounded route against its actual objective", () => {
    expect(validateCatalog(catalog)).toHaveLength(60);
    expect(Object.fromEntries(["piece", "coordinate", "knight", "rook", "bishop", "danger", "fork", "pawn"].map(k => [k, catalog.filter(m => m.kind === k).length])))
      .toEqual({ piece: 6, coordinate: 16, knight: 8, rook: 6, bishop: 6, danger: 6, fork: 6, pawn: 6 });
    for (const m of catalog.filter(m => "pieces" in m && m.kind !== "danger")) {
      const route = solution(m);
      expect(route, m.id).not.toBeNull();
      let position = initialPosition(m);
      for (const move of route!) position = play(m, position, move);
      expect(position.result, m.id).toBe("won");
    }
  });
  it("covers every board concept with four distinct tasks, guided first and varied thereafter", () => {
    expect(foundationTopics.flatMap(topic => topic.activities).toSorted()).toEqual(catalog.filter(m => m.kind === "coordinate").map(m => m.id).toSorted());
    const expected = [
      [["c2", "c3", "c4"], ["f5", "f6", "f7"], ["b1", "b2", "b3", "b4", "b5", "b6", "b7", "b8"], ["h3", "h4", "h5", "h6"]],
      [["c6", "d6", "e6"], ["e2", "f2", "g2"], ["a3", "b3", "c3", "d3", "e3", "f3", "g3", "h3"], ["a8", "b8", "c8", "d8"]],
      [["b4", "c3"], ["a1", "b2"], ["g2", "h1"], ["d5", "e6", "f5"]],
      [["d4"], ["b4"], ["e5"], ["g7"]],
    ];
    for (const [topicIndex, topic] of foundationTopics.entries()) {
      expect(topic.activities).toHaveLength(4);
      for (const [index, id] of topic.activities.entries()) {
        const m = missionById(id);
        if (m.kind !== "coordinate") throw new Error("Expected a board activity.");
        const targets = expected[topicIndex][index];
        expect(m.guided).toBe(index === 0);
        expect(targetSquares(m).toSorted()).toEqual(targets.toSorted());
        expect(exactTargets(m, targets)).toBe(true);
        expect(exactTargets(m, targets.slice(1))).toBe(false);
        expect(exactTargets(m, [...targets, m.region.find(s => !targets.includes(s))!])).toBe(false);
      }
    }
  });
  it("places canonical targets in both views, with distinct four-target rounds", () => {
    expect(validateCatalog([...catalog, ...visionCatalog])).toHaveLength(72);
    const locations = [0, 7, 24, 33, 56, 63];
    expect(locations.map(i => boardSquares("white")[i])).toEqual(["a8", "h8", "a5", "b4", "a1", "h1"]);
    expect(locations.map(i => boardSquares("black")[i])).toEqual(["h1", "a1", "h4", "g5", "h8", "a8"]);
    const rounds = [0, 1, 2].map(visionRoundIds);
    expect(rounds.map(ids => ids.length)).toEqual([4, 4, 4]);
    expect(new Set(rounds.flat()).size).toBe(12);
    const a4 = missionById("vision-a4");
    for (const side of ["white", "black"] as const) {
      const order = boardSquares(side);
      expect(exactTargets(a4, [order[side === "white" ? 32 : 31]])).toBe(true);
      expect(exactTargets(a4, [order[side === "white" ? 31 : 32]])).toBe(false);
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
