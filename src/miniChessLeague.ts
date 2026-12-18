import type { Position } from "./engine";
import { legalPosition } from "./legalPosition";
import { legalMoves, type Piece } from "./movementGeometry";
import { notationPosition } from "./notation";

type Side = Position["turn"];
type Stage = { title: string; goal: string; hint: string; limit: number };
type Drill = Stage & { pieces: Piece[]; first: Side } & (
  | { kind: "race" | "rook" }
  | { kind: "collect"; targets: string[] }
);
type ChessStage = Stage & { kind: "chess"; fen: string };
export type LeagueStage = Drill | ChessStage;

export const leagueStages = [
  {
    title: "Pawn crossing", kind: "race", first: "white", limit: 10,
    goal: "Reach the far edge or take the last pawn. If the next side is stuck, stop.",
    hint: "Step straight into an empty square. Take a pawn one step diagonally ahead.",
    pieces: [
      { type: "pawn", color: "white", square: "c5" }, { type: "pawn", color: "white", square: "f4" },
      { type: "pawn", color: "black", square: "b6" }, { type: "pawn", color: "black", square: "g5" },
    ],
  },
  {
    title: "Knight picnic", kind: "collect", first: "white", limit: 12,
    goal: "Land on two stars first. Jump in an L. No captures.",
    hint: "Try two squares along, then one to the side. Only the landing square counts.",
    pieces: [{ type: "knight", color: "white", square: "b1" }, { type: "knight", color: "black", square: "g8" }],
    targets: ["c3", "f6", "e4"],
  },
  {
    title: "Rook patrol", kind: "rook", first: "white", limit: 16,
    goal: "White: take all three pawns. Black: reach rank 1 or take the rook.",
    hint: "The rook slides straight up, down or across. Stop at the first pawn. Pawns take diagonally down.",
    pieces: [
      { type: "rook", color: "white", square: "a1" }, { type: "pawn", color: "black", square: "b5" },
      { type: "pawn", color: "black", square: "d5" }, { type: "pawn", color: "black", square: "f5" },
    ],
  },
  {
    title: "Bishop or knight?", kind: "collect", first: "black", limit: 14,
    goal: "Land on two stars first. Black jumps in an L. White slides diagonally. No captures.",
    hint: "The bishop stays on one color and cannot jump. The knight changes square color each jump.",
    pieces: [{ type: "bishop", color: "white", square: "c1" }, { type: "knight", color: "black", square: "g8" }],
    targets: ["e3", "c5", "f6", "d5"],
  },
  {
    title: "Royal escorts", kind: "chess", limit: 16,
    goal: "Help a pawn reach the far edge. Choose its new piece.",
    hint: "Keep the kings a square apart. White pawns head for rank 8, Black pawns for rank 1.",
    fen: "8/1p6/2P1k3/8/4KP2/7p/8/8 b - - 1 32",
  },
  {
    title: "The rook net", kind: "chess", limit: 18,
    goal: "Try to checkmate with the rook. Watch out for stalemate!",
    hint: "Checkmate needs check and no escape. A trapped king not in check can still have a pawn move.",
    fen: "7k/5K2/1p4P1/8/8/8/8/1R6 w - - 0 42",
  },
  {
    title: "Two little teams", kind: "chess", limit: 24,
    goal: "Use your whole team. Can you promote a pawn or give checkmate?",
    hint: "Look for checks from the rook and jumps from the knight. Before moving, see what the other team can take.",
    fen: "4k2r/4p1p1/5n2/5P2/8/2N5/3P4/R3K3 b - - 0 26",
  },
] satisfies [LeagueStage, ...LeagueStage[]];

export type LeagueResult =
  | { winner: Side; reason: "stars" | "finish" | "capture" | "mate" | "promotion" }
  | { reason: "limit" | "blocked" | "stalemate" | "material" | "repetition" | "fifty" };

function chessTurn(stage: ChessStage, line: string[]) {
  const game = legalPosition(stage.fen);
  if (game.isGameOver()) throw new Error(`League position already finished: ${stage.title}`);
  let result: LeagueResult | undefined;
  for (const code of line) {
    if (result || !/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(code)) throw new Error(`Invalid league move: ${code}`);
    const move = game.move({ from: code.slice(0, 2), to: code.slice(2, 4), promotion: code[4] });
    if (move.lan !== code) throw new Error(`Invalid league move: ${code}`);
    const winner = move.color === "w" ? "white" : "black";
    if (game.isCheckmate()) result = { reason: "mate", winner };
    else if (game.isStalemate()) result = { reason: "stalemate" };
    else if (game.isInsufficientMaterial()) result = { reason: "material" };
    else if (game.isThreefoldRepetition()) result = { reason: "repetition" };
    else if (game.isDrawByFiftyMoves()) result = { reason: "fifty" };
    else if (move.promotion) result = { reason: "promotion", winner };
  }
  return {
    position: notationPosition(game), check: game.inCheck(), result, targets: [], score: { white: 0, black: 0 },
    moves: result ? [] : game.moves({ verbose: true }).map(move => move.lan),
  };
}

function drillTurn(stage: Drill, line: string[]) {
  let pieces = stage.pieces;
  let side = stage.first;
  let targets = stage.kind === "collect" ? stage.targets : [];
  const score = { white: 0, black: 0 };
  let result: LeagueResult | undefined;
  function choices() {
    return pieces.filter(p => p.color === side).flatMap(piece => legalMoves(piece, pieces)
      .filter(to => stage.kind !== "collect" || !pieces.some(p => p.square === to))
      .map(to => piece.square + to));
  }
  let moves = choices();
  if (!moves.length) throw new Error(`League drill has no moves: ${stage.title}`);
  for (const code of line) {
    if (result || !moves.includes(code)) throw new Error(`Invalid league move: ${code}`);
    const from = code.slice(0, 2), to = code.slice(2);
    const actor = pieces.find(p => p.square === from)!;
    pieces = pieces.filter(p => p.square !== to).map(p => p === actor ? { ...p, square: to } : p);
    const winner = side;
    side = side === "white" ? "black" : "white";
    if (targets.includes(to)) {
      targets = targets.filter(square => square !== to);
      score[winner]++;
    }
    moves = choices();
    if (score[winner] === 2) result = { reason: "stars", winner };
    else if (actor.type === "pawn" && (to[1] === "8" || to[1] === "1")) result = { reason: "finish", winner };
    else if (!pieces.some(p => p.color === side)) result = { reason: "capture", winner };
    else if (!moves.length) result = { reason: "blocked" };
  }
  const position: Position = {
    pieces, turn: side, actor: "", remaining: [], moves: line.length, passes: 0, result: "playing",
  };
  return { position, check: false, result, targets, score, moves };
}

// Rebuild from the authored start so repetition and en passant survive every local turn.
export function leagueTurn(stage: LeagueStage, line: string[]) {
  if (line.length > stage.limit) throw new Error("League turn limit exceeded.");
  const turn = stage.kind === "chess" ? chessTurn(stage, line) : drillTurn(stage, line);
  const result = turn.result ?? (line.length === stage.limit ? { reason: "limit" } as const : undefined);
  return { ...turn, result, moves: result ? [] : turn.moves };
}
