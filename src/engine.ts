import { z } from "zod";
import { activities as firstTrail, isDark, squares } from "./game";
import authored from "../content/worlds.json";
import foundations from "../content/foundations.json";
import movement from "../content/movement.json";
import movementFluency from "../content/movement-fluency.json";
import deferred from "../content/deferred.json";
import defense from "../content/defense.json";
import mixed from "../content/mixed-tactics.json";
import { mixedSchema, validateMixedPack, type MixedMission } from "./mixedTactics";
import { defenseConcept, defenseSchema, validateDefensePack } from "./defense";
import { openingAcademy, openingCardFor, openingTopic, openingTopicNames, validateOpeningAcademy, type MoveKey } from "./openingAcademy";
import endgame from "../content/endgame.json";
import { endgameConcept, endgameSchema, validateEndgames } from "./endgame";
import strategy from "../content/strategy.json";
import masters from "../content/masters.json";
import { mastersSchema, mastersTopic, mastersTopics, validateMasters } from "./masters";
import { strategyIdeaNames, strategySchema, strategyWorld, validateStrategyPack, type StrategyMission } from "./strategy";
import { fluencyActor, fluencyDrillSchema, fluencyObjectiveSchema, matchesFluencyAnswer, validateFluencyPack } from "./movementFluency";
import { attacks, clearRay, illustratedMove, legalMoves, pieceNames, pieceSchema, squareSchema, xy, type Piece } from "./movementGeometry";
import { notationExamples, notationExampleSchema, notationTopic, validateNotation } from "./notation";
import { treasureCatalog, treasureLesson, treasureSchema, validateTreasurePack } from "./treasureTraders";
import { validateVisionPack, visionCardSchema, visionLab, type VisionCard } from "./visionLab";

export { attacks, legalMoves, pieceNames, type Piece } from "./movementGeometry";
const common = {
  id: z.string().min(1), title: z.string().min(1), instruction: z.string().min(1),
  hint: z.string().min(1), introduction: z.string().min(1),
};
const legacyMovement = z.strictObject({
  ...common, kind: z.literal("movement"), piece: z.enum(pieceNames), from: squareSchema,
  objective: z.enum(["trace", "destinations"]), choices: z.array(squareSchema).min(1).max(4), guided: z.boolean(),
});
const fluencyMovement = fluencyDrillSchema.omit({ objective: true, pieces: true }).extend({
  kind: z.literal("movement"), objective: z.literal("fluency"), task: fluencyObjectiveSchema,
  introduction: common.introduction, guided: z.boolean(), occupants: z.array(pieceSchema),
});
const visionLabMissionSchema = z.strictObject({ ...common, kind: z.literal("vision-lab"), card: visionCardSchema });
const openingMissionSchema = z.strictObject({ ...common, kind: z.literal("opening"),
  id: common.id.refine(id => openingAcademy.some(card => card.id === id), "Unknown opening activity."),
  history: z.array(z.custom<MoveKey>(code => typeof code === "string" && /^[a-h][1-8][a-h][1-8]$/.test(code))).max(20).optional(),
});
export const missionSchema = z.discriminatedUnion("kind", [
  mastersSchema,
  strategySchema,
  mixedSchema,
  endgameSchema,
  defenseSchema,
  visionLabMissionSchema,
  openingMissionSchema,
  notationExampleSchema.extend({ ...common, kind: z.literal("notation") }),
  z.strictObject({ ...common, kind: z.literal("treasure"), example: treasureSchema }),
  z.strictObject({ ...common, kind: z.literal("piece"), answer: z.enum(pieceNames) }),
  z.discriminatedUnion("objective", [legacyMovement, fluencyMovement]),
  z.strictObject({
    ...common, kind: z.literal("coordinate"),
    objective: z.enum(["square", "file", "rank", "dark", "light"]), value: z.string(),
    region: z.array(squareSchema).min(1), guided: z.boolean(),
  }),
  z.strictObject({
    ...common, kind: z.enum(["knight", "rook", "bishop"]),
    pieces: z.array(pieceSchema).min(1), from: squareSchema,
    targets: z.array(squareSchema).min(1), capture: z.boolean(), maxMoves: z.number().int().min(1).max(8),
  }),
  z.strictObject({ ...common, kind: z.literal("danger"), pieces: z.array(pieceSchema).min(2) }),
  z.strictObject({ ...common, kind: z.literal("fork"), pieces: z.array(pieceSchema).min(3), from: squareSchema }),
  z.strictObject({
    ...common, kind: z.literal("interaction"), topic: z.enum(["attack", "defend", "trade", "gambit"]),
    pieces: z.array(pieceSchema).min(2), from: squareSchema, target: squareSchema.optional(),
  }),
  z.strictObject({
    ...common, kind: z.literal("tactic"), topic: z.enum(["pin", "skewer", "battery", "discovered", "check", "checkmate", "stalemate", "king-safety"]),
    pieces: z.array(pieceSchema).min(2), from: squareSchema, target: squareSchema.optional(),
  }),
  z.strictObject({ ...common, kind: z.literal("pawn"), pieces: z.array(pieceSchema).min(2), maxTurns: z.number().int().min(2).max(40) }),
]);
export type Mission = z.infer<typeof missionSchema>;
export type TreasureMission = Extract<Mission, { kind: "treasure" }>;
export type Kind = Mission["kind"];
export type MovementMission = z.infer<typeof legacyMovement>;
export type FluencyMission = z.infer<typeof fluencyMovement>;
export const isFluency = (m: Mission): m is FluencyMission => m.kind === "movement" && m.objective === "fluency";
export function fluencyDrill({ task, id, piece, from, side, stage, occupants, title, instruction, hint }: FluencyMission) {
  return { id, piece, from, side, stage, pieces: occupants, title, instruction, hint, objective: task };
}
export type ChallengeMission = Extract<Mission, { kind: "interaction" | "tactic" }>;
export const pieceTeachingOrder = ["pawn", "rook", "knight", "bishop", "queen", "king"] as const;
export const challengeTopics = {
  interaction: [
    { id: "attack", name: "Attack", hint: "Make a safe move that puts pressure on an opposing piece." },
    { id: "defend", name: "Defend", hint: "Move a friendly piece so it protects the square your partner is on." },
    { id: "trade", name: "Trade", hint: "Look for a fair exchange: take an equal-value piece that can take you back." },
    { id: "gambit", name: "Gambit", hint: "Offer a pawn while creating a new threat against a more valuable piece." },
  ],
  tactic: [
    { id: "pin", name: "Pin", hint: "Line up a slider, an opposing piece, and that piece's king." },
    { id: "skewer", name: "Skewer", hint: "Put the opposing king in front of a more valuable piece on one line." },
    { id: "battery", name: "Battery", hint: "Line up two friendly sliders so they both aim at one target." },
    { id: "discovered", name: "Discovered attack", hint: "Move a blocker away to uncover a friendly slider's attack." },
    { id: "check", name: "Check", hint: "Make a legal move that attacks the opposing king." },
    { id: "checkmate", name: "Checkmate", hint: "Give check and leave the king with no safe move or escape." },
    { id: "stalemate", name: "Stalemate", hint: "Leave the opposing king not in check, but with no legal move." },
    { id: "king-safety", name: "Keep your king safe", hint: "Your king can step one square, but never into an attacked square." },
  ],
} as const;
export const movementRules: Record<Piece["type"], string> = {
  pawn: "White pawns go toward rank 8: one empty square forward, or two from rank 2 if both are empty. Pawns capture diagonally, but these empty-board games have no captures.",
  rook: "A rook moves straight along a file or rank. Trace each square in one unbroken line; a rook cannot turn or jump over pieces.",
  knight: "A knight jumps in an L: two squares one way and one sideways. The ribbon shows the shape of one jump, not extra moves. A knight can jump over pieces.",
  bishop: "A bishop moves diagonally, staying on the same square color. Trace each square along one diagonal; bishops cannot jump over pieces.",
  queen: "A queen combines rook and bishop movement: straight along a rank or file, or diagonally. It cannot turn or jump over pieces in one move.",
  king: "A king steps one square in any direction. These empty-board games teach the pattern only. In a real game, a king must also stay out of check; king safety comes later.",
};
export type Position = { pieces: Piece[]; actor: string; remaining: string[]; moves: number; passes: number; turn: "white" | "black"; result: "playing" | "won" | "lost" | "draw" };
export type Action = { from: string; to: string } | { pass: true };

export const lessons: Record<Kind, string> = {
  masters: "Look at both sides before choosing a move.",
  opening: "Set up the board, make a plan and look at the other team's reply.",
  strategy: "Look at two plans. What changes if the other side replies?",
  mixed: "Look at both sides. What could they do next?",
  endgame: "With just a few pieces left, what can your king help you do?",
  defense: "Look: is anything in danger? Choose a safe move. Imagine the reply.",
  "vision-lab": "Look closely and try the board at your own pace. Vision Lab boards use small groups of pieces, not a full chess game.",
  notation: "Read a move, play it on the board, then discover what each part of the notation says.",
  treasure: treasureLesson,
  piece: "Pieces have their own shapes. Either color can be any of the six pieces.",
  movement: "Trace a movement pattern, or choose reachable stars. These games use a single white piece on an otherwise empty board.",
  interaction: "Move one piece to make an attack, protect a partner, make a fair exchange or offer a gambit.",
  tactic: "Spot a pin, skewer, battery, discovered attack, check, checkmate or stalemate with safe king moves.",
  coordinate: "Letters name columns, called files. Numbers name rows, called ranks. White's home row is at the bottom.",
  knight: "The knight jumps two squares one way and one sideways. It can jump over pieces.",
  rook: "A rook travels along a row or column. It stops at a friendly piece, or captures the first enemy in its path.",
  bishop: "A bishop travels diagonally and stays on one square color. It cannot jump over pieces.",
  danger: "An attack reaches a square where a piece could capture. Look along lines and count knight jumps. Black pawns attack diagonally toward row 1.",
  fork: "A fork attacks two pieces at once. Move the knight so its next jumps reach at least two black pieces.",
  pawn: "White pawns move toward row 8; black toward row 1. Move one empty square forward, or two from the starting row if both squares are empty. Capture one square diagonally. First promotion wins. No en passant. Pass only when no pawn can move; two passes or the turn limit is a draw.",
};

const converted: Mission[] = firstTrail.map(m => {
  const base = { id: m.id, title: m.title, instruction: m.instruction, hint: m.hint, introduction: lessons[m.kind] };
  if (m.kind === "piece") return { ...base, kind: m.kind, answer: m.answer };
  if (m.kind === "coordinate") return { ...base, kind: m.kind, objective: "square", value: m.target, region: squares, guided: true };
  return { ...base, kind: "knight", from: m.from, targets: [m.target], capture: true, maxMoves: 1,
    pieces: [{ square: m.from, type: "knight", color: "white" }, ...[m.target, ...m.decoys].map(square => ({ square, type: "pawn" as const, color: "black" as const }))] };
});

export const dailyCatalog: Mission[] = [...converted, ...z.array(missionSchema).parse(authored)];
export const notationCatalog = notationExamples.map(example => ({
  ...example, kind: "notation" as const, introduction: notationTopic(example).lesson,
  instruction: "Select the moving piece, then its destination. Read one move at your own pace.",
  hint: notationTopic(example).lesson,
}));
export const fluencyCatalog: FluencyMission[] = validateFluencyPack(movementFluency).map(({ objective: task, pieces: occupants, ...drill }) => ({
  ...drill, task, occupants, kind: "movement", objective: "fluency", guided: drill.stage === "copy",
  introduction: "Look at how the pieces move and what blocks them. This movement drill does not test check.",
}));
export const treasureMissions: TreasureMission[] = treasureCatalog.map(example => ({
  kind: "treasure", id: example.id, title: example.title, instruction: example.instruction, hint: example.hint,
  introduction: treasureLesson, example,
}));
export const defenseMissions = z.array(defenseSchema).parse(defense);
export const endgameMissions = z.array(endgameSchema).parse(endgame);
export const mixedMissions = mixedSchema.array().parse(mixed);
export const openingMissions: z.infer<typeof openingMissionSchema>[] = openingAcademy.map(card => ({
  id: card.id, title: card.title, instruction: card.prompt, hint: card.hint, kind: "opening", introduction: lessons.opening,
}));
export const strategyMissions = z.array(strategySchema).parse(strategy);
export const mastersMissions = mastersSchema.array().parse(masters.map(({ from, ...board }) => ({
  ...board, kind: "masters", source: from,
})));
export type VisionLabMission = z.infer<typeof visionLabMissionSchema>;
export const visionLabCatalog: VisionLabMission[] = visionLab.map(card => ({
  id: card.id, title: card.title, instruction: card.instruction, hint: card.hint,
  kind: "vision-lab", card, introduction: lessons["vision-lab"],
}));
export const catalog: Mission[] = [...dailyCatalog, ...z.array(missionSchema).parse(foundations), ...z.array(missionSchema).parse(movement), ...z.array(missionSchema).parse(deferred), ...notationCatalog, ...fluencyCatalog, ...treasureMissions, ...defenseMissions, ...endgameMissions, ...mixedMissions, ...openingMissions, ...strategyMissions, ...mastersMissions];
export const movementActivities = (piece: Piece["type"]) => catalog.filter((m): m is MovementMission => m.kind === "movement" && !isFluency(m) && m.piece === piece);
export const isGuided = (m: Mission) => m.kind === "treasure" ? m.example.guided :
  m.kind === "mixed" ? m.stage === "guide" :
  m.kind === "opening" ? openingCardFor(m.id).kind === "copy" :
  m.kind === "strategy" ? m.role === "compare" :
  (m.kind === "coordinate" || m.kind === "movement" || m.kind === "notation" || m.kind === "defense" || m.kind === "endgame") && m.guided;
export const visionTargets = ["a4", "b4", "h8", "f2", "h1", "c6", "a8", "e3", "a1", "g7", "d5", "f8"] as const;
export const visionRoundSize = 4;
export const visionCatalog: Mission[] = visionTargets.map(value => ({
  id: `vision-${value}`, kind: "coordinate", title: `Vision practice: ${value}`, objective: "square",
  value, region: squares, guided: false,
  introduction: "The letter names a file. The number names a rank. The names stay the same when the board turns.",
  instruction: `Place your marker on ${value}.`,
  hint: `Find the letter ${value[0]} along the bottom and the number ${value[1]} at the left. Follow that column and row until they meet.`,
}));
const visionIds = new Set(visionCatalog.map(m => m.id));
export const parentVisionCatalog: Mission[] = squares.map(value => ({
  id: `parent-vision-${value}`, kind: "coordinate", title: "Grown-up's coordinate", objective: "square",
  value, region: squares, guided: false,
  introduction: "Listen to the square your grown-up called, then place a marker where its letter and number meet.",
  instruction: "Place your marker on the square your grown-up called.",
  hint: "Listen for the file letter and rank number. Follow them until they meet.",
}));
const parentVisionIds = new Set(parentVisionCatalog.map(m => m.id));
export const isParentVision = (id: string) => parentVisionIds.has(id);
export const isVision = (id: string) => visionIds.has(id) || isParentVision(id);
export const parentVisionMission = (square: string) => {
  const mission = parentVisionCatalog.find(m => m.kind === "coordinate" && m.value === square);
  if (!mission) throw new Error(`Unknown board square: ${square}`);
  return mission;
};
export function visionRoundIds(round: number) {
  const start = (round % (visionTargets.length / visionRoundSize)) * visionRoundSize;
  return visionCatalog.slice(start, start + visionRoundSize).map(m => m.id);
}
export const registeredMissions = [...catalog, ...visionCatalog, ...parentVisionCatalog, ...visionLabCatalog];
const missions = new Map(registeredMissions.map(m => [m.id, m]));
export const missionById = (id: string): Mission => {
  const mission = missions.get(id);
  if (!mission) throw new Error(`Unknown activity: ${id}`);
  return mission;
};
export const skills = [
  { id: "pieces", name: "Piece spotter", kind: "piece" },
  { id: "board", name: "Board explorer", kind: "coordinate" },
  { id: "knight", name: "Knight jumper", kind: "knight" },
  { id: "rook", name: "Rook traveler", kind: "rook" },
  { id: "bishop", name: "Diagonal explorer", kind: "bishop" },
  { id: "danger", name: "Danger detective", kind: "danger" },
  { id: "fork", name: "Double trouble", kind: "fork" },
  { id: "pawn", name: "Pawn pioneer", kind: "pawn" },
  { id: "route-planner", name: "Castle route planner", kind: "rook" },
  { id: "threat-reader", name: "Tactical explorer", kind: "danger" },
] as const;
const visionLabSkillNames = {
  "vision-lab-rebuild": "Board memory",
  "vision-lab-change": "Board scanning",
  "vision-lab-pattern": "Pattern matching",
  "vision-lab-ghost": "Move prediction",
  "vision-lab-defender": "Finding defenders",
  "vision-lab-safe": "Finding safe squares",
} as const satisfies Record<`vision-lab-${VisionCard["kind"]}`, string>;
export type SkillId = (typeof skills)[number]["id"] | "treasure" | `mixed-${MixedMission["topic"]}` | `defense-${ReturnType<typeof defenseConcept>}` |
  `masters-${keyof typeof mastersTopics}` |
  `endgame-${ReturnType<typeof endgameConcept>}` | `opening-${keyof typeof openingTopicNames}` | `strategy-${StrategyMission["idea"]}` | `movement-${Piece["type"]}` |
  `interaction-${(typeof challengeTopics.interaction)[number]["id"]}` | `tactic-${(typeof challengeTopics.tactic)[number]["id"]}` |
  `notation-${(typeof notationCatalog)[number]["topic"]}` | keyof typeof visionLabSkillNames;
export function skillName(id: string) {
  const mastersName = Object.entries(mastersTopics).find(([topic]) => id === `masters-${topic}`);
  if (mastersName) return `Puzzle Masters: ${mastersName[1]}`;
  if (id.startsWith("mixed-")) return `Tactics: ${id.slice(6)}`;
  const strategyName = Object.entries(strategyIdeaNames).find(([key]) => id === `strategy-${key}`);
  if (strategyName) return strategyName[1];
  if (id.startsWith("endgame-")) {
    const name = id.slice("endgame-".length).replaceAll("-", " ");
    return name.charAt(0).toUpperCase() + name.slice(1);
  }
  if (id === "defense-protect-a-piece") return "Protect a piece";
  if (id === "defense-escape-check") return "Escape check";
  if (id === "defense-castling") return "Castling";
  if (id === "treasure") return "Treasure Traders";
  const openingSkill = Object.entries(openingTopicNames).find(([topic]) => id === `opening-${topic}`);
  if (openingSkill) return openingSkill[1];
  if (id.startsWith("vision-lab-")) {
    const skill = Object.entries(visionLabSkillNames).find(([key]) => key === id);
    if (skill) return skill[1];
  }
  if (id.startsWith("notation-")) {
    const example = notationCatalog.find(example => id === `notation-${example.topic}`);
    if (example) return `${notationTopic(example).name} notation`;
  }
  const piece = pieceNames.find(piece => id === `movement-${piece}`);
  if (piece) return `${piece[0].toUpperCase()}${piece.slice(1)} movement`;
  const kind = id.startsWith("interaction-") ? "interaction" : id.startsWith("tactic-") ? "tactic" : undefined;
  const topic = kind ? id.slice(kind.length + 1) : "";
  const challenge = kind ? challengeTopics[kind].find(entry => entry.id === topic)?.name : undefined;
  return challenge ? `${challenge} practice` : skills.find(skill => skill.id === id)?.name ?? id;
}
export function missionSkills(m: Mission): SkillId[] {
  if (m.kind === "masters") return [`masters-${mastersTopic(m)}`];
  if (m.kind === "opening") return [`opening-${openingTopic(openingCardFor(m.id))}`];
  if (m.kind === "strategy") return [`strategy-${m.idea}`];
  if (m.kind === "mixed") return [`mixed-${m.topic}`];
  if (m.kind === "endgame") return [`endgame-${endgameConcept(m)}`];
  if (m.kind === "defense") return [`defense-${defenseConcept(m)}`];
  if (m.kind === "treasure") return ["treasure"];
  if (m.kind === "vision-lab") return [`vision-lab-${m.card.kind}`];
  if (m.kind === "notation") return [`notation-${m.topic}`];
  if (m.kind === "movement") return [`movement-${m.piece}`];
  if (m.kind === "interaction") return [`interaction-${m.topic}`];
  if (m.kind === "tactic") return [`tactic-${m.topic}`];
  const root = skills.find(s => s.kind === m.kind)!;
  return [root.id];
}
export const badgeCriteria = (id: string) => id === "route-planner"
  ? "Three distinct independent rook/bishop routes across two sessions, including both piece types."
  : id === "threat-reader"
    ? "Three distinct independent danger/fork missions across two sessions, including both activity types."
    : "Three distinct independently completed activities for this skill across at least two sessions.";
// Tower credit and the names on saved journeys predate readiness worlds.
export const towerTrails = [
  { name: "Foundation garden", kinds: ["coordinate", "notation"] },
  { name: "Piece Parade", kinds: ["piece", "movement"] },
  { name: "Movement Forest", kinds: ["knight", "rook", "bishop"] },
  { name: "Pawn Paths", kinds: ["pawn"] },
  { name: "Interactions Garden", kinds: ["danger", "interaction", "treasure"] },
  { name: "Tactics Trail", kinds: ["fork", "tactic", "defense", "endgame", "mixed", "opening", "strategy", "masters"] },
] as const satisfies readonly { name: string; kinds: readonly Kind[] }[];
export function towerFor(kind: Kind) {
  const trail = towerTrails.find(t => t.kinds.some(k => k === kind));
  if (!trail) throw new Error(`No tower trail for activity kind: ${kind}`);
  return trail.name;
}

export const readinessLevels = [
  { name: "Little Explorer", worlds: [
    { id: "playground", name: "Chess Playground", art: "pawn" },
    { id: "lines", name: "Straight & Diagonal Kingdom", art: "bishop" },
    { id: "jumps", name: "Jumping Island", art: "knight" },
    { id: "royals", name: "Royal Village", art: "queen" },
  ] },
  { name: "Chess Adventurer", worlds: [
    { id: "vision", name: "Vision Valley", art: "bishop" },
    { id: "treasure", name: "Treasure Traders", art: "rook" },
    { id: "guardian", name: "Guardian Forest", art: "pawn" },
    { id: "rescue", name: "King Rescue", art: "king" },
  ] },
  { name: "Chess Detective", worlds: [
    { id: "patterns", name: "Pattern Academy", art: "knight" },
    { id: "tactics", name: "Tactics Mountain", art: "king" },
    { id: "thinking", name: "Thinking Island", art: "bishop" },
    { id: "endgame", name: "Endgame Valley", art: "pawn" },
  ] },
  { name: "Chess Champion", worlds: [
    { id: "opening", name: "Opening Academy", art: "pawn" },
    { id: "strategy", name: "Strategy Kingdom", art: "rook" },
    { id: "puzzles", name: "Puzzle Masters", art: "queen" },
    { id: "castle", name: "Championship Castle", art: "king" },
  ] },
] as const;
type WorldId = typeof readinessLevels[number]["worlds"][number]["id"];
const pieceWorld = {
  pawn: "playground", rook: "lines", bishop: "lines", knight: "jumps", queen: "royals", king: "royals",
} as const satisfies Record<Piece["type"], WorldId>;
function worldId(m: Mission): WorldId {
  switch (m.kind) {
    case "piece": return pieceWorld[m.answer];
    case "movement": return pieceWorld[m.piece];
    case "knight": case "rook": case "bishop": case "pawn": return pieceWorld[m.kind];
    case "coordinate": return isVision(m.id) ? "vision" : "playground";
    case "notation": case "vision-lab": return "vision";
    case "danger": case "treasure": return "treasure";
    case "defense": return defenseConcept(m) === "protect-a-piece" ? "guardian" : "rescue";
    case "opening": return "opening";
    case "mixed": return m.stage === "move" ? "tactics" : "patterns";
    case "endgame": return "endgame";
    case "strategy": return strategyWorld(m);
    case "masters": return "puzzles";
    case "interaction": return ({ attack: "treasure", defend: "guardian", trade: "guardian", gambit: "tactics" } as const)[m.topic];
    case "fork": return "patterns";
    case "tactic": return ({
      "king-safety": "rescue", check: "rescue", pin: "patterns", skewer: "patterns",
      battery: "tactics", discovered: "tactics", checkmate: "tactics", stalemate: "tactics",
    } as const)[m.topic];
  }
}
export const worldDefinitions = readinessLevels.flatMap(level => level.worlds.map(world => ({
  ...world, level: level.name, activities: catalog.filter(m => worldId(m) === world.id),
}))).filter(world => world.activities.length > 0);
export const dailyKinds: Kind[] = ["piece", "coordinate", "knight", "rook", "bishop", "danger", "fork", "pawn"];
export const kinds: Kind[] = [...dailyKinds, "movement", "interaction", "tactic", "notation", "treasure", "vision-lab", "defense", "endgame", "mixed", "opening", "strategy", "masters"];
export function playableWorld(id: WorldId) {
  const world = worldDefinitions.find(definition => definition.id === id);
  if (!world) throw new Error(`World has no playable activities: ${id}`);
  return world;
}
export const worldDefinitionFor = (mission: Mission) => playableWorld(worldId(mission));
export const worldFor = (mission: Mission) => worldDefinitionFor(mission).name;

const material: Record<Piece["type"], number> = { pawn: 1, knight: 3, bishop: 3, rook: 5, queen: 9, king: 100 };
const sliders = (piece: Piece) => piece.type === "bishop" || piece.type === "rook" || piece.type === "queen";
function movedPieces(pieces: Piece[], from: string, to: string) {
  const moving = pieces.find(piece => piece.square === from);
  if (!moving) throw new Error("The moving piece is missing.");
  return pieces.filter(piece => piece.square !== to).map(piece => piece === moving ? { ...piece, square: to } : { ...piece });
}
export function isInCheck(pieces: Piece[], color: Piece["color"]): boolean {
  const king = pieces.find(piece => piece.color === color && piece.type === "king");
  return !!king && pieces.some(piece => piece.color !== color && attacks(piece, king.square, pieces));
}
export function safeMoves(piece: Piece, pieces: Piece[]): string[] {
  return legalMoves(piece, pieces).filter(to => {
    if (pieces.some(other => other.square === to && other.type === "king")) return false;
    return !isInCheck(movedPieces(pieces, piece.square, to), piece.color);
  });
}
function sameRay(from: string, middle: string, to: string) {
  const [x, y] = xy(from), [mx, my] = xy(middle), [tx, ty] = xy(to);
  const dx = Math.sign(tx - x), dy = Math.sign(ty - y);
  return (dx === 0 || dy === 0 || Math.abs(tx - x) === Math.abs(ty - y)) &&
    (mx - x) * dy === (my - y) * dx &&
    Math.abs(mx - x) + Math.abs(my - y) < Math.abs(tx - x) + Math.abs(ty - y);
}
function clearThrough(from: string, middle: string, to: string, pieces: Piece[]) {
  if (!sameRay(from, middle, to)) return false;
  const [x, y] = xy(from), [tx, ty] = xy(to), dx = Math.sign(tx - x), dy = Math.sign(ty - y);
  let sawMiddle = false;
  for (let a = x + dx, b = y + dy; a !== tx || b !== ty; a += dx, b += dy) {
    const square = `${String.fromCharCode(a + 97)}${b}`;
    if (square === middle) { sawMiddle = true; continue; }
    if (pieces.some(piece => piece.square === square)) return false;
  }
  return sawMiddle;
}
function givesPin(target: string, pieces: Piece[]) {
  const pinned = pieces.find(piece => piece.square === target);
  const king = pieces.find(piece => piece.color === "black" && piece.type === "king");
  if (!pinned || pinned.color !== "black" || pinned.type === "king" || !king) return false;
  return pieces.some(attacker => attacker.color === "white" && sliders(attacker) &&
    attacks(attacker, target, pieces) && clearThrough(attacker.square, target, king.square, pieces));
}
function givesSkewer(target: string, pieces: Piece[]) {
  const valuable = pieces.find(piece => piece.square === target);
  const king = pieces.find(piece => piece.color === "black" && piece.type === "king");
  if (!valuable || valuable.color !== "black" || valuable.type === "king" || !king) return false;
  return pieces.some(attacker => attacker.color === "white" && sliders(attacker) &&
    attacks(attacker, king.square, pieces) && clearThrough(attacker.square, king.square, target, pieces));
}
function givesBattery(target: string, pieces: Piece[]) {
  const enemy = pieces.find(piece => piece.square === target);
  if (!enemy || enemy.color !== "black") return false;
  const friendly = pieces.filter(piece => piece.color === "white" && sliders(piece));
  return friendly.some((front, i) => attacks(front, target, pieces) &&
    friendly.some((rear, j) => i !== j && attacks(rear, front.square, pieces) && sameRay(rear.square, front.square, target)));
}
function completesChallenge(mission: ChallengeMission, before: Position, move: Extract<Action, { from: string }>, after: Position) {
  const target = mission.target;
  const targetPiece = target && after.pieces.find(piece => piece.square === target);
  switch (mission.topic) {
    case "attack":
      return !!targetPiece && targetPiece.color === "black" &&
        !before.pieces.some(piece => piece.color === "white" && attacks(piece, target!, before.pieces)) &&
        after.pieces.some(piece => piece.color === "white" && attacks(piece, target!, after.pieces));
    case "defend":
      return !!targetPiece && targetPiece.color === "white" && !before.pieces.some(piece => piece.color === "white" &&
        piece.square !== target && attacks(piece, target!, before.pieces)) &&
        after.pieces.some(piece => piece.color === "white" && piece.square !== target && attacks(piece, target!, after.pieces));
    case "trade": {
      const captured = before.pieces.find(piece => piece.square === move.to);
      const moving = before.pieces.find(piece => piece.square === move.from);
      return !!captured && !!moving && captured.color === "black" && material[captured.type] === material[moving.type] &&
        after.pieces.some(piece => piece.color === "black" && safeMoves(piece, after.pieces).includes(move.to));
    }
    case "gambit": {
      const pawn = before.pieces.find(piece => piece.square === move.from);
      return pawn?.type === "pawn" && !!targetPiece && targetPiece.color === "black" && material[targetPiece.type] >= 3 &&
        after.pieces.some(piece => piece.color === "black" && piece.type === "pawn" && attacks(piece, move.to, after.pieces)) &&
        after.pieces.some(piece => piece.color === "white" && attacks(piece, target!, after.pieces));
    }
    case "pin": return !!target && givesPin(target, after.pieces);
    case "skewer": return !!target && givesSkewer(target, after.pieces);
    case "battery": return !!target && givesBattery(target, after.pieces);
    case "discovered": {
      const slider = before.pieces.find(piece => piece.color === "white" && sliders(piece) &&
        !attacks(piece, target ?? "", before.pieces) && attacks(piece, target ?? "", after.pieces));
      return !!slider && clearRay(slider.square, move.from, before.pieces) && clearRay(move.from, target!, before.pieces);
    }
    case "check": return isInCheck(after.pieces, "black");
    case "checkmate": return isInCheck(after.pieces, "black") &&
      !after.pieces.filter(piece => piece.color === "black").some(piece => safeMoves(piece, after.pieces).length);
    case "stalemate": return !isInCheck(after.pieces, "black") &&
      !after.pieces.filter(piece => piece.color === "black").some(piece => safeMoves(piece, after.pieces).length);
    case "king-safety": return before.pieces.find(piece => piece.square === move.from)?.type === "king" && !isInCheck(after.pieces, "white");
  }
}
export function movementPaths(m: Pick<MovementMission, "piece" | "from">, to: string): string[][] {
  const piece: Piece = { type: m.piece, square: m.from, color: "white" };
  return legalMoves(piece, [piece]).includes(to) ? illustratedMove(piece, to) : [];
}
export function movementDemoText(m: MovementMission, targets: string[]) {
  return m.objective === "trace"
    ? `Follow ${movementPaths(m, m.choices[0])[0].join(", ")}. Then check your path.`
    : `The movement arrows lead to ${targets.join(", ")}. Mark these stars, then check.`;
}
export function targetDemoText(targets: string[], multi: boolean) {
  return `Look for ${targets.join(", ")}.${multi ? " Select those squares, then check." : " Tap the star."}`;
}
export function movementDemonstration(m: MovementMission): string[][] {
  const piece: Piece = { type: m.piece, square: m.from, color: "white" };
  const paths = legalMoves(piece, [piece]).map(to => movementPaths(m, to)[0]);
  if (m.piece === "knight" || m.piece === "king") return paths;
  // Show the longest arrow in each direction instead of overlapping every shorter move.
  return paths.filter(path => !paths.some(other => other.length > path.length && path.every((square, i) => other[i] === square)));
}
export function correctMovementTrace(m: MovementMission | FluencyMission, path: string[]) {
  if (isFluency(m)) return m.task.kind === "trace" && matchesFluencyAnswer(fluencyDrill(m), path);
  return m.objective === "trace" &&
    movementPaths(m, m.choices[0]).some(route => route.length === path.length && route.every((square, i) => square === path[i]));
}
export function targetSquares(m: Mission): string[] {
  if (m.kind === "movement" && !isFluency(m)) return m.choices.filter(square => movementPaths(m, square).length > 0);
  if (m.kind === "coordinate") return m.region.filter(s =>
    m.objective === "square" ? s === m.value : m.objective === "file" ? s[0] === m.value :
      m.objective === "rank" ? s[1] === m.value : isDark(s) === (m.objective === "dark"));
  if (m.kind === "danger") return m.pieces.filter(p => p.color === "white" &&
    m.pieces.some(enemy => enemy.color === "black" && attacks(enemy, p.square, m.pieces))).map(p => p.square);
  return [];
}
export const exactTargets = (m: Mission, selection: string[]) => {
  const targets = targetSquares(m);
  return new Set(selection).size === selection.length && targets.length === selection.length && targets.every(s => selection.includes(s));
};
export function validBoardObjective(m: Extract<Mission, { kind: "coordinate" }> | MovementMission) {
  if (m.kind === "coordinate") return new Set(m.region).size === m.region.length && targetSquares(m).length > 0;
  const count = targetSquares(m).length;
  return new Set(m.choices).size === m.choices.length && !m.choices.includes(m.from) && count > 0 &&
    (m.objective === "trace" ? m.choices.length === 1 : m.choices.length === 4 && count < m.choices.length);
}
export function initialPosition(m: Mission): Position {
  if (isFluency(m)) {
    const pieces = m.occupants.map(p => ({ ...p }));
    if (m.task.kind !== "identify") pieces.unshift(fluencyActor(m));
    return { pieces, actor: m.from, remaining: [], moves: 0, passes: 0, turn: m.side, result: "playing" };
  }
  return { pieces: m.kind === "movement" ? [{ square: m.from, type: m.piece, color: "white" }] : "pieces" in m ? m.pieces.map(p => ({ ...p })) : [], actor: "from" in m ? m.from : "",
    remaining: "targets" in m ? [...m.targets] : [], moves: 0, passes: 0, turn: "white", result: "playing" };
}
export function actions(m: Mission, p: Position): Action[] {
  if (p.result !== "playing" || !("pieces" in m) || m.kind === "danger") return [];
  const movable = p.pieces.filter(piece => m.kind === "pawn" ? piece.color === p.turn : piece.square === p.actor);
  const moves = movable.flatMap(piece => (m.kind === "interaction" || m.kind === "tactic" ? safeMoves(piece, p.pieces) : legalMoves(piece, p.pieces))
    .map(to => ({ from: piece.square, to })));
  return m.kind === "pawn" && !moves.length ? [{ pass: true }] : moves;
}
export function step(m: Mission, previous: Position, action: Action): Position {
  if (!actions(m, previous).some(a => "pass" in a ? "pass" in action :
    !("pass" in action) && a.from === action.from && a.to === action.to)) throw new Error("That move is not allowed.");
  const next = { ...previous, remaining: [...previous.remaining], moves: previous.moves + 1 };
  if ("pass" in action) next.passes++;
  else {
    const moving = previous.pieces.find(p => p.square === action.from)!;
    next.pieces = movedPieces(previous.pieces, action.from, action.to);
    next.actor = action.to;
    next.passes = 0;
    if (m.kind === "pawn") {
      if (action.to[1] === (moving.color === "white" ? "8" : "1")) next.result = moving.color === "white" ? "won" : "lost";
    } else if (m.kind === "fork") {
      const knight = next.pieces.find(p => p.square === action.to)!;
      next.result = next.pieces.filter(p => p.color === "black" && attacks(knight, p.square, next.pieces)).length >= 2 ? "won" : "lost";
    } else if ("targets" in m) {
      next.remaining = next.remaining.filter(s => s !== action.to);
      if (!next.remaining.length) next.result = "won";
      else if (next.moves >= m.maxMoves) next.result = "lost";
    } else if (m.kind === "interaction" || m.kind === "tactic") {
      next.result = completesChallenge(m, previous, action, next) ? "won" : "lost";
    }
  }
  if (m.kind === "pawn") {
    next.turn = previous.turn === "white" ? "black" : "white";
    if (next.result === "playing" && (next.passes >= 2 || next.moves >= m.maxTurns)) next.result = "draw";
  }
  return next;
}
export function opponent(m: Mission, p: Position): Action {
  if (m.kind !== "pawn" || p.turn !== "black" || p.result !== "playing") throw new Error("Not a black pawn turn.");
  const rank = (a: Action) => "pass" in a ? -1 : a.to[1] === "1" ? 100 : (p.pieces.some(piece => piece.square === a.to) ? 20 : 0) + 8 - Number(a.to[1]);
  return actions(m, p).sort((a, b) => rank(b) - rank(a) || JSON.stringify(a).localeCompare(JSON.stringify(b)))[0];
}
export function play(m: Mission, p: Position, action: Action): Position {
  const next = step(m, p, action);
  return m.kind === "pawn" && next.result === "playing" && next.turn === "black" ? step(m, next, opponent(m, next)) : next;
}
// The pawn solver checks wins against the published deterministic opponent, not all possible opponents.
export function solution(m: Mission, start = initialPosition(m), limit = 30_000): Action[] | null {
  if (m.kind === "piece" || m.kind === "coordinate" || m.kind === "danger" || m.kind === "movement") return [];
  const queue = [{ position: start, path: [] as Action[] }];
  const seen = new Set<string>();
  for (let cursor = 0; cursor < queue.length; cursor++) {
    if (cursor >= limit) throw new Error(`Solver bound exceeded: ${m.id}`);
    const { position, path } = queue[cursor];
    if (position.result === "won") return path;
    const key = JSON.stringify(position);
    if (seen.has(key) || position.result !== "playing") continue;
    seen.add(key);
    for (const a of actions(m, position)) queue.push({ position: play(m, position, a), path: [...path, a] });
  }
  return null;
}
export function validateCatalog(input: unknown): Mission[] {
  const missions = z.array(missionSchema).parse(input), ids = new Set<string>();
  validateFluencyPack(missions.filter(isFluency).map(fluencyDrill));
  validateDefensePack(missions.filter(m => m.kind === "defense"));
  validateMixedPack(missions.filter(m => m.kind === "mixed"));
  validateEndgames(missions.filter(m => m.kind === "endgame"));
  validateMasters(missions.filter(m => m.kind === "masters"));
  const openings = missions.flatMap(m => m.kind === "opening" ? [openingCardFor(m.id, m.history)] : []);
  validateOpeningAcademy(openings);
  const plans = missions.filter(m => m.kind === "strategy");
  if (plans.length) validateStrategyPack(plans);
  const exchanges = missions.filter(m => m.kind === "treasure");
  if (exchanges.length) validateTreasurePack(exchanges.map(m => m.example));
  validateVisionPack(missions.flatMap(m => m.kind === "vision-lab" ? [m.card] : []));
  for (const m of missions) {
    if (ids.has(m.id)) throw new Error(`Duplicate activity: ${m.id}`);
    ids.add(m.id);
    if (m.kind === "treasure" && (m.id !== m.example.id || m.title !== m.example.title ||
      m.instruction !== m.example.instruction || m.hint !== m.example.hint)) throw new Error(`Treasure activity identity or copy mismatch: ${m.id}`);
    if (isFluency(m)) {
      if (m.guided !== (m.stage === "copy")) throw new Error(`Wrong fluency guidance: ${m.id}`);
      continue;
    }
    if (m.kind === "vision-lab" && m.id !== m.card.id) throw new Error(`Vision Lab ID mismatch: ${m.id}`);
    if (m.kind === "notation") validateNotation(m);
    if (m.kind === "opening") {
      const card = openings.find(entry => entry.id === m.id)!;
      if (m.title !== card.title || m.instruction !== card.prompt || m.hint !== card.hint) throw new Error(`Opening activity copy mismatch: ${m.id}`);
    }
    if (m.kind === "coordinate" && !validBoardObjective(m)) throw new Error(`Invalid board objective: ${m.id}`);
    if (m.kind === "movement" && !validBoardObjective(m)) throw new Error(`Invalid movement objective: ${m.id}`);
    if ("pieces" in m) {
      if (new Set(m.pieces.map(p => p.square)).size !== m.pieces.length) throw new Error(`Overlapping pieces: ${m.id}`);
      if ("from" in m && !m.pieces.some(p => p.square === m.from && p.color === "white" &&
        (m.kind === "fork" ? p.type === "knight" : m.kind === "interaction" || m.kind === "tactic" || p.type === m.kind))) throw new Error(`Missing learner piece: ${m.id}`);
      if ("targets" in m) {
        if (new Set(m.targets).size !== m.targets.length || m.targets.includes(m.from) ||
          m.targets.some(s => m.capture ? !m.pieces.some(p => p.square === s && p.color === "black") : m.pieces.some(p => p.square === s))) throw new Error(`Invalid goals: ${m.id}`);
      }
      if (m.kind === "pawn" && (m.pieces.some(p => p.type !== "pawn" || ["1", "8"].includes(p.square[1])) || !["white", "black"].every(c => m.pieces.some(p => p.color === c)))) throw new Error(`Invalid pawn race: ${m.id}`);
      if (m.kind === "danger" ? !targetSquares(m).length : solution(m) === null) throw new Error(`Unsolvable activity: ${m.id}`);
      if ((m.kind === "interaction" || m.kind === "tactic") &&
        (!m.pieces.some(piece => piece.color === "white" && piece.type === "king") ||
          !m.pieces.some(piece => piece.color === "black" && piece.type === "king") ||
          isInCheck(m.pieces, "white") || isInCheck(m.pieces, "black") ||
          (m.topic !== "check" && m.topic !== "checkmate" && m.topic !== "stalemate" && m.topic !== "king-safety" && !m.target) ||
          (m.topic === "king-safety" && m.pieces.find(piece => piece.square === m.from)?.type !== "king"))) {
        throw new Error(`Invalid challenge position: ${m.id}`);
      }
    }
  }
  return missions;
}
