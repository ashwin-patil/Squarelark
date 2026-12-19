import { describe, expect, it } from "vitest";
import { activities, canJump, isDark, squares, validateActivities } from "../../src/game";
import { buildCurriculum, curriculum, curriculumPlan, type Concept } from "../../src/curriculumMap";
import { dailyPuzzleCatalog } from "../../src/dailyPuzzles";
import { catalog, dailyCatalog, isGuided, isVision, missionById, missionSkills, pieceTeachingOrder, readinessLevels, registeredMissions, skillName, validateCatalog, visionLabCatalog, visionRoundIds, worldDefinitions, type Mission } from "../../src/engine";
import { isVisionJourneyStop, journeyStops } from "../../src/journey";
import { practiceSkills } from "../../src/practice";
import { originalDaily, originalWorlds, recognition, rounds } from "../fixtures/curriculum";

const extra: Mission = {
  id: "extra-jump", kind: "knight", title: "Corner jump", introduction: "Jump once.",
  instruction: "Capture the pawn.", hint: "Two up and one left.", from: "h1",
  pieces: [{ square: "h1", color: "white", type: "knight" }, { square: "g3", color: "black", type: "pawn" }],
  targets: ["g3"], capture: true, maxMoves: 1,
};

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

  it("allows a new solvable board", () => {
    checkWorlds([...catalog, extra]);
  });

  it("rejects a same-size substitution for a published board", () => {
    expect(() => checkWorlds([...catalog.filter(m => m.id !== "knight-08"), extra])).toThrow("Missing activity: knight-08");
  });

  it("rejects duplicate activity IDs", () => {
    expect(() => checkWorlds([extra, extra, ...catalog])).toThrow("Duplicate activity: extra-jump");
  });

  it("rejects an impossible new board", () => {
    const unreachable = { ...extra, from: "h8", pieces: [{ ...extra.pieces[0], square: "h8" }, extra.pieces[1]] };
    expect(() => checkWorlds([unreachable, ...catalog])).toThrow("Unsolvable activity: extra-jump");
  });

  const ref = (activityId: string) => ({ activityId, contentVersion: 1 } as const);

  it("offers safe choices, escaping check and castling for recall, not just notation or simplified drills", () => {
    for (const id of ["defense.protect-a-piece", "defense.escape-check", "defense.castling"]) {
      expect(practiceSkills.map(skill => skill.id)).toContain(id);
      const boards = curriculum.forConcept(id);
      expect(boards.some(board => board.variant.kind === "guided")).toBe(true);
      expect(boards.filter(board => board.variant.kind === "example").length).toBeGreaterThan(1);
    }
  });

  describe("SQ-18 Vision Lab registration", () => {
    it("maps stable Lab ids to dedicated concepts, formats and a verified transfer source", () => {
      expect(curriculum.forConcept("vision.memory").map(e => e.activityId)).toEqual([
        "vision-lab-rebuild-01", "vision-lab-rebuild-02", "vision-lab-rebuild-03", "vision-lab-rebuild-04",
      ]);
      expect(curriculum.lookup(ref("vision-lab-rebuild-01"))).toMatchObject({
        conceptId: "vision.memory", mode: "lab", worldId: "vision", side: "none", stage: "introduce",
        format: "vision-lab-rebuild", variant: { kind: "example" },
      });
      expect(curriculum.lookup(ref("vision-lab-pattern-04"))).toMatchObject({
        conceptId: "vision.patterns", mode: "lab", stage: "apply", difficulty: "challenge",
        variant: { kind: "transfer", from: ref("vision-lab-pattern-03") },
      });
      expect(curriculum.lookup(ref("vision-lab-ghost-04"))).toMatchObject({
        conceptId: "vision.move-prediction", side: "black", variant: { kind: "example" },
      });
      expect(skillName("vision-lab-rebuild")).toBe("Board memory");
      for (const mission of visionLabCatalog) {
        expect(missionSkills(mission)).toEqual([`vision-lab-${mission.card.kind}`]);
        expect(mission.id).toBe(mission.card.id);
      }
    });

    it("registers all 24 Lab cards for dedicated play and daily puzzles without changing legacy launch pools", () => {
      const lab = curriculum.recommendedOrder.flatMap(curriculum.forConcept).filter(entry => entry.mode === "lab");
      expect(lab.map(entry => entry.activityId).sort()).toEqual(visionLabCatalog.map(m => m.id).sort());
      expect(lab).toHaveLength(24);
      const legacy = [...catalog, ...dailyCatalog, ...worldDefinitions.flatMap(world => world.activities)];
      const ids = new Set(legacy.map(mission => mission.id));
      const puzzles = new Set(dailyPuzzleCatalog.map(mission => mission.id));
      const practiceConcepts = new Set(practiceSkills.map(skill => skill.id));
      for (const entry of lab) {
        expect(ids.has(entry.activityId)).toBe(false);
        expect(isVision(entry.activityId)).toBe(false);
        expect(puzzles.has(entry.activityId)).toBe(true);
        expect(missionById(entry.activityId).kind).toBe("vision-lab");
      }
      expect(lab.every(entry => !practiceConcepts.has(entry.conceptId))).toBe(true);
      expect(rounds.map((_, index) => visionRoundIds(index))).toEqual(rounds.map(round => round.map(square => `vision-${square}`)));
      expect(curriculum.lookup(ref("parent-vision-a4"))).toMatchObject({ mode: "parent", conceptId: "vision.coordinates" });
    });

    it("rejects a supposed transfer whose source teaches a different pattern transformation", () => {
      const plan = structuredClone(curriculumPlan);
      const item = plan.flatMap(concept => concept.exercises).find(e => e.activityId === "vision-lab-pattern-04");
      if (!item) throw new Error("Missing Vision Lab pattern transfer fixture");
      item.variant = { kind: "transfer", id: item.activityId, from: ref("vision-lab-pattern-02") };
      expect(() => buildCurriculum(plan)).toThrow("Invalid transfer: vision-lab-pattern-04");
    });

    it("rejects a transfer that reuses another Lab board even when the piece list order differs", () => {
      const reused = visionLabCatalog.find(m => m.id === "vision-lab-rebuild-04");
      if (!reused) throw new Error("Missing Vision Lab repeated board fixture");
      const lab = visionLabCatalog.map(m => m.id === "vision-lab-rebuild-03"
        ? { ...m, card: { ...m.card, board: reused.card.board.toReversed() } } : m);
      expect(() => buildCurriculum(curriculumPlan, [...registeredMissions.filter(m => m.kind !== "vision-lab"), ...lab]))
        .toThrow("Repeated transfer board: vision-lab-rebuild-03");
    });
  });

  describe("curriculum inventory (SQ-03 AC-01)", () => {
    it("maps each registered identity once, keeping saved skills and authored guidance separate from concepts", () => {
      const mapped = curriculum.recommendedOrder.flatMap(curriculum.forConcept);
      expect(mapped.map(m => m.activityId).sort()).toEqual(registeredMissions.map(m => m.id).sort());
      for (const { id, guided, skill } of originalWorlds) {
        const mission = missionById(id);
        const world = worldDefinitions.find(w => w.activities.includes(mission));
        const entry = curriculum.lookup(ref(id));
        expect(entry, id).toMatchObject({ ...ref(id), worldId: world?.id, mode: "world" });
        expect(entry.variant.kind === "guided", id).toBe(guided);
        expect(missionSkills(mission), id).toEqual([skill]);
      }
      expect(curriculum.lookup(ref("square-03")).conceptId).toBe("board.files");
      expect(curriculum.lookup(ref("piece-01")).conceptId).toBe("recognition.knight");
      expect(curriculum.lookup(ref("notation-en-passant-02"))).toMatchObject({ side: "black", conceptId: "notation.en-passant" });
    });

    it("distinguishes round and parent targets even at the same square; free board has no activity", () => {
      for (const [mode, prefix, targets] of [["round", "vision", rounds.flat()], ["parent", "parent-vision", squares]] as const) {
        for (const square of targets) {
          const id = `${prefix}-${square}`;
          expect(curriculum.lookup(ref(id))).toMatchObject({ mode, conceptId: "vision.coordinates", side: "none", stage: "recall" });
          expect(missionSkills(missionById(id))).toEqual(["board"]);
        }
      }
      expect(curriculum.freeBoard).toEqual({ mode: "free", scored: false });
      expect(() => curriculum.lookup(ref("free-board"))).toThrow("Unavailable activity");
      expect(() => curriculum.lookup({ activityId: "piece-01", contentVersion: 2 })).toThrow("Unavailable activity");
    });
  });

  describe("curriculum authoring (SQ-03 AC-02)", () => {
    const pack: Concept = {
      id: "movement.corner-jump", prerequisites: ["movement.knight"],
      exercises: [{ ...ref(extra.id), stage: "apply", difficulty: "standard", variant: { kind: "example" } }],
    };
    const available = [...registeredMissions, extra];

    it("accepts a solvable extension even if registered first, without changing previous identities", () => {
      const extended = buildCurriculum([pack, ...curriculumPlan], validateCatalog(available));
      expect(extended.lookup(ref(extra.id))).toMatchObject({ conceptId: pack.id, worldId: "jumps" });
      expect(extended.recommendedOrder.indexOf(pack.id)).toBeGreaterThan(extended.recommendedOrder.indexOf("movement.knight"));
      for (const m of registeredMissions) expect(extended.lookup(ref(m.id))).toEqual(curriculum.lookup(ref(m.id)));
    });

    it("exposes only playable worlds and places every published activity exactly once (SQ-07 AC-01)", () => {
      const registered = readinessLevels.flatMap(level => level.worlds.map(world => world.id));
      expect(new Set(registered).size).toBe(16);
      expect(readinessLevels.map(level => level.worlds.length)).toEqual([4, 4, 4, 4]);
      expect(worldDefinitions.map(world => world.id)).toEqual([...registered.slice(0, 10), "thinking", "endgame", "opening", "strategy", "puzzles"]);
      const exposed = worldDefinitions.flatMap(world => world.activities.map(m => m.id));
      expect(exposed.sort()).toEqual(catalog.map(m => m.id).sort());
      expect(worldDefinitions.every(world => world.activities.length > 0)).toBe(true);
    });

    it("teaches the right shape, guided copy, independent trace and new board in prerequisite order (SQ-07 AC-01)", () => {
      const seen = new Set<string>();
      for (const [i, stop] of journeyStops.entries()) {
        const entry = curriculum.lookup(ref(isVisionJourneyStop(stop) ? "vision-a4" : stop.id));
        for (const prerequisite of curriculumPlan.find(c => c.id === entry.conceptId)!.prerequisites) {
          expect(seen.has(prerequisite), `${prerequisite} before ${entry.conceptId}`).toBe(true);
        }
        seen.add(entry.conceptId);
        if (stop.kind !== "piece") continue;
        const [guide, independent, transfer] = journeyStops.slice(i + 1, i + 4);
        for (const move of [guide, independent, transfer]) {
          expect(move).toMatchObject({ kind: "movement", piece: stop.answer, objective: "trace" });
        }
        expect(guide).toMatchObject({ guided: true });
        expect(independent).toMatchObject({ guided: false });
        expect(curriculum.lookup(ref(transfer.id)).variant).toMatchObject({ kind: "transfer", from: ref(independent.id) });
      }
      for (const piece of pieceTeachingOrder) expect(seen.has(`movement.${piece}`)).toBe(true);
      expect([...seen].slice(-2)).toEqual(["tactic.king-safety", "tactic.check"]);
      expect(journeyStops.some(stop => stop.kind === "notation" || stop.kind === "fork")).toBe(false);
    });

    it("rejects missing prerequisites, indirect cycles, duplicate concepts and incomplete registration", () => {
      const all = [...curriculumPlan, pack];
      expect(() => buildCurriculum(all)).toThrow("Unavailable activity: extra-jump");
      expect(() => buildCurriculum(curriculumPlan, available)).toThrow("Unmapped activity: extra-jump");
      expect(() => buildCurriculum(all, [...available, extra])).toThrow("Duplicate registered activity");
      expect(() => buildCurriculum([...all, pack], available)).toThrow("Duplicate concept");
      expect(() => buildCurriculum([...all, { ...pack, id: "other.jump" }], available)).toThrow("Duplicate mapping");
      expect(() => buildCurriculum([...curriculumPlan, { ...pack, prerequisites: ["unknown.topic"] }], available))
        .toThrow("Missing prerequisite: unknown.topic");
      const cyclic = all.map(node => node.id === "recognition.knight" ? { ...node, prerequisites: [pack.id] } : node);
      expect(() => buildCurriculum(cyclic, available)).toThrow("Prerequisite cycle");
    });

    it("rejects invented guidance and unavailable, guided, cross-concept or same-board transfer sources", () => {
      const plan = structuredClone(curriculumPlan);
      const items = plan.flatMap(c => c.exercises);
      const trace = items.find(e => e.activityId === "move-knight-04")!;
      trace.variant = { kind: "guided" };
      expect(() => buildCurriculum(plan)).toThrow("Guidance mismatch");
      for (const id of ["missing-trace", "move-knight-01", "move-bishop-02", "move-knight-03", "move-knight-04"]) {
        trace.variant = { kind: "transfer", id: "new-trace", from: ref(id) };
        expect(() => buildCurriculum(plan)).toThrow(/Unavailable activity|Invalid transfer/);
      }
      trace.variant = { kind: "transfer", id: "new-trace", from: ref("move-knight-02") };
      const repeated = registeredMissions.map(m =>
        m.id === trace.activityId ? { ...missionById("move-knight-02"), id: m.id } : m);
      expect(() => buildCurriculum(plan, repeated)).toThrow("Repeated transfer board");
      trace.variant.id = "bishop-varied-trace";
      expect(() => buildCurriculum(plan)).toThrow("Duplicate transfer");
    });
  });

  describe("curriculum queries (SQ-03 AC-03)", () => {
    it("distinguishes a guided trace, an independent prompt and a different starting board for each piece", () => {
      for (const piece of pieceTeachingOrder) {
        const traces = curriculum.forConcept(`movement.${piece}`).filter(e => e.format === "trace");
        const guided = traces.find(e => e.variant.kind === "guided")!;
        const example = traces.find(e => e.variant.kind === "example")!;
        const transfer = traces.find(e => e.variant.kind === "transfer")!;
        expect(guided).toMatchObject({ stage: "introduce", side: "white", difficulty: "introductory" });
        expect(example.stage).toBe("practice");
        expect(transfer).toMatchObject({ stage: "apply", variant: { from: ref(example.activityId) } });
        const starts = [guided, example, transfer].map(e => missionById(e.activityId)).map(m => m.kind === "movement" && m.from);
        expect(new Set(starts).size).toBe(3);
      }
    });

    it("orders prerequisites before dependents without gating replay of later concepts", () => {
      const { recommendedOrder: order } = buildCurriculum(curriculumPlan.toReversed());
      for (const node of curriculumPlan) {
        for (const id of node.prerequisites) expect(order.indexOf(id)).toBeLessThan(order.indexOf(node.id));
        if (node.id.startsWith("notation.")) expect(order.indexOf("movement.pawn")).toBeLessThan(order.indexOf(node.id));
        if (node.id.startsWith("tactic.") && node.id !== "tactic.king-safety") {
          expect(order.indexOf("tactic.king-safety")).toBeLessThan(order.indexOf(node.id));
        }
      }
      expect(curriculum.lookup(ref("tactic-pin-03")).conceptId).toBe("tactic.pin");
      expect(curriculum.forConcept("notation.castling")).toEqual(expect.arrayContaining([
        expect.objectContaining({ activityId: "notation-castling-01", side: "white" }),
        expect.objectContaining({ activityId: "notation-castling-04", side: "black" }),
      ]));
    });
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
