import { describe, expect, it } from "vitest";
import { activities, canJump, isDark, squares, validateActivities } from "../../src/game";
import { buildCurriculum, curriculum, curriculumPlan, type Concept } from "../../src/curriculumMap";
import { catalog, dailyCatalog, isGuided, missionById, missionSkills, pieceTeachingOrder, readinessLevels, registeredMissions, validateCatalog, worldDefinitions, type Mission } from "../../src/engine";
import { isVisionJourneyStop, journeyStops } from "../../src/journey";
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

  it("allows a new solvable board but not a same-size substitution, duplicate or impossible addition", () => {
    checkWorlds([...catalog, extra]);
    expect(() => checkWorlds([...catalog.filter(m => m.id !== "knight-08"), extra])).toThrow("Missing activity: knight-08");
    expect(() => checkWorlds([extra, extra, ...catalog])).toThrow("Duplicate activity: extra-jump");
    const unreachable = { ...extra, from: "h8", pieces: [{ ...extra.pieces[0], square: "h8" }, extra.pieces[1]] };
    expect(() => checkWorlds([unreachable, ...catalog])).toThrow("Unsolvable activity: extra-jump");
  });

  const ref = (activityId: string) => ({ activityId, contentVersion: 1 } as const);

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
      const playable = validateCatalog(available.filter(m => m.kind !== "treasure"));
      const staged = available.filter(m => m.kind === "treasure");
      const extended = buildCurriculum([pack, ...curriculumPlan], [...playable, ...staged]);
      expect(extended.lookup(ref(extra.id))).toMatchObject({ conceptId: pack.id, worldId: "jumps" });
      expect(extended.recommendedOrder.indexOf(pack.id)).toBeGreaterThan(extended.recommendedOrder.indexOf("movement.knight"));
      for (const m of registeredMissions) expect(extended.lookup(ref(m.id))).toEqual(curriculum.lookup(ref(m.id)));
    });

    it("exposes only playable worlds and places every published activity exactly once (SQ-07 AC-01)", () => {
      const registered = readinessLevels.flatMap(level => level.worlds.map(world => world.id));
      expect(new Set(registered).size).toBe(16);
      expect(readinessLevels.map(level => level.worlds.length)).toEqual([4, 4, 4, 4]);
      expect(worldDefinitions.map(world => world.id)).toEqual(registered.slice(0, 10));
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
      const repeated = registeredMissions.map(m => m.id === trace.activityId ? { ...missionById("move-knight-02"), id: m.id } : m);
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
