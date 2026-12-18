import { z } from "zod";
import { foundationTopics, pieceTopics } from "./curriculum";
import {
  catalog, challengeTopics, fluencyCatalog, isFluency, isGuided, isParentVision, isVision, missionById, parentVisionCatalog,
  pieceTeachingOrder, registeredMissions, treasureMissions, visionCatalog, worldDefinitionFor, type RegisteredMission,
} from "./engine";
import { notationGame, notationTopic, notationTopics } from "./notation";

const identity = z.strictObject({ activityId: z.string().min(1), contentVersion: z.literal(1) });
const exercise = identity.extend({
  stage: z.enum(["introduce", "practice", "recall", "apply"]),
  difficulty: z.enum(["introductory", "standard", "challenge"]),
  variant: z.discriminatedUnion("kind", [
    z.strictObject({ kind: z.literal("guided") }),
    z.strictObject({ kind: z.literal("example") }),
    z.strictObject({ kind: z.literal("transfer"), id: z.string().min(1), from: identity }),
  ]),
});
const conceptId = z.string().regex(/^[a-z][a-z0-9-]*(\.[a-z][a-z0-9-]*)+$/);
const concept = z.strictObject({
  id: conceptId, prerequisites: z.array(conceptId), exercises: z.array(exercise).min(1),
});
export type Concept = z.infer<typeof concept>;
type Exercise = z.infer<typeof exercise>;
type ActivityRef = { activityId: string; contentVersion: number };

// The original traces keep their published transfer sources.
const transfers = new Map(pieceTeachingOrder.map(piece => [`move-${piece}-04`, {
  kind: "transfer" as const, id: `${piece}-varied-trace`, from: { activityId: `move-${piece}-02`, contentVersion: 1 as const },
}]));

function describeExercise(m: RegisteredMission): Exercise {
  const ref = { activityId: m.id, contentVersion: 1 } as const;
  if (m.kind === "treasure") return m.example.guided
    ? { ...ref, stage: "introduce", difficulty: "introductory", variant: { kind: "guided" } }
    : { ...ref, stage: "fen" in m.example ? "apply" : "practice", difficulty: "standard", variant: { kind: "example" } };
  if (isFluency(m)) {
    if (m.stage === "transfer") {
      const source = fluencyCatalog.find(board => board.piece === m.piece && board.stage === "choose");
      if (!source) throw new Error(`Missing independent fluency board: ${m.id}`);
      return { ...ref, stage: "apply", difficulty: "challenge", variant: {
        kind: "transfer", id: m.id, from: { activityId: source.id, contentVersion: 1 },
      } };
    }
    return m.stage === "copy"
      ? { ...ref, stage: "introduce", difficulty: "introductory", variant: { kind: "guided" } }
      : { ...ref, stage: "practice", difficulty: "standard", variant: { kind: "example" } };
  }
  const transfer = transfers.get(m.id);
  if (transfer) return { ...ref, stage: "apply", difficulty: "standard", variant: transfer };
  const variant: Exercise["variant"] = isGuided(m) ? { kind: "guided" } : { kind: "example" };
  if (isVision(m.id)) return { ...ref, variant, stage: "recall", difficulty: "standard" };
  if (m.kind === "notation") {
    const level = notationTopic(m).stage;
    return { ...ref, variant, stage: m.guided ? "introduce" : "practice",
      difficulty: level === "basics" ? "introductory" : level === "symbols" ? "standard" : "challenge" };
  }
  if (variant.kind === "guided" || m.kind === "piece") return { ...ref, variant, stage: "introduce", difficulty: "introductory" };
  if (m.kind === "coordinate" || m.kind === "movement") return { ...ref, variant, stage: "practice", difficulty: "standard" };
  const challenge = m.kind === "tactic" || m.kind === "fork" || m.kind === "pawn" || ("targets" in m && m.targets.length > 1);
  return { ...ref, variant, stage: "apply", difficulty: challenge ? "challenge" : "standard" };
}

function group(id: string, prerequisites: string[], missions: RegisteredMission[]): Concept {
  return { id, prerequisites, exercises: missions.map(describeExercise) };
}

const prerequisites = {
  interaction: {
    attack: ["interaction.danger"], defend: ["interaction.attack"], trade: ["interaction.defend"],
    gambit: ["interaction.attack", "movement.pawn-race"],
  },
  tactic: {
    "king-safety": ["movement.king", "interaction.danger"],
    check: ["tactic.king-safety", "interaction.attack"],
    checkmate: ["tactic.check"], stalemate: ["tactic.check"],
    pin: ["tactic.check"], skewer: ["tactic.check"],
    battery: ["tactic.king-safety", "interaction.attack"], discovered: ["tactic.king-safety", "interaction.attack"],
  },
  notation: {
    pawns: ["board.coordinates", "movement.pawn"],
    pieces: ["notation.pawns", "movement.knight", "movement.bishop", "movement.rook", "movement.queen", "movement.king"],
    captures: ["notation.pieces", "interaction.attack"], checks: ["notation.pieces", "tactic.checkmate"],
    disambiguation: ["notation.pieces"], promotion: ["notation.captures", "movement.pawn-race"],
    castling: ["notation.pieces", "tactic.king-safety"], "en-passant": ["notation.captures"],
    numbers: ["notation.pieces"], results: ["notation.checks", "tactic.stalemate"],
    annotations: ["notation.pieces"], "annotation-nuance": ["notation.annotations"],
  },
};

export const curriculumPlan: Concept[] = [
  ...foundationTopics.map(topic => group(topic.conceptId,
    topic.conceptId === "board.coordinates" ? ["board.files", "board.ranks"] : [], topic.activities.map(missionById))),
  group("vision.coordinates", ["board.coordinates"], [...visionCatalog, ...parentVisionCatalog]),
  ...pieceTopics.flatMap(({ piece, activities }) => [
    group(`recognition.${piece}`, [], activities.filter(m => m.kind === "piece")),
    group(`movement.${piece}`, [`recognition.${piece}`], [...activities.filter(m => m.kind === "movement"),
      ...fluencyCatalog.filter(m => m.piece === piece)]),
  ]),
  ...(["knight", "rook", "bishop"] as const).map(kind =>
    group(`movement.${kind}-route`, [`movement.${kind}`], catalog.filter(m => m.kind === kind))),
  group("movement.pawn-race", ["movement.pawn"], catalog.filter(m => m.kind === "pawn")),
  group("interaction.danger", pieceTeachingOrder.map(piece => `movement.${piece}`),
    catalog.filter(m => m.kind === "danger")),
  group("tactic.fork", ["tactic.king-safety", "movement.knight", "interaction.attack"], catalog.filter(m => m.kind === "fork")),
  ...challengeTopics.interaction.map(({ id }) => group(`interaction.${id}`, prerequisites.interaction[id],
    catalog.filter(m => m.kind === "interaction" && m.topic === id))),
  ...challengeTopics.tactic.map(({ id }) => group(`tactic.${id}`, prerequisites.tactic[id],
    catalog.filter(m => m.kind === "tactic" && m.topic === id))),
  ...notationTopics.map(({ id }) => group(`notation.${id}`, prerequisites.notation[id],
    catalog.filter(m => m.kind === "notation" && m.topic === id))),
  group("treasure.piece-value", pieceTeachingOrder.map(piece => `recognition.${piece}`),
    treasureMissions.filter(({ example }) => example.kind === "match" || example.kind === "balance")),
  group("treasure.safe-capture", ["treasure.piece-value", "interaction.attack", "tactic.king-safety"],
    treasureMissions.filter(({ example }) => example.kind === "free-cookie")),
  group("treasure.exchange", ["treasure.safe-capture"],
    treasureMissions.filter(({ example }) => example.kind === "poisoned-cookie" || example.kind === "good-deal")),
];

function side(m: RegisteredMission): "white" | "black" | "none" {
  if (m.kind === "treasure") {
    return "fen" in m.example ? m.example.fen.split(" ")[1] === "w" ? "white" : "black" : "none";
  }
  if (isFluency(m)) return m.side;
  if (m.kind === "notation") return notationGame(m).turn() === "w" ? "white" : "black";
  if (m.kind === "piece" || m.kind === "coordinate" || m.kind === "danger") return "none";
  return "white";
}

function resolveExercise(item: Exercise, id: string, m: RegisteredMission) {
  if (isGuided(m) !== (item.variant.kind === "guided")) throw new Error(`Guidance mismatch: ${m.id}`);
  return {
    ...item, conceptId: id, worldId: worldDefinitionFor(m).id, side: side(m),
    mode: m.kind === "treasure" ? "staged" : isParentVision(m.id) ? "parent" : isVision(m.id) ? "round" : "world",
    format: m.kind === "treasure" ? `treasure-${m.example.kind}` : isFluency(m) ? `fluency-${m.task.kind}` : m.kind === "movement" ? m.objective : m.kind,
  } as const;
}

function orderConcepts(concepts: Map<string, Concept>) {
  const visiting = new Set<string>(), ordered = new Set<string>();
  function visit(id: string) {
    if (ordered.has(id)) return;
    if (visiting.has(id)) throw new Error(`Prerequisite cycle: ${id}`);
    const node = concepts.get(id);
    if (!node) throw new Error(`Missing prerequisite: ${id}`);
    visiting.add(id);
    node.prerequisites.forEach(visit);
    visiting.delete(id);
    ordered.add(id);
  }
  concepts.forEach(node => visit(node.id));
  return [...ordered];
}

export function buildCurriculum(plan: Concept[], available: readonly RegisteredMission[] = registeredMissions) {
  const missions = new Map(available.map(m => [m.id, m]));
  if (missions.size !== available.length) throw new Error("Duplicate registered activity");
  const concepts = new Map<string, Concept>();
  const activities = new Map<string, ReturnType<typeof resolveExercise>>();
  for (const entry of z.array(concept).parse(plan)) {
    if (concepts.has(entry.id)) throw new Error(`Duplicate concept: ${entry.id}`);
    concepts.set(entry.id, entry);
    for (const item of entry.exercises) {
      const m = missions.get(item.activityId);
      if (!m) throw new Error(`Unavailable activity: ${item.activityId}`);
      if (activities.has(m.id)) throw new Error(`Duplicate mapping: ${m.id}`);
      activities.set(m.id, resolveExercise(item, entry.id, m));
    }
  }
  for (const id of missions.keys()) if (!activities.has(id)) throw new Error(`Unmapped activity: ${id}`);

  function lookup({ activityId, contentVersion }: ActivityRef) {
    const entry = activities.get(activityId);
    if (!entry || entry.contentVersion !== contentVersion) throw new Error(`Unavailable activity: ${activityId}@${contentVersion}`);
    return entry;
  }
  function forConcept(id: string) {
    const node = concepts.get(id);
    if (!node) throw new Error(`Unknown concept: ${id}`);
    return node.exercises.map(lookup);
  }

  const transferIds = new Set<string>();
  for (const item of activities.values()) {
    if (item.variant.kind !== "transfer") continue;
    if (transferIds.has(item.variant.id)) throw new Error(`Duplicate transfer: ${item.variant.id}`);
    transferIds.add(item.variant.id);
    const source = lookup(item.variant.from);
    const example = missions.get(source.activityId)!, transfer = missions.get(item.activityId)!;
    if (source.conceptId !== item.conceptId || source.variant.kind !== "example" ||
        example.kind !== "movement" || transfer.kind !== "movement" || example.piece !== transfer.piece) {
      throw new Error(`Invalid transfer: ${item.activityId}`);
    }
    if (isFluency(transfer)) {
      if (!isFluency(example) || example.stage !== "choose" || transfer.stage !== "transfer" ||
        transfer.occupants.length < 3 || example.from === transfer.from) throw new Error(`Invalid transfer: ${item.activityId}`);
      continue;
    }
    if (example.objective !== "trace" || transfer.objective !== "trace") throw new Error(`Invalid transfer: ${item.activityId}`);
    const repeatedBoard = forConcept(item.conceptId).some(other => {
      const board = missions.get(other.activityId)!;
      return board.id !== transfer.id && board.kind === "movement" && !isFluency(board) &&
        board.piece === transfer.piece && board.from === transfer.from;
    });
    if (repeatedBoard) throw new Error(`Repeated transfer board: ${transfer.id}`);
  }

  return {
    recommendedOrder: orderConcepts(concepts), lookup, forConcept,
    freeBoard: { mode: "free", scored: false } as const,
  };
}

export const curriculum = buildCurriculum(curriculumPlan);
