import { Chess, SQUARES, type Move, type Square } from "chess.js";
import { z } from "zod";
import { legalCapturesOn, legalPosition, opposite } from "./legalPosition";
import { capturedValue } from "./treasureTraders";

const topics = ["hanging", "trapped", "forks", "pins", "skewers", "discoveries", "guards", "mates"] as const;
const text = z.string().trim().min(1);
export const mixedSchema = z.strictObject({
  id: z.string().regex(/^climb-[a-z-]+$/), kind: z.literal("mixed"), title: text, fen: text,
  topic: z.enum([...topics, "rescue", "calculation"]), stage: z.enum(["guide", "match", "move"]),
  quiet: z.literal(true).optional(),
  goal: z.enum([...topics, "gain", "mate", "save"]), hint: text, explanation: text,
  paths: z.array(z.tuple([z.enum(SQUARES), z.enum(SQUARES)])).min(1).optional(),
});
export type MixedMission = z.infer<typeof mixedSchema>;
type Board = Pick<MixedMission, "fen" | "goal">;
export const mixedPrompts = {
  hanging: "Tap a piece you can take for free. Can anyone take back?",
  trapped: "Tap their piece under attack with no safe move of its own.",
  forks: "Tap your piece that attacks two pieces at once. That's a fork!",
  pins: "Tap their pinned piece. If it steps aside, its king is in check.",
  skewers: "Your king is in check! Tap your piece behind it on the same attack line.",
  discoveries: "Tap your piece that can step aside to let a friend give check.",
  guards: "Tap their guard. It can take back if you capture its friend.",
  mates: "Tap your piece that can give checkmate in one move.",
  gain: "Can you win more than you give up? Play the first move or pick No trick.",
  mate: "Can you end the game with checkmate now? Play it or pick No trick.",
  save: "Keep your king safe from checkmate on their next turn.",
};
export const isMatch = ({ goal }: Board) => goal !== "gain" && goal !== "mate" && goal !== "save";
const mates = (move: Move) => move.san.endsWith("#");
const take = (move: Move) => move.captured ? capturedValue(move.captured) : 0;
const path = (move: Move) => `${move.from} ${move.captured ? "takes on" : "to"} ${move.to}`;

function recognition(game: Chess, moves: Move[], goal: Board["goal"]): Square[] {
  const us = game.turn(), them = opposite(us);
  const pieces = game.board().flat().filter(p => p !== null).filter(p => p.type !== "k");
  const captures = moves.filter(move => move.captured);
  const replies = (move: Move) => legalCapturesOn(new Chess(move.after), move.to);
  if (goal === "hanging") return captures.filter(move => !replies(move).length).map(move => move.to);
  if (goal === "guards") return captures.flatMap(move => replies(move).map(reply => reply.from));
  if (goal === "trapped") {
    const other = new Chess(game.fen());
    other.setTurn(them);
    return captures.filter(move => !other.moves({ square: move.to, verbose: true }).some(flight => !replies(flight).length))
      .map(move => move.to);
  }
  if (goal === "forks") return captures.filter(move =>
    captures.some(other => other.from === move.from && other.to !== move.to)).map(move => move.from);
  if (goal === "mates") return moves.filter(mates).map(move => move.from);
  const [king] = game.findPiece({ type: "k", color: goal === "skewers" ? us : them });
  if (goal === "skewers") {
    const checkers = game.attackers(king, them);
    const open = new Chess(game.fen());
    open.remove(king);
    return pieces.filter(p => p.color === us && checkers.some(from =>
      !game.attackers(p.square, them).includes(from) && open.attackers(p.square, them).includes(from))).map(p => p.square);
  }
  if (goal === "pins") return pieces.filter(p => {
    if (p.color !== them) return false;
    const open = new Chess(game.fen());
    open.remove(p.square);
    return open.isAttacked(king, us);
  }).map(p => p.square);
  return moves.filter(move => new Chess(move.after).attackers(king, us).some(from => from !== move.to))
    .map(move => move.from);
}

// Count this short exchange only. Check every reply, including counter-checks and
// captures elsewhere. A follow-up capture must also withstand one more reply.
function gain(move: Move, replies: Move[]) {
  let example: string | undefined;
  for (const reply of replies) {
    const balance = take(move) - take(reply);
    if (mates(reply)) return { ok: false, text: `They can play ${path(reply)}. That's checkmate!` };
    if (balance > 0) continue;
    const next = new Chess(reply.after);
    const captures = next.board().flat().flatMap(p =>
      p && p.type !== "k" && p.color !== next.turn() ? legalCapturesOn(next, p.square) : []);
    const follow = captures.find(capture => {
      if (balance + take(capture) <= 0) return false;
      const answers = new Chess(capture.after).moves({ verbose: true });
      return mates(capture) || (answers.length > 0 && answers.every(answer =>
        !mates(answer) && balance + take(capture) > take(answer)));
    });
    if (!follow) return { ok: false, text: `Their reply: ${path(reply)}. Now you can't count on gaining a piece.` };
    example ??= `One way: they move ${reply.from} to ${reply.to}. You take on ${follow.to} from ${follow.from}.`;
  }
  return { ok: replies.length > 0, text: example ?? (replies.length
    ? "Even after their reply, you took more than you gave up." : "There are no moves, but no check. That's a draw.") };
}

function assess(goal: Board["goal"], move: Move) {
  if (mates(move)) return { ok: true, text: "Checkmate! No safe step, block or capture." };
  const replies = new Chess(move.after).moves({ verbose: true });
  if (goal === "gain") return gain(move, replies.sort((a, b) => take(b) - take(a)));
  if (goal === "save") {
    const mate = replies.find(mates);
    return mate ? { ok: false, text: `They can play ${path(mate)}. That's checkmate!` }
      : { ok: true, text: "They have no checkmate on their next turn." };
  }
  return { ok: false, text: replies.length ? `They can still play ${path(replies[0])}.` : "No moves, but no check. That's a draw." };
}

export function mixedAnswers(board: Board) {
  const game = legalPosition(board.fen);
  const moves = game.moves({ verbose: true });
  if (isMatch(board)) return [...new Set(recognition(game, moves, board.goal))];
  const answers = moves.filter(move => assess(board.goal, move).ok).map(move => move.lan);
  return answers.length || board.goal === "save" ? answers : ["none"];
}

export function mixedResult(board: Board, code: string) {
  if (isMatch(board) || code === "none") {
    if (mixedAnswers(board).includes(code)) return { outcome: "completed", text: "", square: code === "none" ? undefined : code } as const;
    return { outcome: "wrong-answer", text: isMatch(board) ? "Look again at who can reach whom." : "There is a move here. Look again." } as const;
  }
  const move = legalPosition(board.fen).moves({ verbose: true }).find(candidate => candidate.lan === code);
  if (!move) return { outcome: "illegal-move", text: "Check the path and keep your own king safe." } as const;
  const result = assess(board.goal, move);
  return result.ok ? { outcome: "completed", text: result.text, move } as const
    : { outcome: "wrong-answer", text: result.text } as const;
}

// A combined catalog audit may validate the same puzzles several times. Only
// the legal search is reusable; guidance, placement and labels are checked anew.
const validatedAnswers = new Map<string, string[]>();
export function validateMixedPack(input: unknown) {
  const boards = z.array(mixedSchema).parse(input);
  const positions = new Set<string>();
  for (const board of boards) {
    const game = legalPosition(board.fen);
    const placement = game.fen().split(" ")[0];
    if (positions.has(placement)) throw new Error(`Repeated board: ${board.id}`);
    positions.add(placement);
    if (game.isGameOver() || game.moves({ verbose: true }).some(m => m.promotion) ||
        (board.stage === "guide") !== !!board.paths || (board.goal === "skewers") !== game.inCheck() ||
        isMatch(board) !== (board.stage !== "move") || (isMatch(board) && board.topic !== board.goal) ||
        (board.goal === "save") !== (board.topic === "rescue")) throw new Error(`Invalid puzzle: ${board.id}`);
    if (board.goal === "save") {
      game.setTurn(opposite(game.turn()));
      if (!game.moves({ verbose: true }).some(mates)) throw new Error(`No mate threat: ${board.id}`);
    }
    const key = `${board.fen}:${board.goal}`;
    const answers = validatedAnswers.get(key) ?? mixedAnswers(board);
    if (!answers.length || answers.includes("none") !== !!board.quiet) throw new Error(`Check answers: ${board.id}`);
    validatedAnswers.set(key, answers);
  }
  return boards;
}
