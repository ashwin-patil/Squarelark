import { Chess, SQUARES, type Move, type Square } from "chess.js";
import { z } from "zod";
import { legalCapturesOn, legalPosition, opposite } from "./legalPosition";

const text = z.string().trim().min(1);
export const defenseSchema = z.strictObject({
  kind: z.literal("defense"), id: z.string().regex(/^defense-[a-z0-9-]+$/),
  title: text, instruction: text, introduction: text, hint: text, guided: z.boolean(),
  fen: text, goal: z.enum(["retreat", "guard", "block", "capture", "escape", "castle"]),
  target: z.enum(SQUARES).optional(),
});
export type DefenseMission = z.infer<typeof defenseSchema>;
type Board = Pick<DefenseMission, "fen" | "goal" | "target">;
export const defenseConcept = ({ goal }: Board) =>
  goal === "escape" ? "escape-check" : goal === "castle" ? "castling" : "protect-a-piece";

function threat(game: Chess, target: Square) {
  const reply = new Chess(game.fen());
  reply.setTurn(opposite(game.turn()));
  const captures = legalCapturesOn(reply, target);
  if (captures.length !== 1) throw new Error(`Expected one legal attack on ${target}.`);
  return captures[0];
}

function protects(board: Board, move: Move, attacker: Move) {
  const target = attacker.to;
  if (board.goal === "retreat") {
    return move.from === target && !legalCapturesOn(new Chess(move.after), move.to).length;
  }
  if (board.goal === "capture") {
    return move.to === attacker.from && !legalCapturesOn(new Chess(move.after), move.to).length;
  }
  if (move.from === target) return false;
  const after = new Chess(move.after);
  const replies = legalCapturesOn(after, target);
  if (board.goal === "guard") {
    return replies.length > 0 && replies.every(reply => legalCapturesOn(new Chess(reply.after), target).length > 0);
  }
  // A check elsewhere or a pin might prevent the capture without actually blocking the line.
  return !replies.length && move.to !== attacker.from && !after.attackers(target, after.turn()).includes(attacker.from);
}

function solutions(board: Board, game: Chess, moves: Move[]) {
  if (board.goal === "escape") return game.isCheckmate() ? ["none"] : moves.map(move => move.lan);
  if (board.goal === "castle") {
    const castles = moves.filter(move => move.isKingsideCastle() || move.isQueensideCastle());
    return castles.length ? castles.map(move => move.lan) : ["none"];
  }
  if (!board.target) throw new Error("Missing defense target.");
  const attacker = threat(game, board.target);
  return moves.filter(move => protects(board, move, attacker)).map(move => move.lan);
}

export function defenseAnswers(board: Board) {
  const game = legalPosition(board.fen);
  return solutions(board, game, game.moves({ verbose: true }));
}

type Cue = { text: string; attacked?: Square };

function castleObstacle(game: Chess, wing: "k" | "q"): Cue {
  const rank = game.turn() === "w" ? "1" : "8";
  const enemy = opposite(game.turn());
  const cross: Square = `${wing === "k" ? "f" : "d"}${rank}`;
  const land: Square = `${wing === "k" ? "g" : "c"}${rank}`;
  const rook = game.get(`${wing === "k" ? "h" : "a"}${rank}`);
  if (rook?.color !== game.turn() || rook.type !== "r") return { text: "There is no friendly rook in that corner." };
  if (!game.getCastlingRights(game.turn())[wing]) return { text: "This king and rook have lost the right to castle. Moving back cannot bring it back." };
  if (game.isCheck()) return { text: "The king cannot castle out of check.", attacked: `e${rank}` };
  if (game.get(cross) || game.get(land) || (wing === "q" && game.get(`b${rank}`))) {
    return { text: "A piece is in the way. Every square between king and rook must be empty." };
  }
  if (game.isAttacked(cross, enemy)) return { text: `The king cannot cross ${cross}. That square is attacked.`, attacked: cross };
  if (game.isAttacked(land, enemy)) return { text: `The king cannot land on ${land}. That square is attacked.`, attacked: land };
  throw new Error("Expected an illegal castle.");
}

function illegalCue(game: Chess, code: string): Cue {
  const [king] = game.findPiece({ type: "k", color: game.turn() });
  const enemy = opposite(game.turn());
  if (code.slice(2) === game.findPiece({ type: "k", color: enemy })[0]) return { text: "We never capture a king. Keep your own king safe." };
  if (/^e([18])[cg]\1$/.test(code) && code.startsWith(king)) return castleObstacle(game, code[2] === "g" ? "k" : "q");
  const checks = game.attackers(king, enemy);
  if (checks.length > 1) return { text: "Two checks at once! Only a king move can escape both." };
  if (code.startsWith(king)) return { text: "A king takes one step and must stay off attacked squares. Keep the two kings apart." };
  if (checks.length && game.get(checks[0])?.type === "n") return { text: "A knight jumps over a block. Take the knight or move the king to safety." };
  if (checks.length) return { text: "Your king is still in check. Guarding it is not enough. Move, take the checker or block its line." };
  return { text: "Check the piece's path. It cannot leave your king in check." };
}

const retry = {
  retreat: "Move the marked piece where the other side cannot take it next.",
  guard: "Imagine the capture. If you cannot take back, try another helper. Keep the marked piece in place and the line open.",
  block: "Keep the marked piece still. Put a helper between it and the attacker.",
  capture: "Take the attacker where the other side cannot take you right back.",
};

function retryCue(board: Board, moves: Move[]) {
  if (board.goal === "castle") return moves.some(move => move.isKingsideCastle() || move.isQueensideCastle())
    ? "You can castle here. Move the king two squares toward a rook."
    : "Check the king's path and the story of the rook. Can they castle together?";
  if (board.goal !== "escape") return retry[board.goal];
  if (moves.every(move => move.piece === "k")) return "Only the king can get out of this check. Look for a safe step.";
  if (moves.some(move => move.piece !== "k" && move.isCapture())) return "There is a way out. Which friend can take the checker?";
  return "There is a way out. Which friend can block the line?";
}

function success(board: Board, game: Chess, move?: Move) {
  if (!move) {
    if (board.goal === "escape") return "Checkmate. There is no safe step, capture or block. The king stays on the board.";
    const reasons = (["k", "q"] as const).filter(wing => {
      const corner = game.get(`${wing === "k" ? "h" : "a"}${game.turn() === "w" ? "1" : "8"}`);
      return corner?.type === "r" && corner.color === game.turn();
    }).map(wing => castleObstacle(game, wing).text);
    return reasons.length ? [...new Set(reasons)].join(" ") : "There is no friendly rook in either corner.";
  }
  switch (board.goal) {
    case "castle": return "The king moved two squares and the rook hopped beside it. Legal does not always mean best. Look for pawn shelter and imagine the next attack.";
    case "escape": {
      const [king] = game.findPiece({ type: "k", color: game.turn() });
      if (game.attackers(king, opposite(game.turn())).includes(move.to)) return "You took the checker and ended check!";
      return move.piece === "k" ? "Your king stepped out of every attack!" : "Your helper stopped the line. Check is over!";
    }
    case "retreat": return `Nothing can take your piece on ${move.to} next turn.`;
    case "capture": return "You took the attacker. No one can take your piece right back.";
    case "block": return "The line is blocked. Now look: can they take the helper instead?";
    case "guard": {
      if (!board.target) throw new Error("Missing defense target.");
      const [reply] = legalCapturesOn(new Chess(move.after), board.target);
      const [answer] = legalCapturesOn(new Chess(reply.after), reply.to);
      return `If ${reply.from} takes on ${reply.to}, your helper on ${answer.from} can take back. A trade still costs a piece.`;
    }
  }
}

export function defenseResult(board: Board, code: string) {
  const game = legalPosition(board.fen);
  const moves = game.moves({ verbose: true });
  const move = moves.find(candidate => candidate.lan === code);
  if (!move && code !== "none") return { outcome: "illegal-move", ...illegalCue(game, code) } as const;
  if (solutions(board, game, moves).includes(code)) {
    return { outcome: "completed", text: success(board, game, move), move } as const;
  }
  return { outcome: "wrong-answer", text: retryCue(board, moves) } as const;
}

export function validateDefensePack(input: unknown) {
  const boards = z.array(defenseSchema).parse(input);
  for (const board of boards) {
    const game = legalPosition(board.fen);
    if (game.moves({ verbose: true }).some(move => move.promotion)) throw new Error(`Promotion needs a separate chooser: ${board.id}`);
    if (defenseConcept(board) === "protect-a-piece") {
      const target = board.target && game.get(board.target);
      if (!board.target || target?.color !== game.turn() || target.type === "k") throw new Error(`Invalid defense target: ${board.id}`);
      if (game.isCheck()) throw new Error(`End check first: ${board.id}`);
      const attack = threat(game, board.target);
      if (board.goal === "guard" && legalCapturesOn(new Chess(attack.after), board.target).length) throw new Error(`Already guarded: ${board.id}`);
      if (board.goal === "block" && !["r", "q", "b"].includes(attack.piece)) throw new Error(`Cannot block this attack: ${board.id}`);
    } else if (board.target || (board.goal === "escape" && !game.isCheck())) throw new Error(`Invalid check or castle board: ${board.id}`);
    if (!defenseAnswers(board).length) throw new Error(`No defense fits: ${board.id}`);
  }
  return boards;
}
