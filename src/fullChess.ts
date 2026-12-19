import { Chess, DEFAULT_POSITION, type Move } from "chess.js";
import type { Orientation } from "./game";
import { legalCapturesOn, legalPosition, opposite } from "./legalPosition";
import { develops, type Level } from "./localOpponent";
import { notationPieceNames as names } from "./moveFeedback";
import { notationPosition } from "./notation";

export type Stage = 8 | 9 | 10;
export type Setup = { stage: Stage; side: Orientation; level: Level; generation: number };
export type Turn = { generation: number; revision: number; side: Orientation; attempt: number };
export type Action =
  | { type: "move"; code: string }
  | ({ type: "reply"; code: string } & Turn)
  | ({ type: "failure" } & Turn)
  | { type: "pause" | "resume" | "leave" | "stay" | "continue" | "retry" | "cancelPromotion" | "switch" }
  | { type: "help"; show: "change" | "move" };

// chess.js emits an en passant field only for a legal capture in its default FEN.
const identity = (fen: string) => fen.split(" ", 4).join(" ");
function outcome(game: Chess, history: Move[]) {
  if (game.isCheckmate()) return `Checkmate. ${game.turn() === "w" ? "Black" : "White"} wins! The king is in check with no escape.`;
  if (game.isStalemate()) return "Stalemate. No legal moves, but no check. It’s a draw.";
  if (game.isInsufficientMaterial()) return "Draw. There are not enough pieces for checkmate.";
  const current = identity(game.fen());
  if (history.filter(m => identity(m.before) === current).length >= 2)
    return "We claim a draw by repetition here. The same position came up three times.";
  if (game.isDrawByFiftyMoves())
    return "We claim a draw here. Each side made 50 moves without moving a pawn or taking a piece.";
}

function board(game: Chess, history: Move[]) {
  const result = outcome(game, history);
  return { history, result, position: notationPosition(game), check: game.inCheck(),
    moves: result ? [] : game.moves({ verbose: true }) };
}

export type Match = Setup & ReturnType<typeof board> & {
  paused: boolean; leaving: boolean; failed: boolean; attempt: number; openingStop: boolean;
  promotion?: string; assisted: boolean; help?: "change" | "move";
};

export function startGame(setup: Setup, fen = DEFAULT_POSITION): Match {
  return { ...setup, ...board(legalPosition(fen), []), paused: false, leaving: false, failed: false,
    attempt: 0, openingStop: false, assisted: setup.stage === 8 };
}

export function canPlay(match: Match) {
  return !match.result && !match.leaving && !match.paused && !match.failed && !match.openingStop;
}

export function opponentTurn(match: Match): Turn | undefined {
  const { generation, position, side, history, attempt } = match;
  if (canPlay(match) && position.turn !== side)
    return { generation, revision: history.length, side: position.turn, attempt };
}

function advance(match: Match, move: Move) {
  const history = [...match.history, move];
  const next = board(new Chess(move.after), history);
  const openingStop = !next.result && match.stage === 8 && history.length === (match.side === "white" ? 7 : 8);
  return { ...match, ...next, openingStop, promotion: undefined, help: undefined };
}

function idea(match: Match) {
  if (match.check) return "Your king is in check. Can you move it, block the check or take the attacker?";
  const game = new Chess(match.moves[0].before);
  const learner = game.turn();
  game.setTurn(opposite(learner));
  const threat = game.board().flat().find(p => p?.color === learner && legalCapturesOn(game, p.square).length);
  if (threat) return `Your ${names[threat.type]} on ${threat.square} is under attack. Can you guard it or move it?`;
  if (match.history.length < 2) return "Watch the center. Can a pawn reach one of the four middle squares?";
  if (match.history.length < 6 && match.moves.some(develops)) return "Can you bring a knight or bishop off the back row?";
  return "Protect your king. Which pieces are keeping it safe?";
}

function change(move: Move) {
  if (move.isKingsideCastle() || move.isQueensideCastle()) return `The king castled to ${move.to}. The rook moved next to it.`;
  const capture = move.captured ? ` took a ${names[move.captured]}${move.isEnPassant() ? " en passant" : ""}` : " moved";
  const promotion = move.promotion ? ` and became a ${names[move.promotion]}` : "";
  return `The ${names[move.piece]}${capture}, going from ${move.from} to ${move.to}${promotion}.`;
}

export function coaching(match: Match): { text: string; example?: Move } {
  if (!canPlay(match) || match.position.turn !== match.side || match.promotion || match.stage === 10) return { text: "" };
  if (match.help === "change") return { text: change(match.history.at(-1)!) };
  if (match.help !== "move") return { text: match.stage === 8 ? idea(match) : "" };
  const move = match.moves.find(develops) ?? match.moves.find(m => m.captured) ?? match.moves[0];
  const reason = match.check ? "It gets your king out of check." :
    develops(move) ? "It brings a piece off the back row." :
    move.captured ? `It takes a ${names[move.captured]}.` :
    move.san.endsWith("#") ? "It gives checkmate." :
    move.san.endsWith("+") ? "It gives check." : "It leaves your king out of check.";
  const promotion = move.promotion ? `, choosing ${names[move.promotion]}` : "";
  return { example: move, text: `One idea: ${names[move.piece]} from ${move.from} to ${move.to}${promotion}. ${reason}` };
}

export function act(match: Match, action: Action): Match {
  if (match.result) return match;
  const attempt = match.attempt + 1;
  if (action.type === "pause") return { ...match, paused: true, attempt };
  if (action.type === "leave") return { ...match, leaving: true, attempt };
  if (match.leaving) return action.type === "stay" ? { ...match, leaving: false } : match;
  if (match.paused) return action.type === "resume" ? { ...match, paused: false } : match;
  if (match.failed) return action.type === "retry" ? { ...match, failed: false } : match;
  if (match.openingStop) return action.type === "continue" ? { ...match, stage: 9, openingStop: false } : match;

  if (action.type === "reply" || action.type === "failure") {
    const turn = opponentTurn(match);
    if (!turn || action.side !== turn.side || action.revision !== turn.revision ||
        action.generation !== turn.generation || action.attempt !== turn.attempt) return match;
    const move = action.type === "reply" && match.moves.find(m => m.lan === action.code);
    return move ? advance(match, move) : { ...match, failed: true, attempt };
  }
  if (match.position.turn !== match.side) return match;
  if (action.type === "cancelPromotion") return { ...match, promotion: undefined };
  if (action.type === "move") {
    if (match.promotion && !action.code.startsWith(match.promotion)) return match;
    const move = match.moves.find(m => m.lan === action.code);
    if (move) return advance(match, move);
    if (action.code.length === 4 && match.moves.some(m => m.promotion && m.lan.startsWith(action.code)))
      return { ...match, promotion: action.code };
  }
  if (match.promotion) return match;
  if (action.type === "switch" && match.stage === 10) return { ...match, stage: 9 };
  if (action.type === "help" && match.stage !== 10 && (action.show === "move" || match.history.length))
    return { ...match, assisted: true, help: action.show };
  return match;
}
