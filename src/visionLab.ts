import { z } from "zod";
import authored from "../content/vision-lab.json";
import { relocateFluencyPiece } from "./movementFluency";
import { attacks, legalMoves, pieceSchema, squareSchema, xy, type Piece } from "./movementGeometry";

const board = z.array(pieceSchema).min(1).max(3);
const choices = z.array(squareSchema).min(2).max(6);
const choiceId = z.enum(["a", "b", "c"]);
const base = {
  id: z.string().regex(/^vision-lab-[a-z]+-\d{2}$/),
  title: z.string().trim().min(1),
  instruction: z.string().trim().min(1),
  hint: z.string().trim().min(1),
  orientation: z.enum(["white", "black"]),
  stage: z.enum(["start", "practice", "transfer"]),
  board,
};
export const visionCardSchema = z.discriminatedUnion("kind", [
  z.strictObject({ ...base, kind: z.literal("rebuild") }),
  z.strictObject({ ...base, kind: z.literal("change"), change: z.enum(["moved", "missing"]), after: z.array(pieceSchema).max(3) }),
  z.strictObject({
    ...base, kind: z.literal("pattern"), board: board.min(2), transform: z.enum(["slide", "turn-and-swap"]),
    choices: z.array(z.strictObject({ id: choiceId, board })).min(2).max(3),
  }),
  z.strictObject({ ...base, kind: z.literal("ghost"), actor: squareSchema, choices }),
  z.strictObject({ ...base, kind: z.literal("defender"), target: squareSchema, missing: pieceSchema.omit({ square: true }), choices }),
  z.strictObject({ ...base, kind: z.literal("safe"), actor: squareSchema, choices }),
]);
export type VisionCard = z.infer<typeof visionCardSchema>;
export type VisionAnswer =
  | { kind: "placement"; pieces: readonly Piece[] }
  | { kind: "square"; value: string }
  | { kind: "pattern"; value: z.infer<typeof choiceId> };

export function visionBoard(card: VisionCard, phase: "observe" | "answer"): readonly Piece[] {
  if (phase === "answer" && card.kind === "rebuild") return [];
  if (phase === "answer" && card.kind === "change") return card.after;
  return card.board;
}

const pieceKey = ({ type, color, square }: Piece) => `${square}:${color}:${type}`;
const boardKey = (pieces: readonly Piece[]) => pieces.map(pieceKey).sort().join("|");
const squareAnswer = (value: string): VisionAnswer => ({ kind: "square", value });
const inDanger = (piece: Piece, pieces: Piece[]) =>
  pieces.some(other => other.color !== piece.color && attacks(other, piece.square, pieces));

function changedSquare(card: Extract<VisionCard, { kind: "change" }>): string | undefined {
  const before = new Set(card.board.map(pieceKey));
  const after = new Set(card.after.map(pieceKey));
  const removed = card.board.filter(p => !after.has(pieceKey(p)));
  const added = card.after.filter(p => !before.has(pieceKey(p)));
  if (removed.length !== 1) return;
  const [from] = removed;
  if (card.change === "missing") return added.length === 0 ? from.square : undefined;
  const [to] = added;
  if (added.length === 1 && from.type === to.type && from.color === to.color &&
    legalMoves(from, card.board).includes(to.square)) return from.square;
}

function patternKey(pieces: Piece[], turn = false): string {
  const points = pieces.map(({ square, type, color }) => {
    const [x, y] = xy(square);
    return turn
      ? { x: -x, y: -y, type, color: color === "white" ? "black" : "white" }
      : { x, y, type, color };
  });
  const left = Math.min(...points.map(p => p.x));
  const bottom = Math.min(...points.map(p => p.y));
  return points.map(p => `${p.x - left},${p.y - bottom}:${p.color}:${p.type}`).sort().join("|");
}

export function visionAnswers(card: VisionCard): VisionAnswer[] {
  switch (card.kind) {
    case "rebuild":
      return [{ kind: "placement", pieces: card.board }];
    case "change": {
      const target = changedSquare(card);
      return target ? [squareAnswer(target)] : [];
    }
    case "pattern": {
      const reference = patternKey(card.board, card.transform === "turn-and-swap");
      return card.choices.filter(choice => patternKey(choice.board) === reference)
        .map(choice => ({ kind: "pattern", value: choice.id }));
    }
    case "defender":
      return card.choices.filter(square => !card.board.some(p => p.square === square) &&
        attacks({ ...card.missing, square }, card.target, card.board)).map(squareAnswer);
    case "ghost":
    case "safe": {
      const actor = card.board.find(p => p.square === card.actor);
      if (!actor) throw new Error(`Unknown actor: ${card.id}`);
      const moves = legalMoves(actor, card.board);
      return card.choices.filter(square => moves.includes(square) && (
        card.kind === "ghost" || !inDanger({ ...actor, square }, relocateFluencyPiece(card.board, actor, square))
      )).map(squareAnswer);
    }
  }
}

export function matchesVisionAnswer(card: VisionCard, input: VisionAnswer): boolean {
  return visionAnswers(card).some(answer => {
    if (answer.kind === "placement") return input.kind === "placement" && input.pieces.length === answer.pieces.length &&
      input.pieces.every(p => squareSchema.safeParse(p.square).success) && boardKey(input.pieces) === boardKey(answer.pieces);
    return input.kind === answer.kind && input.value === answer.value;
  });
}

export function validateVisionPack(input: unknown): VisionCard[] {
  const cards = z.array(visionCardSchema).parse(input);
  const ids = new Set<string>();
  for (const card of cards) {
    const reject = (reason: string): never => { throw new Error(`${card.id}: ${reason}`); };
    const checkBoard = (pieces: Piece[]) => {
      if (new Set(pieces.map(p => p.square)).size !== pieces.length) reject("Overlapping board occupancy");
      if (pieces.some(p => p.type === "pawn" && /[18]$/.test(p.square))) reject("Pawn on a back rank");
    };
    if (ids.has(card.id)) reject("Duplicate card ID");
    ids.add(card.id);
    checkBoard(card.board);
    if (card.kind === "rebuild") continue;
    if (card.kind === "change") {
      checkBoard(card.after);
      if (!changedSquare(card)) reject("Expected exactly the declared change");
      continue;
    }
    if (card.kind === "pattern") {
      if (new Set(card.choices.map(choice => choice.id)).size !== card.choices.length) reject("Duplicate choice ID");
      const pieceTypes = (pieces: Piece[]) => pieces.map(p => p.type).sort().join("|");
      const positions = new Set([boardKey(card.board)]);
      for (const choice of card.choices) {
        checkBoard(choice.board);
        if (choice.board.length !== card.board.length) reject("Wrong pattern piece count");
        if (pieceTypes(choice.board) !== pieceTypes(card.board)) reject("Wrong pattern piece types");
        const key = boardKey(choice.board);
        if (positions.has(key)) reject("Duplicate pattern board");
        positions.add(key);
      }
      if (visionAnswers(card).length !== 1) reject("Expected exactly one twin");
      continue;
    }
    // These are partial-board attack and movement exercises, not positions with check or king safety.
    if (card.board.some(p => p.type === "king")) reject("King in a partial-board scan");
    if (new Set(card.choices).size !== card.choices.length) reject("Duplicate choice square");
    if (card.kind === "defender") {
      const target = card.board.find(p => p.square === card.target) ?? reject("Missing target");
      if (target.color !== card.missing.color || card.missing.type === "king") reject("Invalid missing defender");
      if (!inDanger(target, card.board)) reject("No threat to the target");
      if (card.board.some(p => p.color === target.color && attacks(p, target.square, card.board))) reject("Target already has a defender");
      if (card.choices.some(square => card.board.some(p => p.square === square))) reject("Defender choice is occupied");
      if (card.missing.type === "pawn" && card.choices.some(square => /[18]$/.test(square))) reject("Pawn defender choice is on a back rank");
    } else {
      const actor = card.board.find(p => p.square === card.actor) ?? reject("Missing actor");
      if (card.choices.includes(card.actor)) reject("Actor's square is not a destination choice");
      if (card.kind === "safe" && !legalMoves(actor, card.board).some(square => card.choices.includes(square) &&
        inDanger({ ...actor, square }, relocateFluencyPiece(card.board, actor, square)))) {
        reject("Expected a reachable but attacked distractor");
      }
    }
    const answers = visionAnswers(card);
    if (!answers.length) reject("No answer among the choices");
    if (answers.length === card.choices.length) reject("No distractor among the choices");
  }
  return cards;
}

export const visionLab = validateVisionPack(authored);
