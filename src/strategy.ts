import { Chess, SQUARES, type Move, type Square } from "chess.js";
import { z } from "zod";
import { legalCapturesOn, legalPosition } from "./legalPosition";

const text = z.string().trim().min(1);
const moveCode = z.string().regex(/^[a-h][1-8][a-h][1-8]$/);
const planSchema = z.strictObject({ label: text, move: moveCode, reply: moveCode, explanation: text });
export const strategyIdeas = ["knight-room", "bishop-room", "open-file", "find-a-job", "protect-a-friend", "king-shelter", "pawn-neighbors", "pawn-chain", "room-to-grow"] as const;
export const strategyIdeaNames = {
  "knight-room": "Room for a knight", "bishop-room": "Room for a bishop", "open-file": "An empty lane for a rook",
  "find-a-job": "Give a friend a job", "protect-a-friend": "Keep a friend safe", "king-shelter": "Shelter for the king",
  "pawn-neighbors": "Pawn neighbors", "pawn-chain": "A pawn has your back", "room-to-grow": "Room to grow",
} as const satisfies Record<typeof strategyIdeas[number], string>;
const objectives = {
  "knight-room": "room", "bishop-room": "room", "open-file": "open-file", "find-a-job": "explore",
  "protect-a-friend": "safe", "king-shelter": "shelter", "pawn-neighbors": "neighbors", "pawn-chain": "backup", "room-to-grow": "room",
} as const;

export const strategySchema = z.strictObject({
  kind: z.literal("strategy"),
  id: z.string().regex(/^strategy-[a-z0-9-]+$/),
  idea: z.enum(strategyIdeas),
  role: z.enum(["compare", "apply"]),
  title: text,
  fen: text,
  focus: z.enum(SQUARES).optional(),
  instruction: text,
  plans: z.tuple([planSchema, planSchema]),
});

export type StrategyMission = z.infer<typeof strategySchema>;
export type StrategyChoice = 0 | 1;
export const strategyWorld = ({ idea }: StrategyMission) =>
  idea === "knight-room" || idea === "protect-a-friend" || idea === "room-to-grow" ? "thinking" : "strategy";
function objectiveFor(board: StrategyMission) {
  if (board.role === "apply") {
    if (board.idea === "find-a-job") return "room";
    if (board.idea === "knight-room") return "pawn-safe-room";
  }
  return objectives[board.idea];
}
type Objective = ReturnType<typeof objectiveFor>;

function chooseMove(game: Chess, id: string, code: string, step: "plan" | "reply") {
  const move = !game.isGameOver() && game.moves({ verbose: true }).find(candidate => candidate.lan === code);
  if (!move) throw new Error(`${id}: illegal ${step} ${code}`);
  return move;
}

function observe(objective: Objective, move: Move, reply: Move, focus?: Square) {
  if (objective === "explore") return 0;
  const after = new Chess(reply.after);
  const { color } = move;
  const to = focus ?? move.to;
  const forward = color === "w" ? 1 : -1;
  const file = to.charCodeAt(0);
  const rank = Number(to[1]);
  function friendlyPawn(dx: number, dy: number) {
    const x = file + dx;
    const y = rank + dy;
    if (x < 97 || x > 104 || y < 1 || y > 8) return false;
    const piece = after.get(`${String.fromCharCode(x)}${y}` as Square);
    return piece?.type === "p" && piece.color === color;
  }
  if (objective === "safe") return Number(legalCapturesOn(new Chess(move.after), to).length === 0);
  if (objective === "pawn-safe-room" && legalCapturesOn(new Chess(move.after), to).some(capture => capture.piece === "p")) return 0;
  if (after.get(to)?.color !== color) return 0;
  switch (objective) {
    case "room": case "pawn-safe-room":
      return after.isGameOver() ? 0 : new Set(after.moves({ square: to, verbose: true }).map(next => next.to)).size;
    case "open-file": return Number((["w", "b"] as const).every(color => !after.findPiece({ type: "p", color }).some(square => square[0] === to[0])));
    case "shelter": return Number(friendlyPawn(0, forward));
    case "neighbors": return Number(friendlyPawn(-1, 0) || friendlyPawn(1, 0));
    case "backup": return Number(friendlyPawn(-1, -forward) || friendlyPawn(1, -forward));
  }
}

export function strategyLines(board: StrategyMission) {
  const start = legalPosition(board.fen);
  const stuckBishop = board.idea === "find-a-job" && board.role === "apply";
  if (board.idea === "bishop-room" || stuckBishop) {
    const focus = board.focus;
    const bishop = focus && start.get(focus);
    if (!bishop || bishop.type !== "b" || bishop.color !== start.turn()) throw new Error(`${board.id}: expected a bishop to watch`);
    if (stuckBishop && start.moves({ square: focus }).length) throw new Error(`${board.id}: expected a bishop with no legal moves`);
  } else if (board.focus) throw new Error(`${board.id}: unexpected focus square`);
  const objective = objectiveFor(board);
  return board.plans.map(plan => {
    const move = chooseMove(start, board.id, plan.move, "plan");
    const reply = chooseMove(new Chess(move.after), board.id, plan.reply, "reply");
    const observed = observe(objective, move, reply, board.focus);
    if (objective === "safe" && !observed && !(reply.isCapture() && reply.to === move.to)) {
      throw new Error(`${board.id}: unsafe plan must show the capture`);
    }
    return { move, reply, observed };
  });
}

export function strategyResult(board: StrategyMission, choice: StrategyChoice) {
  const lines = strategyLines(board);
  const line = lines[choice];
  const meetsGoal = line.observed >= lines[choice === 0 ? 1 : 0].observed;
  return {
    ...line,
    text: board.plans[choice].explanation,
    // Comparing is practice, not a scored test. Apply boards only score the stated board fact.
    outcome: board.role === "compare" || meetsGoal ? "completed" : "wrong-answer",
  } as const;
}

export function validateStrategyBoard(board: StrategyMission) {
  const [a, b] = board.plans;
  if (a.move === b.move || a.label === b.label) throw new Error(`${board.id}: expected two different plans`);
  const [left, right] = strategyLines(board);
  if (objectiveFor(board) !== "explore" && left.observed === right.observed) {
    throw new Error(`${board.id}: plans must contrast the stated goal`);
  }
}

export function validateStrategyPack(input: unknown) {
  const pack = z.array(strategySchema).parse(input);
  if (new Set(pack.map(board => board.id)).size !== pack.length) throw new Error("Duplicate strategy board ID");
  pack.forEach(validateStrategyBoard);
  for (const idea of strategyIdeas) {
    const boards = pack.filter(board => board.idea === idea);
    if (boards.length !== 2 || boards[0].role !== "compare" || boards[1].role !== "apply") {
      throw new Error(`${idea}: expected one comparison followed by one apply board`);
    }
    if (boards[0].fen.split(" ")[0] === boards[1].fen.split(" ")[0]) throw new Error(`${idea}: expected a different layout`);
  }
  return pack;
}
