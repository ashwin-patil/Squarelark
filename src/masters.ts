import { Chess, SQUARES, type Move } from "chess.js";
import { z } from "zod";
import { legalCapturesOn, legalPosition, opposite } from "./legalPosition";
import type { LearningEvent } from "./learning";

const text = z.string().trim().min(1);
const id = z.string().regex(/^masters-\d\d$/);
export const mastersMove = z.string().regex(/^[a-h][1-8][a-h][1-8][qrbn]?$/);
export const mastersSchema = z.strictObject({
  id, kind: z.literal("masters"), title: text, hint: text, fen: text,
  goal: z.enum(["take", "combination", "rescue", "knight", "file", "mate", "mate-two"]),
  source: id.optional(), stretch: z.literal(true).optional(), target: z.enum(SQUARES).optional(),
  replies: z.record(mastersMove, mastersMove).optional(),
});
export type MastersMission = z.infer<typeof mastersSchema>;
export const mastersTopics = {
  rescue: "Saving a piece", activity: "Active pieces", material: "Safe captures", mate: "Finding mate",
};
export function mastersTopic({ goal }: MastersMission) {
  switch (goal) {
    case "take": case "combination": return "material";
    case "file": case "knight": return "activity";
    case "mate": case "mate-two": return "mate";
    case "rescue": return "rescue";
  }
}

const prompts = {
  take: "Take a piece bigger than a pawn. Make sure they cannot take back.",
  combination: "Give check so you could take their queen safely after one possible reply.",
  queen: "Now take the queen where they cannot take back.",
  knight: "Move a knight safely to one of the four middle squares.",
  file: "Slide a rook to a different file with no pawns of either color. Stay safe.",
  mate: "Give checkmate now.",
  "mate-two": "Find a move that lets you give checkmate next, whatever they do.",
};
const success = {
  take: "No one can take back on that square.",
  queen: "You took the queen safely in this example. Another reply could change the plan.",
  combination: "Check! See one way they could answer, not a promise.",
  rescue: "Out of reach! They cannot take your piece on their next move.",
  knight: "A safe central knight can reach in many directions.",
  file: "No pawns block this file. Your rook is safe here for this turn.",
  mate: "Checkmate! The king is in check and there is no legal reply.",
  "mate-two": "Every defense leaves a mate. Try one example.",
};
function fits(board: MastersMission, goal: MastersMission["goal"] | "queen", move: Move) {
  if (goal === "mate") return move.san.endsWith("#");
  if (goal === "mate-two" || goal === "combination") return !!board.replies?.[move.lan];
  if (goal === "queen" || goal === "take") {
    if (!move.captured || move.captured === "p" || (goal === "queen" && move.captured !== "q")) return false;
  } else {
    if (move.captured || /[+#]$/.test(move.san)) return false;
    if (goal === "rescue" && move.from !== board.target) return false;
    if (goal === "knight" && (move.piece !== "n" || !/^[de][45]$/.test(move.to))) return false;
    if (goal === "file" && (move.piece !== "r" || move.from[0] === move.to[0])) return false;
  }
  const after = new Chess(move.after);
  if (goal === "file" && after.board().flat().some(p => p?.type === "p" && p.square[0] === move.to[0])) return false;
  return !after.isGameOver() && !legalCapturesOn(after, move.to).length;
}

export function mastersTurn(board: MastersMission, first?: string) {
  const game = legalPosition(board.fen);
  function replyFor(move: Move) {
    const code = board.replies?.[move.lan];
    const reply = new Chess(move.after).moves({ verbose: true }).find(r => r.lan === code);
    if (!reply) throw new Error(`Invalid example reply: ${board.id} ${move.lan}`);
    return reply;
  }
  if (first) {
    const move = game.moves({ verbose: true }).find(m => m.lan === first);
    if (!move || !board.replies?.[first]) throw new Error(`Invalid first move: ${board.id}`);
    game.load(replyFor(move).after);
  }
  const goal = !first ? board.goal : board.goal === "mate-two" ? "mate" : "queen";
  const quiet = goal === "rescue" || goal === "knight" || goal === "file";
  const instruction = goal === "rescue" ? `Move your piece on ${board.target} out of danger.` : prompts[goal];
  const hint = !first ? board.hint : goal === "mate" ? "Look for check with no escape or block."
    : "Follow the path to their queen. Check for a guard.";
  const moves = game.moves({ verbose: true });
  const answers = moves.filter(move => fits(board, goal, move));
  function play(code: string) {
    const move = moves.find(m => m.lan === code);
    if (!move) return { outcome: "illegal-move", text: "Try a legal move that keeps your king safe." } as const;
    if (!answers.includes(move)) {
      const text = new Chess(move.after).isStalemate() ? "Stalemate is a draw, not checkmate." :
        quiet && (move.captured || /[+#]$/.test(move.san)) ? "Try without a capture or check." : hint;
      return { outcome: "wrong-answer", move, text } as const;
    }
    if (!first && board.replies) return { outcome: "progress", move, reply: replyFor(move), text: success[goal] } as const;
    return { outcome: "completed", move, text: success[goal] } as const;
  }
  return { game, moves, answers, instruction, hint, escapes: [], play,
    context: quiet ? "No captures or checks. Can anyone take you there?" : "Look at both sides before moving." };
}

export function validateMasters(boards: MastersMission[]) {
  const layouts = new Set<string>();
  for (const board of boards) {
    const { game, moves, answers } = mastersTurn(board);
    const layout = game.fen().split(" ")[0];
    if (layouts.has(layout) || game.isGameOver() || game.isCheck()) throw new Error(`Invalid or repeated board: ${board.id}`);
    layouts.add(layout);
    if (board.goal === "rescue") {
      const other = new Chess(board.fen);
      other.setTurn(opposite(game.turn()));
      if (!board.target || game.get(board.target)?.color !== game.turn() || !legalCapturesOn(other, board.target).length)
        throw new Error(`Missing threat: ${board.id}`);
    }
    if (board.goal === "mate-two" && moves.some(m => m.san.endsWith("#"))) throw new Error(`Mate in one: ${board.id}`);
    if (!answers.length || !!board.replies !== (board.goal === "mate-two" || board.goal === "combination") ||
        board.replies && answers.length !== Object.keys(board.replies).length) throw new Error(`Invalid solution: ${board.id}`);
    if (!board.replies) continue;
    for (const move of answers) {
      const next = mastersTurn(board, move.lan);
      if (board.goal === "mate-two") {
        const defenses = new Chess(move.after).moves({ verbose: true });
        if (!defenses.length || defenses.some(r => !new Chess(r.after).moves().some(san => san.endsWith("#"))))
          throw new Error(`Uncovered defense: ${board.id}`);
      } else if (!move.san.endsWith("+") || !next.answers.length) throw new Error(`Invalid demonstration: ${board.id}`);
    }
  }
}

export function mastersStart(history: LearningEvent[], activityId: string) {
  const last = history.findLast(e => e.activityId === activityId && (e.diagnostic === "progress" || e.outcome === "completed"));
  return last?.diagnostic === "progress" ? last.mastersMove : undefined;
}

// Replaying backups should cost one legal move list per position, not one per journal entry.
const turns = new WeakMap<MastersMission, Map<string, ReturnType<typeof mastersTurn>>>();
export function checkMastersMove(board: MastersMission, first: string | undefined, code: string | undefined, outcome: string) {
  const positions = turns.get(board) ?? new Map<string, ReturnType<typeof mastersTurn>>();
  const turn = positions.get(first ?? "") ?? mastersTurn(board, first);
  positions.set(first ?? "", turn);
  turns.set(board, positions);
  if (!code || turn.play(code).outcome !== outcome) throw new Error(`Invalid Puzzle Masters move: ${board.id}`);
}
