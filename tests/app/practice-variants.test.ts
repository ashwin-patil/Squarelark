import { describe, expect, it, vi } from "vitest";
import * as engine from "../../src/engine";
import { curriculum } from "../../src/curriculumMap";
import {
  correctMovementTrace, exactTargets, initialPosition, isFluency, legalMoves, missionById, missionSkills,
  movementDemoText, movementDemonstration, movementPaths, pieceTeachingOrder,
  targetDemoText, targetSquares, validateCatalog, type Mission,
} from "../../src/engine";
import { squares } from "../../src/game";
import { describeTargets, describeTrace } from "../../src/moveFeedback";
import { xy } from "../../src/movementGeometry";
import { practiceQuestionKey } from "../../src/practiceQuestionKey";
import { generatePracticeQuestion, resolvePracticeQuestion } from "../../src/practiceVariants";

const ref = (activityId: string, seed = 0) => ({ activityId, contentVersion: 1, generatorVersion: 1, seed } as const);
const starters = ["place-01", "place-02", "square-05",
  ...pieceTeachingOrder.flatMap(piece => ["02", "03", "04"].map(suffix => `move-${piece}-${suffix}`))];

function shape(from: string, choices: string[]) {
  const [x, y] = xy(from);
  return choices.map(square => {
    const [a, b] = xy(square);
    return [Math.abs(a - x), Math.abs(b - y)];
  });
}

function checkPlay(m: Mission) {
  const answers = targetSquares(m);
  if (m.kind === "coordinate") {
    expect(answers).toEqual([m.value]);
    expect(squares.filter(s => exactTargets(m, [s]))).toEqual(answers);
    expect(m.instruction.match(/[a-h][1-8]/g)).toEqual(answers);
    expect(m.hint).toContain(`file ${m.value[0]} until you reach rank ${m.value[1]}`);
    expect(targetDemoText(answers, true)).toContain(`Look for ${m.value}.`);
    expect(describeTargets(m, answers).text).toContain(`on ${m.value}.`);
    return m.value;
  }
  if (m.kind !== "movement" || isFluency(m)) throw new Error(`Unexpected starter: ${m.id}`);
  const { pieces, turn } = initialPosition(m);
  expect(pieces).toEqual([{ square: m.from, type: m.piece, color: "white" }]);
  expect(turn).toBe("white");
  const legal = legalMoves(pieces[0], pieces);
  expect(answers).toEqual(m.choices.filter(s => legal.includes(s)));
  const demo = movementDemoText(m, answers);
  if (m.objective === "trace") {
    const [to] = answers;
    expect(answers).toHaveLength(1);
    expect(m.instruction.match(/[a-h][1-8]/g)).toEqual([m.from, to]);
    const paths = movementPaths(m, to);
    expect(paths).toHaveLength(m.piece === "knight" ? 2 : 1);
    for (const path of paths) {
      expect(correctMovementTrace(m, path)).toBe(true);
      expect(correctMovementTrace(m, path.slice(0, -1))).toBe(false);
    }
    expect(demo).toContain(paths[0].join(", "));
    expect(describeTrace(m.piece, to).text).toContain(`${m.piece} followed the path to ${to}.`);
    if (m.piece === "pawn") expect(to[1] === "8").toBe(m.id === "move-pawn-04");
    if (m.piece === "bishop") {
      expect(m.hint).toContain(to[0] > m.from[0] ? "right" : "left");
      expect(m.hint).toContain(to[1] > m.from[1] ? "up" : "down");
    }
    if (m.hint.includes("Stay on rank")) expect(m.hint).toContain(`rank ${to[1]}`);
    if (m.hint.includes("Follow file")) {
      expect(m.hint).toContain(`file ${to[0]}`);
      expect(m.hint).toContain(to[1] > m.from[1] ? "larger" : "smaller");
    }
  } else {
    expect(answers).toHaveLength(2);
    expect(m.instruction).not.toMatch(/[a-h][1-8]/);
    for (let mask = 0; mask < 16; mask++) {
      const picked = m.choices.filter((_, i) => mask & (1 << i)).reverse();
      expect(exactTargets(m, picked)).toBe(picked.length === answers.length && picked.every(s => legal.includes(s)));
    }
    expect(demo).toContain(answers.join(", "));
    expect(describeTargets(m, answers).text).toContain(`${m.piece} can reach ${answers.join(", ")}`);
  }
  const arrows = movementDemonstration(m);
  for (const target of answers) expect(arrows.some(path => path.includes(target))).toBe(true);
  return answers.toSorted().join();
}

describe("#135 AC-02/03: version 1 Practice instances", () => {
  it.each(starters)("replays and checks 100 seeds, boundaries and exhaustion for %s", activityId => {
    const base = structuredClone(missionById(activityId));
    const exercise = curriculum.lookup(ref(activityId));
    const keys = new Set<string>(), decisions = new Set<string>();
    for (let seed = 0; seed < 100; seed++) {
      const question = resolvePracticeQuestion(ref(activityId, seed));
      const { mission, key } = question;
      expect(resolvePracticeQuestion(question.ref)).toEqual(question);
      expect(validateCatalog([mission])).toEqual([mission]);
      expect(key).toBe(practiceQuestionKey(mission));
      expect(key).not.toBe(practiceQuestionKey(base));
      expect(mission.id).toBe(activityId);
      expect(missionSkills(mission)).toEqual(missionSkills(base));
      expect(curriculum.lookup(question.ref)).toEqual(exercise);
      expect(mission).toMatchObject({ kind: base.kind, guided: false, objective: "objective" in base && base.objective });
      if (base.kind === "coordinate") expect(mission).toMatchObject({ region: base.region });
      if (base.kind === "movement" && !isFluency(base)) {
        if (mission.kind !== "movement" || isFluency(mission)) throw new Error("Expected a single-piece exercise");
        expect(mission.piece).toBe(base.piece);
        expect(shape(mission.from, mission.choices)).toEqual(shape(base.from, base.choices));
      }
      keys.add(key);
      decisions.add(checkPlay(mission));
      if (seed === 6) expect(keys.size).toBe(7);
    }
    expect(decisions.size).toBeGreaterThanOrEqual(7);
    expect(missionById(activityId)).toEqual(base);
    const first = resolvePracticeQuestion(ref(activityId, 0xffffffff));
    const next = generatePracticeQuestion(first.ref, new Set([first.key]));
    if (next.kind !== "generated") throw new Error(next.reason);
    expect(next.key).not.toBe(first.key);
    expect(resolvePracticeQuestion(next.ref)).toEqual(next);
    checkPlay(next.mission);
    for (let i = 0; i < 256; i++) {
      const selected = generatePracticeQuestion(first.ref, keys);
      if (selected.kind === "authored") {
        expect(selected).toMatchObject({ reason: "pool-exhausted", mission: base, key: practiceQuestionKey(base) });
        expect(validateCatalog([selected.mission])).toEqual([base]);
        return;
      }
      expect(keys.has(selected.key)).toBe(false);
      keys.add(selected.key);
    }
    throw new Error(`Exceeded pool bound for ${activityId}`);
  });

  it("pins a v1 edge jump and its alternative ribbon after excluding the first candidate", () => {
    const first = resolvePracticeQuestion(ref("move-knight-02"));
    expect(first.mission).toMatchObject({ from: "a7", choices: ["c6"] });
    const next = generatePracticeQuestion(first.ref, new Set([first.key]));
    expect(next).toEqual(resolvePracticeQuestion(ref("move-knight-02", 1)));
    expect(next.mission).toMatchObject({
      from: "a7", choices: ["c8"], instruction: "Draw an L-shaped ribbon from a7 to c8.",
      hint: "Draw two squares one way and one sideways. The ribbon shows one jump.",
    });
    const m = next.mission;
    if (m.kind !== "movement" || isFluency(m)) throw new Error("Expected a knight trace");
    expect(movementDemoText(m, targetSquares(m))).toBe("Follow a7, b7, c7, c8. Then check your path.");
    expect(correctMovementTrace(m, ["a7", "a8", "b8", "c8"])).toBe(true);
    m.choices.pop();
    expect(resolvePracticeQuestion(first.ref).mission).toMatchObject({ choices: ["c6"] });
    expect(resolvePracticeQuestion(ref(m.id, 1)).mission).toMatchObject({ choices: ["c8"] });
  });

  it.each(pieceTeachingOrder)("keeps actual %s transfer starts distinct from source boards", piece => {
    const starts = (suffix: string) => {
      const id = `move-${piece}-${suffix}`;
      const missions = [missionById(id), ...Array.from({ length: 100 }, (_, seed) => resolvePracticeQuestion(ref(id, seed)).mission)];
      return new Set(missions.map(m => m.kind === "movement" && m.from));
    };
    const source = starts("02");
    expect([...starts("04")].filter(s => source.has(s))).toEqual([]);
  });

  it("leaves a single available patch target playable even across the end of the pool", () => {
    const pool = Array.from({ length: 8 }, (_, seed) => resolvePracticeQuestion(ref("place-01", seed)));
    expect(generatePracticeQuestion(pool[7].ref, new Set(pool.slice(1).map(q => q.key)))).toEqual(pool[0]);
    expect(pool[0].mission).toMatchObject({ value: "a3", instruction: "Find a3 in the patch, then check." });
  });

  it("skips a rejected candidate on fresh selection only and falls back if every candidate fails", () => {
    const request = ref("place-01");
    const base = missionById(request.activityId);
    const validate = engine.validBoardObjective;
    const check = vi.spyOn(engine, "validBoardObjective");
    try {
      check.mockImplementationOnce(() => false);
      expect(generatePracticeQuestion(request)).toEqual(resolvePracticeQuestion(ref(request.activityId, 1)));
      check.mockImplementationOnce(() => false);
      expect(() => resolvePracticeQuestion(request)).toThrow("Invalid saved Practice objective");
      check.mockImplementation(m => m === base && validate(m));
      expect(generatePracticeQuestion(request)).toMatchObject({ kind: "authored", reason: "no-safe-variant", mission: base });
    } finally {
      check.mockRestore();
    }
  });

  it("never treats bad saved input as permission to substitute an authored example", () => {
    const valid = ref("place-02");
    for (const change of [{ generatorVersion: 2 }, { contentVersion: 2 }, { activityId: "unknown" },
      { seed: -1 }, { seed: 0.5 }, { seed: 2 ** 32 }, { seed: "0" }, { answer: "h1" }]) {
      expect(() => resolvePracticeQuestion({ ...valid, ...change })).toThrow();
    }
    for (const [id, reason] of [["parent-vision-a1", "caregiver-target"], ["move-knight-01", "guided"],
      ["square-01", "guided"], ["piece-01", "unsupported"], ["notation-results-02", "unsupported"], ["opening-first", "unsupported"]]) {
      expect(generatePracticeQuestion(ref(id))).toMatchObject({ kind: "authored", reason, mission: missionById(id) });
      expect(() => resolvePracticeQuestion(ref(id))).toThrow("Unavailable saved Practice question");
    }
  });
});
