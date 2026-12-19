import { z } from "zod";
import { foundationTopics, pieceTopics } from "./curriculum";
import { defenseConcept } from "./defense";
import { endgameConcept } from "./endgame";
import {
  catalog, challengeTopics, defenseMissions, endgameMissions, fluencyCatalog, isFluency, isGuided, isParentVision, isVision, missionById,
  mastersMissions, mixedMissions, openingMissions, parentVisionCatalog, pieceTeachingOrder, registeredMissions, strategyMissions, treasureMissions, visionCatalog,
  visionLabCatalog, worldDefinitionFor, type Mission,
} from "./engine";
import { notationGame, notationTopic, notationTopics } from "./notation";
import { mastersTopic } from "./masters";
import { openingCardFor, openingRecallTopic } from "./openingAcademy";
import { strategyIdeas, type StrategyMission } from "./strategy";
import type { VisionCard } from "./visionLab";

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

const labTransfers: Partial<Record<string, string>> = {
  "vision-lab-rebuild-03": "vision-lab-rebuild-02",
  "vision-lab-rebuild-04": "vision-lab-rebuild-02",
  "vision-lab-change-04": "vision-lab-change-02",
  "vision-lab-pattern-04": "vision-lab-pattern-03",
  "vision-lab-defender-03": "vision-lab-defender-02",
  "vision-lab-safe-04": "vision-lab-safe-02",
};

function describeExercise(m: Mission): Exercise {
  const ref = { activityId: m.id, contentVersion: 1 } as const;
  if (m.kind === "masters") return {
    ...ref, stage: m.source ? "apply" : "practice", difficulty: m.stretch ? "challenge" : "standard",
    variant: m.source ? { kind: "transfer", id: m.id, from: { activityId: m.source, contentVersion: 1 } } : { kind: "example" },
  };
  if (m.kind === "strategy") {
    if (m.role === "compare") return { ...ref, stage: "introduce", difficulty: "introductory", variant: { kind: "guided" } };
    return { ...ref, stage: "apply", difficulty: "standard", variant: { kind: "example" } };
  }
  if (m.kind === "opening") {
    const card = openingCardFor(m.id);
    if (card.kind === "copy") return { ...ref, stage: "introduce", difficulty: "introductory", variant: { kind: "guided" } };
    if (card.kind === "setup") return { ...ref, stage: "introduce", difficulty: "introductory", variant: { kind: "example" } };
    return { ...ref, stage: card.topic === "look-again" ? "apply" : "practice", difficulty: card.topic === "look-again" ? "challenge" : "standard",
      variant: { kind: "example" } };
  }
  if (m.kind === "mixed") {
    if (m.stage === "guide") return { ...ref, stage: "introduce", difficulty: "introductory", variant: { kind: "guided" } };
    if (m.stage === "match") return { ...ref, stage: "practice", difficulty: "standard", variant: { kind: "example" } };
    const source = mixedMissions.find(board => board.topic === m.topic && board.stage === "match");
    if (!source && m.topic !== "rescue" && m.topic !== "calculation") throw new Error(`Missing pattern match: ${m.id}`);
    return { ...ref, stage: "apply", difficulty: "challenge", variant: source
      ? { kind: "transfer", id: m.id, from: { activityId: source.id, contentVersion: 1 } } : { kind: "example" } };
  }
  if (m.kind === "treasure") return m.example.guided
    ? { ...ref, stage: "introduce", difficulty: "introductory", variant: { kind: "guided" } }
    : { ...ref, stage: "fen" in m.example ? "apply" : "practice", difficulty: "standard", variant: { kind: "example" } };
  if (m.kind === "vision-lab") {
    const source = labTransfers[m.id];
    if (source) return { ...ref, stage: "apply", difficulty: "challenge", variant: {
      kind: "transfer", id: m.id, from: { activityId: source, contentVersion: 1 },
    } };
    const stage = m.card.stage === "start" ? "introduce" : m.card.stage === "transfer" ? "apply" : "practice";
    return { ...ref, stage, difficulty: stage === "introduce" ? "introductory" : stage === "apply" ? "challenge" : "standard",
      variant: { kind: "example" } };
  }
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

function group(id: string, prerequisites: string[], missions: Mission[]): Concept {
  return { id, prerequisites, exercises: missions.map(describeExercise) };
}

const labConcepts = {
  rebuild: ["vision.memory", ["board.coordinates"]],
  change: ["vision.changes", ["vision.memory"]],
  pattern: ["vision.patterns", ["vision.memory"]],
  ghost: ["vision.move-prediction", ["movement.rook", "movement.bishop", "movement.knight", "movement.pawn"]],
  defender: ["vision.defenders", ["vision.move-prediction", "interaction.defend"]],
  safe: ["vision.safe-squares", ["vision.move-prediction", "interaction.danger"]],
} as const satisfies Record<VisionCard["kind"], readonly [string, readonly string[]]>;

const prerequisites = {
  strategy: {
    "knight-room": ["movement.knight", "interaction.danger"],
    "bishop-room": ["movement.bishop", "movement.pawn"],
    "open-file": ["movement.rook", "board.files"],
    "find-a-job": ["movement.bishop", "movement.rook"],
    "protect-a-friend": ["defense.protect-a-piece"],
    "king-shelter": ["tactic.king-safety", "movement.pawn"],
    "pawn-neighbors": ["movement.pawn"],
    "pawn-chain": ["movement.pawn", "interaction.defend"],
    "room-to-grow": ["movement.pawn"],
  } satisfies Record<StrategyMission["idea"], string[]>,
  opening: {
    setup: ["board.shade"], principles: ["opening.setup", "movement.pawn", "movement.knight", "movement.bishop"],
    "adapt-to-reply": ["opening.principles"], "mate-defense": ["opening.principles", "tactic.checkmate"],
  },
  endgame: {
    "active-king": ["tactic.king-safety", "movement.pawn-race"],
    "safe-promotion": ["endgame.active-king", "tactic.stalemate"],
    "ladder-mate": ["movement.rook", "tactic.checkmate"],
    "queen-and-king": ["movement.queen", "tactic.stalemate", "tactic.checkmate"],
    opposition: ["endgame.active-king"],
    "rook-mate": ["endgame.ladder-mate", "endgame.opposition"],
  } satisfies Record<ReturnType<typeof endgameConcept>, string[]>,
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
  group("defense.protect-a-piece", ["interaction.defend", "treasure.safe-capture"],
    defenseMissions.filter(m => defenseConcept(m) === "protect-a-piece")),
  group("defense.escape-check", ["defense.protect-a-piece", "tactic.check"], defenseMissions.filter(m => m.goal === "escape")),
  group("defense.castling", ["defense.escape-check", "movement.rook"], defenseMissions.filter(m => m.goal === "castle")),
  ...Array.from(new Set(mixedMissions.map(board => board.topic)), topic =>
    group(`mixed.${topic}`, ["treasure.exchange", "defense.escape-check", "tactic.checkmate"],
      mixedMissions.filter(board => board.topic === topic))),
  ...Object.entries(prerequisites.endgame).map(([id, requires]) => group(`endgame.${id}`, requires,
    endgameMissions.filter(m => endgameConcept(m) === id))),
  ...Object.entries(prerequisites.opening).map(([topic, requires]) => group(`opening.${topic}`, requires,
    openingMissions.filter(m => openingRecallTopic(openingCardFor(m.id)) === topic))),
  ...strategyIdeas.map(idea => group(`strategy.${idea}`, prerequisites.strategy[idea],
    strategyMissions.filter(m => m.idea === idea))),
  ...Object.entries({
    material: ["treasure.safe-capture"], mate: ["tactic.checkmate"], rescue: ["defense.protect-a-piece"],
    activity: ["strategy.open-file", "strategy.knight-room"],
  }).map(([topic, requires]) => group(`masters.${topic}`, requires, mastersMissions.filter(m => mastersTopic(m) === topic))),
  ...Object.entries(labConcepts).map(([kind, [id, requires]]) => group(id, [...requires],
    visionLabCatalog.filter(m => m.card.kind === kind))),
];

function side(m: Mission): "white" | "black" | "none" {
  if (m.kind === "opening") {
    const card = openingCardFor(m.id);
    return card.kind === "setup" ? "none" : card.side === "w" ? "white" : "black";
  }
  if (m.kind === "defense" || m.kind === "endgame" || m.kind === "mixed" || m.kind === "strategy" || m.kind === "masters")
    return m.fen.split(" ")[1] === "w" ? "white" : "black";
  if (m.kind === "treasure") {
    return "fen" in m.example ? m.example.fen.split(" ")[1] === "w" ? "white" : "black" : "none";
  }
  if (m.kind === "vision-lab") {
    if (m.card.kind === "defender") return m.card.missing.color;
    if (m.card.kind === "ghost" || m.card.kind === "safe") {
      const { actor, board } = m.card;
      const piece = board.find(piece => piece.square === actor);
      if (!piece) throw new Error(`Missing Lab actor: ${m.id}`);
      return piece.color;
    }
    return "none";
  }
  if (isFluency(m)) return m.side;
  if (m.kind === "notation") return notationGame(m).turn() === "w" ? "white" : "black";
  if (m.kind === "piece" || m.kind === "coordinate" || m.kind === "danger") return "none";
  return "white";
}

function resolveExercise(item: Exercise, id: string, m: Mission) {
  if (isGuided(m) !== (item.variant.kind === "guided")) throw new Error(`Guidance mismatch: ${m.id}`);
  return {
    ...item, conceptId: id, worldId: worldDefinitionFor(m).id, side: side(m),
    mode: m.kind === "vision-lab" ? "lab" : isParentVision(m.id) ? "parent" : isVision(m.id) ? "round" : "world",
    format: m.kind === "mixed" ? (m.stage === "move" ? "mixed-move" : "mixed-match") :
      m.kind === "defense" || m.kind === "endgame" ? `${m.kind}-${m.goal}` :
      m.kind === "strategy" ? `strategy-${m.idea}` :
      m.kind === "opening" ? `opening-${openingCardFor(m.id).kind}` :
      m.kind === "vision-lab" ? `vision-lab-${m.card.kind}` : m.kind === "treasure" ? `treasure-${m.example.kind}` :
      isFluency(m) ? `fluency-${m.task.kind}` : m.kind === "movement" ? m.objective : m.kind,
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

function labRelation(card: VisionCard) {
  if (card.kind === "change") return `change-${card.change}`;
  if (card.kind === "pattern") return `pattern-${card.transform}`;
  if (card.kind === "defender") return `defender-${card.missing.type}`;
  if (card.kind === "ghost" || card.kind === "safe") {
    const { actor, board } = card;
    return `${card.kind}-${board.find(p => p.square === actor)?.type}`;
  }
  return card.kind;
}

export function isLabRevisit(source: Exercise, candidate: Exercise) {
  const difficulty = { introductory: 0, standard: 1, challenge: 2 };
  if (difficulty[candidate.difficulty] > difficulty[source.difficulty]) return false;
  const previous = missionById(source.activityId), next = missionById(candidate.activityId);
  return previous.kind === "vision-lab" && next.kind === "vision-lab" && labRelation(previous.card) === labRelation(next.card);
}

function labPosition(card: VisionCard) {
  return card.board.map(piece => `${piece.square}:${piece.color}:${piece.type}`).sort().join("|");
}

export function buildCurriculum(plan: Concept[], available: readonly Mission[] = registeredMissions) {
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
    if (source.conceptId !== item.conceptId || source.variant.kind !== "example") {
      throw new Error(`Invalid transfer: ${item.activityId}`);
    }
    if (transfer.kind === "masters") {
      if (example.kind !== "masters" || example.id !== transfer.source || mastersTopic(example) !== mastersTopic(transfer) ||
          example.fen.split(" ")[0] === transfer.fen.split(" ")[0]) throw new Error(`Invalid transfer: ${item.activityId}`);
      continue;
    }
    if (transfer.kind === "mixed") {
      if (example.kind !== "mixed" || example.stage !== "match" || transfer.stage !== "move" ||
          example.topic !== transfer.topic || example.fen.split(" ")[0] === transfer.fen.split(" ")[0]) {
        throw new Error(`Invalid transfer: ${item.activityId}`);
      }
      continue;
    }
    if (transfer.kind === "vision-lab") {
      if (example.kind !== "vision-lab" || transfer.card.stage !== "transfer" ||
          labRelation(example.card) !== labRelation(transfer.card)) {
        throw new Error(`Invalid transfer: ${item.activityId}`);
      }
      const position = labPosition(transfer.card);
      if (forConcept(item.conceptId).some(other => {
        const peer = missions.get(other.activityId);
        return peer?.kind === "vision-lab" && peer.id !== transfer.id && labPosition(peer.card) === position;
      })) throw new Error(`Repeated transfer board: ${transfer.id}`);
      continue;
    }
    if (example.kind !== "movement" || transfer.kind !== "movement" || example.piece !== transfer.piece) {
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
