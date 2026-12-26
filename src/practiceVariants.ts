import { z } from "zod";
import { curriculum } from "./curriculumMap";
import {
  isFluency, isGuided, isParentVision, isVision, missionById, missionSchema, movementActivities, validateCatalog, validBoardObjective,
  type Mission, type MovementMission,
} from "./engine";
import { squares } from "./game";
import { xy } from "./movementGeometry";
import { notationTopic } from "./notation";
import { openingCardFor, openingHistories } from "./openingAcademy";
import { notationBoards, puzzleBoards, treasureBoards } from "./practiceChess";
import { boardDrills, fluencyBoards, labBoards, patches } from "./practiceDrills";
import { practiceQuestionKey } from "./practiceQuestionKey";
import { validateStrategyBoard } from "./strategy";

export const practiceQuestionRefSchema = z.strictObject({
  activityId: z.string().min(1), contentVersion: z.literal(1), generatorVersion: z.literal(1), seed: z.uint32(),
});
export type PracticeQuestionRef = z.infer<typeof practiceQuestionRefSchema>;
type Question = { mission: Mission; key: string };
type Fallback = "caregiver-target" | "guided" | "unsupported" | "pool-exhausted" | "no-safe-variant";
type PracticeQuestion = Question & (
  | { kind: "generated"; ref: PracticeQuestionRef }
  | { kind: "authored"; reason: Fallback }
);

function placements(m: Extract<Mission, { kind: "coordinate" }>) {
  return m.region.filter(square => square !== m.value).map(value => ({
    ...m, value, ...(isVision(m.id) ? { title: `Vision practice: ${value}`, instruction: `Place your marker on ${value}.` }
      : { instruction: `Find ${value} ${m.region.length === 64 ? "on the full board" : "in the patch"}, then check.` }),
    hint: `Follow file ${value[0]} until you reach rank ${value[1]}.`,
  }));
}

function traceCopy(m: MovementMission, from: string, to: string) {
  const [x, y] = xy(from), [tx, ty] = xy(to);
  const hint = m.piece === "knight" ? "Draw two squares one way and one sideways. The ribbon shows one jump."
    : m.piece === "king" ? "Take just one step to a neighboring square."
    : m.piece === "pawn" ? "Move forward one square in the same file, toward rank 8."
    : x === tx ? `Follow file ${from[0]} toward the ${ty > y ? "larger" : "smaller"} rank numbers.`
    : y === ty ? `Stay on rank ${from[1]}. Trace each square in a straight line.`
    : `Go ${tx > x ? "right" : "left"} and ${ty > y ? "up" : "down"} together, one square at a time.`;
  return {
    title: `Trace the ${m.piece}'s path`,
    introduction: m.piece === "pawn" && ty === 8 ? m.introduction : "Draw one move to the star.",
    instruction: `Draw ${m.piece === "knight" ? "an L-shaped ribbon" : `a ${m.piece} path`} from ${from} to ${to}.`,
    hint,
  };
}

// Relocate the authored shape as a unit, including its distractors. Never reflect a pawn vertically.
function movements(m: MovementMission, transfer: boolean) {
  const [x, y] = xy(m.from);
  const offsets = m.choices.map(choice => {
    const [a, b] = xy(choice);
    return [a - x, b - y];
  });
  const reserved = movementActivities(m.piece).filter(sibling =>
    transfer ? /^move-[a-z]+-0[1-4]$/.test(sibling.id) : sibling.id === m.id || sibling.id === `move-${m.piece}-04`);
  const pool = new Map<string, MovementMission>();
  for (const from of squares) {
    const [file, rank] = xy(from);
    if (reserved.some(sibling => sibling.from === from)) continue;
    // Keep transfer starts distinct from both authored and generated source boards.
    if (m.piece === "pawn") {
      if (y === 2 || y === 7 ? rank !== y : rank < 3 || rank > 6) continue;
    } else if (rank % 2 !== (transfer ? 0 : 1)) continue;
    const reflections = m.piece === "pawn" ? [[file === 7 ? -1 : 1, 1]] : [[1, 1], [1, -1], [-1, 1], [-1, -1]];
    for (const [dx, dy] of reflections) {
      if (m.objective === "trace" && m.piece === "bishop" && dx !== dy) continue;
      if (m.objective === "trace" && transfer && dy < 0) continue;
      const choices = offsets.map(([a, b]) => String.fromCharCode(97 + file + dx * a) + (rank + dy * b));
      if (!choices.every(square => squares.includes(square))) continue;
      const candidate = { ...m, from, choices, ...(m.objective === "trace" ? traceCopy(m, from, choices[0]) : {}) };
      pool.set(practiceQuestionKey(candidate), candidate);
    }
  }
  return [...pool.values()];
}

function hasBoardObjective(m: Mission): m is Extract<Mission, { kind: "coordinate" }> | MovementMission {
  return m.kind === "coordinate" || m.kind === "movement" && !isFluency(m);
}

function extended(m: Mission): Iterable<Mission> | undefined {
  if ("pieces" in m) return boardDrills(m);
  if (isFluency(m)) return fluencyBoards(m);
  switch (m.kind) {
    case "coordinate": return m.objective === "square" ? placements(m) : patches(m);
    case "vision-lab": return Array.from(labBoards(m.card), card => ({ ...m, card }));
    case "notation":
      if (notationTopic(m).stage !== "records" && m.topic !== "castling" && !m.san.endsWith("#")) return notationBoards(m);
      return;
    case "treasure": return m.example.kind === "match" ? undefined : treasureBoards(m);
    case "opening": return openingHistories(openingCardFor(m.id))?.map(history => ({ ...m, history }));
    case "masters": case "mixed": case "defense": case "endgame": case "strategy": return puzzleBoards(m);
  }
}

const pools = new Map<string, Question[]>();
function variants(m: Mission, transfer: boolean) {
  const cached = pools.get(m.id);
  if (cached) return cached;
  let candidates: Iterable<Mission> | undefined;
  if (m.kind === "movement" && !isFluency(m) && /^move-[a-z]+-0[234]$/.test(m.id)) {
    candidates = movements(m, transfer);
  } else candidates = extended(m);
  if (!candidates) return;
  const pool: Question[] = [];
  const seen = new Set([practiceQuestionKey(m)]);
  for (const mission of candidates) {
    const key = practiceQuestionKey(mission);
    if (seen.has(key)) continue;
    pool.push({ mission, key });
    seen.add(key);
    if (!hasBoardObjective(m) && pool.length === 16) break;
  }
  pools.set(m.id, pool);
  return pool;
}

function validCandidate(m: Mission) {
  if (hasBoardObjective(m)) return validBoardObjective(m);
  try {
    if (m.kind === "strategy") validateStrategyBoard(m);
    else validateCatalog([m]);
  } catch (error) {
    // The content validators reject bad boards with plain Error or ZodError, not runtime errors.
    if (error instanceof z.ZodError || error instanceof Error && error.constructor === Error && error.message.includes(m.id)) return false;
    throw error;
  }
  return true;
}

// Only cache validation of private pool members. The caller always receives its own copy.
const validated = new WeakSet<Mission>();

/** Only for a fresh, already eligible Practice pick. Save the returned ref, not the requested seed. */
export function generatePracticeQuestion(request: PracticeQuestionRef, excludedKeys?: ReadonlySet<string>): PracticeQuestion {
  const ref = practiceQuestionRefSchema.parse(request);
  const exercise = curriculum.lookup(ref);
  const base = missionById(ref.activityId);
  function authored(reason: Fallback): PracticeQuestion {
    if (!validCandidate(base)) {
      throw new Error(`Invalid authored Practice objective: ${base.id}`);
    }
    return { kind: "authored", reason, mission: structuredClone(base), key: practiceQuestionKey(base) };
  }
  if (isParentVision(base.id)) return authored("caregiver-target");
  if (isGuided(base)) return authored("guided");
  const pool = variants(base, exercise.variant.kind === "transfer");
  if (!pool) return authored("unsupported");
  let reason: Fallback = pool.length ? "pool-exhausted" : "no-safe-variant";
  for (let offset = 0; offset < pool.length; offset++) {
    const index = (ref.seed + offset) % pool.length;
    const { mission: candidate, key } = pool[index];
    if (excludedKeys?.has(key)) continue;
    const parsed = missionSchema.safeParse(candidate);
    if (!parsed.success || !validated.has(candidate) && !validCandidate(candidate)) {
      reason = "no-safe-variant";
      continue;
    }
    if (!hasBoardObjective(candidate)) validated.add(candidate);
    return { kind: "generated", ref: offset ? { ...ref, seed: index } : ref, mission: parsed.data, key };
  }
  return authored(reason);
}

/** A saved instance must resolve exactly; never replace a missing version with an authored board. */
export function resolvePracticeQuestion(input: unknown) {
  const ref = practiceQuestionRefSchema.parse(input);
  const question = generatePracticeQuestion(ref);
  if (question.kind !== "generated") throw new Error(`Unavailable saved Practice question: ${question.reason}`);
  if (question.ref.seed !== ref.seed) throw new Error("Invalid saved Practice objective.");
  return question;
}
