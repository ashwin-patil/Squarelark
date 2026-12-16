import { Chess, DEFAULT_POSITION, type Move, type PieceSymbol } from "chess.js";
import { z } from "zod";
import authored from "../content/notation.json";
import type { Position } from "./engine";

export const notationStages = ["basics", "symbols", "complete", "records"] as const;
export type NotationStage = (typeof notationStages)[number];
export const notationStageNames: Record<NotationStage, string> = {
  basics: "Basic moves", symbols: "Captures and check", complete: "Complete notation", records: "Game-record reading",
};
export const notationTopics = [
  { id: "pawns", stage: "basics", name: "Pawn moves", lesson: "A pawn move names its destination, with no piece letter. In e4, e is the file and 4 is the rank." },
  { id: "pieces", stage: "basics", name: "Piece letters", lesson: "English notation uses K for king, Q for queen, R for rook, B for bishop and N for knight. The destination follows." },
  { id: "captures", stage: "symbols", name: "Captures", lesson: "An x means capture. A pawn capture starts with its departure file: exd5. A rook capture starts with uppercase R: Rxb4." },
  { id: "checks", stage: "symbols", name: "Check and mate", lesson: "+ means check. # means checkmate: the king is attacked and there is no legal reply. Neither symbol means capturing a king." },
  { id: "disambiguation", stage: "complete", name: "Which piece?", lesson: "When matching pieces can legally reach the same square, add the starting file, rank, or both. Nbd2 selects the b-file knight; R1a2 selects the rank-1 rook." },
  { id: "promotion", stage: "complete", name: "Promotion", lesson: "On the last rank a pawn must become a queen, rook, bishop or knight. =Q, =R, =B and =N name that choice. It cannot remain a pawn or become a king." },
  { id: "castling", stage: "complete", name: "Castling", lesson: "O-O castles toward the king's rook; O-O-O toward the queen's rook. Use letter O, not zero. Neither piece may have moved; the path must be clear and the king cannot start, cross or land in check." },
  { id: "en-passant", stage: "complete", name: "En passant", lesson: "Immediately after an adjacent pawn's two-square first move, your pawn may capture it on the square it crossed. SAN writes an ordinary pawn capture; e.p. is an optional explanatory note, not required SAN." },
  { id: "numbers", stage: "records", name: "Move numbers", lesson: "1. introduces White's first move; 1... introduces Black's first move when shown alone. Both sides share a move number. Play the move, then read whose turn and which number it was." },
  { id: "results", stage: "records", name: "Game results", lesson: "1-0 means White won, 0-1 Black won, 1/2-1/2 a draw, and * unfinished or unknown. A result alone does not tell you why: resignation, time and agreement also occur." },
  { id: "annotations", stage: "records", name: "Annotator marks", lesson: "! good, ? mistake, !! brilliant and ?? blunder are an annotator's opinions, not legal-move symbols. These illustrative marks are not engine grades." },
  { id: "annotation-nuance", stage: "records", name: "Interesting or doubtful?", lesson: "!? means interesting or worth considering; ?! means dubious. No mark gives no opinion. Annotators may disagree; these marks are separate from SAN and do not change legality." },
] as const;
const topicIds = ["pawns", "pieces", "captures", "checks", "disambiguation", "promotion", "castling", "en-passant", "numbers", "results", "annotations", "annotation-nuance"] as const;
export const annotationMeanings = { "!": "Good move", "?": "Mistake", "!!": "Brilliant move", "??": "Blunder", "!?": "Interesting move", "?!": "Dubious move" } as const;
export const resultMeanings = { "1-0": "White won", "0-1": "Black won", "1/2-1/2": "Draw", "*": "Unfinished or unknown" } as const;
export const notationExampleSchema = z.strictObject({
  id: z.string().min(1), title: z.string().min(1), topic: z.enum(topicIds), guided: z.boolean(),
  fen: z.string().default(DEFAULT_POSITION), setup: z.array(z.string()).default([]), san: z.string().min(1),
  context: z.string().default(""), annotation: z.enum(["!", "?", "!!", "??", "!?", "?!"]).optional(),
  result: z.enum(["1-0", "0-1", "1/2-1/2", "*"]).optional(),
});
export type NotationExample = z.infer<typeof notationExampleSchema>;
export const notationExamples = z.array(notationExampleSchema).parse(authored);
export const notationTopic = (example: NotationExample) => notationTopics.find(topic => topic.id === example.topic)!;
export function notationGame(example: NotationExample) {
  const game = new Chess(example.fen);
  for (const san of example.setup) {
    if (game.move(san, { strict: true }).san !== san) throw new Error(`Noncanonical setup: ${example.id}/${san}`);
  }
  return game;
}
export function notationMove(example: NotationExample): Move {
  const move = notationGame(example).moves({ verbose: true }).find(move => move.san === example.san);
  if (!move) throw new Error(`No legal canonical notation move: ${example.id}/${example.san}`);
  return move;
}
export function validateNotation(example: NotationExample) {
  const game = notationGame(example), move = notationMove(example);
  if (example.topic === "results" && !example.result || example.topic === "annotations" && !example.annotation) throw new Error(`Missing record token: ${example.id}`);
  const otherKing = game.board().flat().find(piece => piece?.type === "k" && piece.color !== game.turn());
  if (!otherKing || game.isAttacked(otherKing.square, game.turn())) throw new Error(`Previous side left its king in check: ${example.id}`);
  if (move.isEnPassant()) {
    const previous = game.history({ verbose: true }).at(-1);
    if (!previous?.isBigPawn() || previous.to !== `${move.to[0]}${move.from[1]}`) throw new Error(`En passant needs the preceding double move: ${example.id}`);
  }
  if (notationTopic(example).stage === "basics" && /[x+#=]|O-O/.test(example.san)) throw new Error(`Advanced symbols in basics: ${example.id}`);
  game.move(move);
  if (example.result === "1-0" && (!game.isCheckmate() || game.turn() !== "b") ||
    example.result === "0-1" && (!game.isCheckmate() || game.turn() !== "w") ||
    example.result === "1/2-1/2" && !game.isDraw() ||
    example.result === "*" && game.isGameOver()) throw new Error(`Result does not match this example: ${example.id}`);
  return example;
}
const names: Record<PieceSymbol, Position["pieces"][number]["type"]> = {
  p: "pawn", n: "knight", b: "bishop", r: "rook", q: "queen", k: "king",
};
export function notationPosition(game: Chess): Position {
  return {
    pieces: game.board().flatMap(row => row.flatMap(piece => piece ? [{
      square: piece.square, type: names[piece.type], color: piece.color === "w" ? "white" as const : "black" as const,
    }] : [])),
    actor: "", remaining: [], moves: 0, passes: 0, turn: game.turn() === "w" ? "white" : "black", result: "playing",
  };
}
export function notationPrompt(example: NotationExample) {
  const game = notationGame(example);
  const prefix = notationTopic(example).stage === "records" ? `${game.moveNumber()}${game.turn() === "w" ? "." : "..."} ` : "";
  return `${prefix}${example.san}${example.annotation ?? ""}${example.result ? ` ${example.result}` : ""}`;
}
export function notationQuestion(example: NotationExample): { prompt: string; answer: string; choices: string[] } | null {
  if (example.topic === "results") return { prompt: "What does the result token say?", answer: resultMeanings[example.result!], choices: Object.values(resultMeanings) };
  if (example.topic === "annotations" || example.topic === "annotation-nuance") return {
    prompt: "What opinion did the annotator express?", answer: example.annotation ? annotationMeanings[example.annotation] : "No opinion given",
    choices: example.topic === "annotations" ? ["Good move", "Mistake", "Brilliant move", "Blunder"] : ["Interesting move", "Dubious move", "No opinion given"],
  };
  if (example.topic === "numbers") {
    const game = notationGame(example), number = game.moveNumber(), side = game.turn() === "w" ? "White" : "Black";
    return { prompt: "Whose move did you just play?", answer: `${side}, move ${number}`,
      choices: [`White, move ${number}`, `Black, move ${number}`, `${side}, move ${number + 1}`] };
  }
  return null;
}
export function notationExplanation(example: NotationExample) {
  const move = notationMove(example), parts: string[] = [];
  if (move.isKingsideCastle() || move.isQueensideCastle()) {
    parts.push(`${example.san}: castle ${move.isKingsideCastle() ? "kingside" : "queenside"}. The king goes ${move.from} to ${move.to}; the rook moves beside it.`);
  } else {
    parts.push(move.piece === "p" ? "No piece letter means a pawn." : `${move.san[0]} means ${names[move.piece]}.`);
    const middle = move.san.slice(move.piece === "p" ? 0 : 1).replace(/[+#]$/, "").replace(/=[QRBN]$/, "").slice(0, -2).replace("x", "");
    if (middle) parts.push(move.piece === "p" ? `${middle} is the pawn's starting file.` : `${middle} identifies which ${names[move.piece]} can legally make this move.`);
    if (move.isCapture() || move.isEnPassant()) parts.push("x means capture.");
    parts.push(`${move.to} is the destination: file ${move.to[0]}, rank ${move.to[1]}.`);
    if (move.promotion) parts.push(`=${move.promotion.toUpperCase()} promotes the pawn to a ${names[move.promotion]}.`);
    if (move.isEnPassant()) parts.push(`The pawn on ${move.to[0]}${move.from[1]} is removed en passant, after its immediately preceding two-square move.`);
  }
  if (example.san.endsWith("#")) parts.push("# means checkmate: check with no legal reply.");
  else if (example.san.endsWith("+")) parts.push("+ means check. The opponent still has a legal reply.");
  if (notationTopic(example).stage === "records") {
    const game = notationGame(example);
    parts.push(`${game.moveNumber()}${game.turn() === "w" ? "." : "..."} identifies ${game.turn() === "w" ? "White" : "Black"}'s move ${game.moveNumber()}.`);
  }
  if (example.annotation) parts.push(`${example.annotation}: ${annotationMeanings[example.annotation]}. This is an annotator's opinion, not part of legal SAN.`);
  if (example.result) parts.push(`${example.result}: ${resultMeanings[example.result]}. ${example.result === "1/2-1/2" ? "This example ends in stalemate." : example.result === "*" ? "This position is still playable." : "This example ends in checkmate; the result token alone does not specify the reason."}`);
  return parts;
}
