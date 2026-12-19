import { describe, expect, it } from "vitest";
import { actions, attacks, catalog, challengeTopics, correctMovementTrace, dailyCatalog, exactTargets, initialPosition, isInCheck, legalMoves, missionById, missionSkills, movementActivities, movementDemonstration, movementPaths, opponent, parentVisionCatalog, pieceTeachingOrder, play, safeMoves, solution, step, targetSquares, towerFor, towerTrails, validateCatalog, visionCatalog, visionRoundIds, type Mission, type Piece } from "../../src/engine";
import { foundationTopics } from "../../src/curriculum";
import { boardSquares } from "../../src/game";
import { rounds } from "../fixtures/curriculum";

describe("the published curriculum", () => {
  it("keeps the original six tower trails independent of readiness worlds", () => {
    expect(towerTrails.map(world => world.name)).toEqual([
      "Foundation garden", "Piece Parade", "Movement Forest", "Pawn Paths", "Interactions Garden", "Tactics Trail",
    ]);
    expect(towerTrails.flatMap(world => world.kinds).toSorted()).toEqual([
      "bishop", "coordinate", "danger", "defense", "endgame", "fork", "interaction", "knight", "masters", "mixed", "movement", "notation", "opening", "pawn", "piece", "rook", "strategy", "tactic", "treasure",
    ]);
    expect(Object.fromEntries(towerTrails.map(world => [world.name, world.kinds]))).toEqual({
      "Foundation garden": ["coordinate", "notation"],
      "Piece Parade": ["piece", "movement"],
      "Movement Forest": ["knight", "rook", "bishop"],
      "Pawn Paths": ["pawn"],
      "Interactions Garden": ["danger", "interaction", "treasure"],
      "Tactics Trail": ["fork", "tactic", "defense", "endgame", "mixed", "opening", "strategy", "masters"],
    });
    const assigned = towerTrails.flatMap(world => world.kinds.flatMap(kind =>
      catalog.filter(mission => mission.kind === kind).map(mission => mission.id)));
    expect(assigned.toSorted()).toEqual(catalog.map(mission => mission.id).toSorted());
    expect(new Set(assigned).size).toBe(catalog.length);
    expect(towerFor("coordinate")).toBe("Foundation garden");
    expect(towerFor("opening")).toBe("Tactics Trail");
  });

  it("validates the world catalog and preserves the original Daily activity pool", () => {
    expect(validateCatalog(catalog)).toEqual(catalog);
    expect(dailyCatalog).toHaveLength(50);
    expect(dailyCatalog.some(m => m.kind === "movement")).toBe(false);
  });

  it("replays every bounded route to its actual winning objective", () => {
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
    const combined = [...catalog, ...visionCatalog, ...parentVisionCatalog];
    expect(validateCatalog(combined)).toEqual(combined);
    const locations = [0, 7, 24, 33, 56, 63];
    expect(locations.map(i => boardSquares("white")[i])).toEqual(["a8", "h8", "a5", "b4", "a1", "h1"]);
    expect(locations.map(i => boardSquares("black")[i])).toEqual(["h1", "a1", "h4", "g5", "h8", "a8"]);
    const roundIds = rounds.map(targets => targets.map(square => `vision-${square}`));
    expect([0, 1, 2].map(visionRoundIds)).toEqual(roundIds);
    expect(visionCatalog.map(m => m.id)).toEqual(roundIds.flat());
    expect(parentVisionCatalog).toHaveLength(64);
    for (const [prefix, targets] of [["vision", rounds.flat()], ["parent-vision", boardSquares("white")]] as const) {
      for (const square of targets) {
        const mission = missionById(`${prefix}-${square}`);
        expect(mission).toMatchObject({ kind: "coordinate", guided: false });
        expect(missionSkills(mission)).toEqual(["board"]);
        expect(targetSquares(mission), mission.id).toEqual([square]);
      }
    }
    const a4 = missionById("vision-a4");
    for (const side of ["white", "black"] as const) {
      const order = boardSquares(side);
      expect(exactTargets(a4, [order[side === "white" ? 32 : 31]])).toBe(true);
      expect(exactTargets(a4, [order[side === "white" ? 31 : 32]])).toBe(false);
    }
  });
  it("adds three original, solvable games for every approved interaction and tactic topic", () => {
    for (const [kind, topics] of Object.entries(challengeTopics)) {
      for (const topic of topics) {
        const missions = catalog.filter((m): m is Extract<Mission, { kind: "interaction" | "tactic" }> =>
          (m.kind === "interaction" || m.kind === "tactic") && m.kind === kind && m.topic === topic.id);
        expect(missions, `${kind}/${topic.id}`).toHaveLength(3);
        for (const mission of missions) {
          expect(mission.introduction).toBeTruthy();
          expect(mission.instruction).toBeTruthy();
          expect(mission.hint).toBeTruthy();
          const route = solution(mission);
          expect(route, mission.id).not.toBeNull();
          let position = initialPosition(mission);
          for (const action of route!) position = play(mission, position, action);
          expect(position.result, mission.id).toBe("won");
        }
      }
    }
  });
  it("rejects near-misses that do not complete the named tactical pattern", () => {
    for (const [id, to] of [
      ["tactic-pin-01", "a3"],
      ["tactic-skewer-01", "a3"],
      ["tactic-battery-01", "a3"],
    ]) {
      const mission = missionById(id);
      if (mission.kind !== "tactic") throw new Error("Fixture must be a tactic.");
      const start = initialPosition(mission);
      const move = { from: mission.from, to };
      expect(actions(mission, start), id).toContainEqual(move);
      expect(play(mission, start, move).result, id).toBe("lost");
    }

    const discovered = missionById("tactic-discovered-01");
    if (discovered.kind !== "tactic") throw new Error("Fixture must be a tactic.");
    const obstructed = {
      ...discovered,
      pieces: [...discovered.pieces, { square: "c3", type: "pawn" as const, color: "white" as const }],
    };
    const move = { from: discovered.from, to: "c4" };
    expect(actions(obstructed, initialPosition(obstructed))).toContainEqual(move);
    expect(play(obstructed, initialPosition(obstructed), move).result).toBe("lost");
  });
  it("enforces king safety, never captures a king, and distinguishes mate from stalemate", () => {
    const pinned: Piece[] = [
      { square: "e1", type: "king", color: "white" }, { square: "e2", type: "rook", color: "white" },
      { square: "e8", type: "rook", color: "black" }, { square: "a8", type: "king", color: "black" },
    ];
    expect(safeMoves(pinned[1], pinned)).not.toContain("d2");
    const unsafeKing: Piece[] = [
      { square: "e1", type: "king", color: "white" }, { square: "d8", type: "rook", color: "black" },
      { square: "a8", type: "king", color: "black" },
    ];
    expect(safeMoves(unsafeKing[0], unsafeKing)).not.toContain("d1");
    for (const id of ["tactic-checkmate-01", "tactic-checkmate-02", "tactic-checkmate-03"]) {
      const m = missionById(id);
      let position = initialPosition(m);
      for (const action of solution(m)!) position = play(m, position, action);
      expect(position.result, id).toBe("won");
      expect(isInCheck(position.pieces, "black"), id).toBe(true);
      expect(position.pieces.filter(piece => piece.color === "black").every(piece => safeMoves(piece, position.pieces).length === 0), id).toBe(true);
    }
    for (const id of ["tactic-stalemate-01", "tactic-stalemate-02", "tactic-stalemate-03"]) {
      const m = missionById(id);
      let position = initialPosition(m);
      for (const action of solution(m)!) position = play(m, position, action);
      expect(position.result, id).toBe("won");
      expect(isInCheck(position.pieces, "black"), id).toBe(false);
      expect(position.pieces.filter(piece => piece.color === "black").every(piece => safeMoves(piece, position.pieces).length === 0), id).toBe(true);
    }
    for (const [id, unsafe] of [["tactic-king-safety-01", "f1"], ["tactic-king-safety-02", "d3"], ["tactic-king-safety-03", "b1"]]) {
      const m = missionById(id);
      const start = initialPosition(m);
      expect(actions(m, start).some(action => "to" in action && action.to === unsafe), id).toBe(false);
      const route = solution(m);
      expect(route, id).not.toBeNull();
      const position = play(m, start, route![0]);
      expect(position.result, id).toBe("won");
      expect(isInCheck(position.pieces, "white"), id).toBe(false);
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

describe("original empty-board movement teaching", () => {
  it("offers four varied tasks per piece with a guided demonstration followed by independent patterns", () => {
    const destinations = { pawn: ["f3", "f4"], rook: ["c7", "g3"], knight: ["b5", "f3"], bishop: ["b6", "g1"], queen: ["e8", "b7"], king: ["c4", "b2"] };
    for (const piece of pieceTeachingOrder) {
      const activities = movementActivities(piece);
      expect(activities).toHaveLength(4);
      expect(activities.map(m => m.guided)).toEqual([true, false, false, false]);
      expect(activities.map(m => m.objective)).toEqual(["trace", "trace", "destinations", "trace"]);
      expect(new Set(activities.map(m => m.from)).size).toBeGreaterThanOrEqual(3);
      for (const m of activities.filter(m => m.objective === "trace")) {
        expect(movementPaths(m, m.choices[0]).length).toBeGreaterThan(0);
        for (const path of movementPaths(m, m.choices[0])) {
          expect(correctMovementTrace(m, path)).toBe(true);
          expect(correctMovementTrace(m, path.slice(1))).toBe(false);
          expect(correctMovementTrace(m, [...path, path.at(-1)!])).toBe(false);
        }
      }
      const choices = activities[2];
      expect(targetSquares(choices).toSorted()).toEqual(destinations[piece].toSorted());
      expect(exactTargets(choices, destinations[piece])).toBe(true);
      expect(exactTargets(choices, destinations[piece].slice(1))).toBe(false);
      expect(exactTargets(choices, choices.choices)).toBe(false);
      expect(() => validateCatalog([{ ...choices, choices: [choices.from] }])).toThrow("Invalid movement");
    }
  });
  it("shows all eight central knight jumps and accepts both L orders, but not a shortcut or crooked ribbon", () => {
    const m = movementActivities("knight")[0];
    expect(movementDemonstration(m).map(path => path.at(-1)).toSorted()).toEqual(["b3", "b5", "c2", "c6", "e2", "e6", "f3", "f5"]);
    for (const goal of ["b3", "b5", "c2", "c6", "e2", "e6", "f3", "f5"]) {
      const task = { ...m, choices: [goal] };
      const paths = movementPaths(task, goal);
      expect(paths).toHaveLength(2);
      for (const path of paths) {
        expect(path).toHaveLength(4);
        expect(correctMovementTrace(task, path)).toBe(true);
      }
      expect(correctMovementTrace(task, ["d4", goal])).toBe(false);
    }
    expect(movementPaths(m, "e5")).toEqual([]);
    expect(correctMovementTrace(m, ["d4", "e4", "e5", "f5"])).toBe(false);
    expect(correctMovementTrace(m, ["d4", "d5", "e5", "f5"])).toBe(true);
  });
  it("requires complete straight/diagonal paths and bounds basic pawn and king geometry", () => {
    expect(movementPaths({ piece: "rook", from: "d4" }, "d7")).toEqual([["d4", "d5", "d6", "d7"]]);
    expect(movementPaths({ piece: "bishop", from: "d4" }, "g7")).toEqual([["d4", "e5", "f6", "g7"]]);
    expect(movementPaths({ piece: "queen", from: "g2" }, "b2")).toEqual([["g2", "f2", "e2", "d2", "c2", "b2"]]);
    expect(correctMovementTrace(movementActivities("rook")[0], ["d4", "d7"])).toBe(false);
    expect(movementPaths({ piece: "rook", from: "d4" }, "e5")).toEqual([]);
    expect(movementPaths({ piece: "bishop", from: "d4" }, "d7")).toEqual([]);
    expect(movementPaths({ piece: "queen", from: "e4" }, "f6")).toEqual([]);
    expect(movementPaths({ piece: "pawn", from: "d2" }, "d4")).toEqual([["d2", "d3", "d4"]]);
    for (const goal of ["d1", "c3", "e3", "d5"]) expect(movementPaths({ piece: "pawn", from: "d2" }, goal)).toEqual([]);
    expect(movementPaths({ piece: "pawn", from: "c4" }, "c6")).toEqual([]);
    expect(movementPaths({ piece: "pawn", from: "b7" }, "b8")).toEqual([["b7", "b8"]]);
    expect(movementPaths({ piece: "king", from: "d4" }, "e5")).toEqual([["d4", "e5"]]);
    expect(movementPaths({ piece: "king", from: "d4" }, "f6")).toEqual([]);
    expect(movementDemonstration(movementActivities("rook")[0])).toHaveLength(4);
    expect(movementDemonstration(movementActivities("bishop")[0])).toHaveLength(4);
    expect(movementDemonstration(movementActivities("queen")[0])).toHaveLength(8);
    expect(movementDemonstration(movementActivities("king")[0])).toHaveLength(8);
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
