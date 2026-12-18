import { Chess, type Move, type Square } from "chess.js";
import { z } from "zod";
import { legalCapturesOn, legalPosition, opposite } from "./legalPosition";

const text = z.string().trim().min(1);
export const endgameSchema = z.strictObject({
  kind: z.literal("endgame"), id: z.string().regex(/^endgame-[a-z0-9-]+$/),
  title: text, instruction: text, introduction: text, hint: text, guided: z.boolean(),
  fen: text, goal: z.enum(["guard", "catch", "promote", "escort", "ladder", "box", "close", "mate", "opposition", "rook"]),
  reply: z.string().regex(/^[a-h][1-8][a-h][1-8]$/).optional(),
});
export type EndgameMission = z.infer<typeof endgameSchema>;
type Goal = EndgameMission["goal"] | "take";

export function endgameConcept({ goal }: EndgameMission) {
  switch (goal) {
    case "guard": case "catch": return "active-king";
    case "promote": case "escort": return "safe-promotion";
    case "box": case "close": case "mate": return "queen-and-king";
    case "ladder": return "ladder-mate";
    case "opposition": return "opposition";
    case "rook": return "rook-mate";
  }
}

function continuation(goal: Goal) {
  switch (goal) {
    case "catch": return { goal: "take", instruction: "Now catch the pawn!", hint: "Step onto the pawn with your king." } as const;
    case "escort": return { goal: "promote", instruction: "Promote safely without a draw.", hint: "Choose a piece that can help make mate by itself with your king." } as const;
    case "ladder": return { goal: "mate", instruction: "Finish with checkmate.", hint: "Keep the fence. Slide the other rook past it to give check." } as const;
  }
}

function kingSteps(game: Chess) {
  return game.moves({ verbose: true, piece: "k" }).map(move => move.to);
}

function stepsBefore(game: Chess) {
  // Only used on quiet queen-and-king boards. Count possible escapes as if
  // the lone king were to move; never change the actual side to play.
  const copy = new Chess(game.fen());
  copy.setTurn(opposite(game.turn()));
  return kingSteps(copy);
}

function fits(goal: Goal, move: Move, after: Chess, before: number, reply?: string) {
  if (goal === "mate" || goal === "rook") return after.isCheckmate();
  if (goal === "take") return move.piece === "k" && move.captured === "p";
  if (goal === "promote") return !!move.promotion && !after.isDraw() && !legalCapturesOn(after, move.to).length;
  if (after.isGameOver()) return false;
  switch (goal) {
    case "guard": case "escort": {
      const [pawn] = after.findPiece({ color: move.color, type: "p" });
      if (!pawn || move.piece !== "k") return false;
      const last = `${pawn[0]}${move.color === "w" ? "8" : "1"}` as Square;
      return after.attackers(goal === "guard" ? pawn : last, move.color).includes(move.to);
    }
    case "catch": return move.piece === "k";
    case "ladder": {
      if (!reply || move.piece !== "r" || !after.isCheck()) return false;
      const axis = reply[0] === reply[2] ? 1 : 0;
      return move.to[axis] === reply[axis];
    }
    case "box": case "close": {
      const fewer = before - kingSteps(after).length;
      return move.piece === (goal === "box" ? "q" : "k") && !after.isCheck() &&
        !after.moves({ verbose: true }).some(m => m.isCapture()) && (goal === "box" ? fewer > 0 : fewer === 1);
    }
    case "opposition": {
      if (move.piece !== "k") return false;
      const [other] = after.findPiece({ type: "k", color: after.turn() });
      const dx = Math.abs(other.charCodeAt(0) - move.to.charCodeAt(0));
      const dy = Math.abs(Number(other[1]) - Number(move.to[1]));
      const gap = `${String.fromCharCode((move.to.charCodeAt(0) + other.charCodeAt(0)) / 2)}${(Number(move.to[1]) + Number(other[1])) / 2}`;
      return ((dx === 2 && !dy) || (dy === 2 && !dx)) && !after.get(gap as Square);
    }
  }
}

type Choice = { move: Move; reply?: Move };
function choices(game: Chess, goal: Goal, reply?: string, before = 0): Choice[] {
  const next = continuation(goal);
  return game.moves({ verbose: true }).flatMap<Choice>(move => {
    const after = new Chess(move.after);
    if (!fits(goal, move, after, before, reply)) return [];
    if (!next) return [{ move }];
    const response = after.moves({ verbose: true }).find(m => m.lan === reply);
    if (!response || response.piece !== (goal === "catch" ? "p" : "k") || !choices(new Chess(response.after), next.goal).length) return [];
    return [{ move, reply: response }];
  });
}

function success(goal: Goal, move: Move) {
  switch (goal) {
    case "take": return "You caught the pawn! Only two kings are left. Neither can make mate. That is a draw.";
    case "guard": return "Your king guards the pawn. They can travel together.";
    case "promote": return "Your pawn changed into a safe new piece. Keep playing from here on a real board!";
    case "escort": return "Your king guards the finish.";
    case "catch": return "You are in reach.";
    case "ladder": return "Check! One rook makes a fence.";
    case "opposition": return "One space between the kings! Neither can step into the gap.";
    case "box": case "close": {
      const count = kingSteps(new Chess(move.after)).length;
      return `A smaller box! The other king still has ${count} safe ${count === 1 ? "step" : "steps"}. No stalemate.`;
    }
    case "mate": case "rook": return "Checkmate! Check and no legal reply. You win without taking the king.";
  }
}

function retry(move: Move, hint: string) {
  const after = new Chess(move.after);
  if (after.isStalemate()) return "Stalemate! No check and no legal move. That is a draw, not a win. Leave a way out or give checkmate.";
  if (after.isInsufficientMaterial()) return "Draw! A king with just a bishop or knight cannot make mate against a lone king.";
  if (move.promotion && legalCapturesOn(after, move.to).length) return "The other king can take your new piece! Guard the last square first.";
  if (after.isCheck() && !after.isCheckmate()) return `Check, but there is a way out. ${hint}`;
  return hint;
}

export function endgameTurn(mission: EndgameMission, first?: string) {
  let game = legalPosition(mission.fen);
  let goal: Goal = mission.goal;
  let { instruction, hint } = mission;
  const escapes = goal === "box" || goal === "close" ? stepsBefore(game) : [];
  let options = choices(game, goal, mission.reply, escapes.length);
  if (first) {
    const reply = options.find(option => option.move.lan === first)?.reply;
    const next = continuation(goal);
    if (!reply || !next) throw new Error(`No example reply for ${first}.`);
    game = new Chess(reply.after);
    ({ goal, instruction, hint } = next);
    options = choices(game, goal);
  }
  const moves = game.moves({ verbose: true });
  const answers = options.map(option => option.move);
  function play(code: string) {
    const move = moves.find(m => m.lan === code);
    if (!move) {
      const [king] = game.findPiece({ type: "k", color: opposite(game.turn()) });
      const text = code.slice(2) === king ? "We never capture a king. Look for checkmate instead."
        : "Try a legal step. Keep the kings apart and your king off attacked squares.";
      return { outcome: "illegal-move", text } as const;
    }
    const option = options.find(o => o.move.lan === code);
    if (!option) return { outcome: "wrong-answer", text: retry(move, hint), move } as const;
    const text = success(goal, move);
    return option.reply ? { outcome: "progress", text, move, reply: option.reply } as const
      : { outcome: "completed", text, move } as const;
  }
  return { game, moves, answers, instruction, hint, escapes, play };
}

export function validateEndgames(input: unknown) {
  const boards = z.array(endgameSchema).parse(input);
  for (const board of boards) {
    const game = legalPosition(board.fen);
    const expected = {
      guard: "p", catch: "P", promote: "p", escort: "p", ladder: "rr",
      box: "q", close: "q", mate: "q", opposition: "p", rook: "r",
    }[board.goal];
    const material = game.board().flat().map(piece => !piece || piece.type === "k" ? ""
      : piece.color === game.turn() ? piece.type : piece.type.toUpperCase()).join("");
    if (material !== expected || game.fen().split(" ")[2] !== "-") throw new Error(`Invalid endgame material or rights: ${board.id}`);
    const { answers } = endgameTurn(board);
    if (game.isGameOver() || game.isCheck() || !answers.length || !!continuation(board.goal) !== !!board.reply) {
      throw new Error(`Invalid endgame position, goal or reply: ${board.id}`);
    }
  }
  return boards;
}
