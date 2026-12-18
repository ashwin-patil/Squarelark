import { Chess, type Move, type PieceSymbol } from "chess.js";
import { z } from "zod";
import authored from "../content/treasure-traders.json";

const pieceValue = { p: 1, n: 3, b: 3, r: 5, q: 9, k: "priceless" } as const;
const pieceSymbol = { pawn: "p", knight: "n", bishop: "b", rook: "r", queen: "q", king: "k" } as const;
const tradablePiece = z.enum(["pawn", "knight", "bishop", "rook", "queen"]);
const captureCode = z.string().regex(/^[a-h][1-8][a-h][1-8]$/);
const pile = z.array(tradablePiece).min(1).max(3);
const text = z.string().trim().min(1);
const common = {
  id: z.string().regex(/^treasure-[a-z0-9-]+$/),
  title: text, instruction: text, hint: text, guided: z.boolean(),
};
export const treasureSchema = z.discriminatedUnion("kind", [
  z.strictObject({ ...common, kind: z.literal("match"), piece: z.enum(["pawn", "knight", "bishop", "rook", "queen", "king"]) }),
  z.strictObject({ ...common, kind: z.literal("balance"), left: pile, right: pile }),
  z.strictObject({ ...common, kind: z.enum(["free-cookie", "poisoned-cookie"]), fen: text, choices: z.array(captureCode).min(1).max(4) }),
  z.strictObject({ ...common, kind: z.literal("good-deal"), fen: text, capture: captureCode }),
]);
export type TreasureExample = z.infer<typeof treasureSchema>;
export const treasureValue = (piece: keyof typeof pieceSymbol) => pieceValue[pieceSymbol[piece]];
export const treasureLesson = "These are usual sizes, not fixed scores. Being ahead in this exchange does not mean winning the game. The king is priceless and never captured.";

export function capturedValue(piece: PieceSymbol | undefined) {
  if (!piece || piece === "k") throw new Error("Expected an ordinary capture of a tradable piece.");
  return pieceValue[piece];
}

function captureGame(fen: string) {
  const fields = fen.split(" ");
  if (fields.length !== 6 || fields[2] !== "-" || fields[3] !== "-") {
    throw new Error("Treasure boards need a full FEN without castling or en passant rights.");
  }
  const game = new Chess(fen);
  const previousKing = game.board().flat().find(piece => piece?.type === "k" && piece.color !== game.turn());
  if (!previousKing || game.isAttacked(previousKing.square, game.turn())) {
    throw new Error("Previous side left its king in check.");
  }
  return game;
}

const moveCode = (move: Move) => move.from + move.to;
const capturesOn = (game: Chess, square: string) =>
  game.moves({ verbose: true }).filter(move => move.to === square && move.isCapture());

export function evaluateTreasureCapture(fen: string, choice: string) {
  const game = captureGame(fen);
  const capture = capturesOn(game, choice.slice(2)).find(move => !move.promotion && moveCode(move) === choice);
  if (!capture) throw new Error(`Not an ordinary legal capture: ${choice}`);
  game.move(capture);
  const replies = capturesOn(game, capture.to);
  if (replies.some(move => move.promotion)) throw new Error(`Promotion reply is outside this lesson: ${choice}`);
  // Every reply captures the same piece; the number of defenders does not change the material result.
  const balance = capturedValue(capture.captured) - (replies.length ? capturedValue(replies[0].captured) : 0);
  const result = balance > 0 ? "gain" : balance < 0 ? "loss" : "even";
  return { capture, replies, result } as const;
}

type CaptureChoice = Extract<TreasureExample, { choices: string[] }>;

function solvesCapture(example: CaptureChoice, exchange: ReturnType<typeof evaluateTreasureCapture>) {
  return example.kind === "free-cookie" ? exchange.replies.length === 0 : exchange.result === "loss";
}

export function treasureAnswers(example: TreasureExample): string[] {
  switch (example.kind) {
    case "match": return [String(treasureValue(example.piece))];
    case "balance": {
      const total = (pieces: z.infer<typeof pile>) => pieces.reduce((sum, piece) => sum + pieceValue[pieceSymbol[piece]], 0);
      const difference = total(example.left) - total(example.right);
      return [difference > 0 ? "left" : difference < 0 ? "right" : "same"];
    }
    case "good-deal": return [evaluateTreasureCapture(example.fen, example.capture).result];
    default: return example.choices.filter(choice => solvesCapture(example, evaluateTreasureCapture(example.fen, choice)));
  }
}

export function validateTreasurePack(input: unknown): TreasureExample[] {
  const examples = z.array(treasureSchema).min(1).parse(input);
  const ids = new Set<string>();
  for (const example of examples) {
    if (ids.has(example.id)) throw new Error(`Duplicate Treasure Traders activity: ${example.id}`);
    ids.add(example.id);
    if (!("fen" in example)) continue;
    const choices = "choices" in example ? example.choices : [example.capture];
    if (new Set(choices).size !== choices.length) throw new Error(`Duplicate capture choice: ${example.id}`);
    for (const choice of choices) {
      const exchange = evaluateTreasureCapture(example.fen, choice);
      if (exchange.replies.some(reply => capturesOn(new Chess(reply.after), exchange.capture.to).length)) {
        throw new Error(`Exchange continues beyond one reply: ${example.id}/${choice}`);
      }
    }
    if (!treasureAnswers(example).length) throw new Error(`No answer fits the prompt: ${example.id}`);
  }
  return examples;
}

export const treasureCatalog = validateTreasurePack(authored);
