import type { Move, PieceSymbol } from "chess.js";
import type { AttemptEvent } from "./components/MissionPlayer";
import type { Assistance } from "./learning";
import { evaluateTreasureCapture, treasureAnswers, type TreasureExample } from "./treasureTraders";

type BoardExample = Extract<TreasureExample, { fen: string }>;
const names = { p: "pawn", n: "knight", b: "bishop", r: "rook", q: "queen", k: "king" } as const satisfies Record<PieceSymbol, string>;
const side = (move: Move) => move.color === "w" ? "White" : "Black";
export const treasureMoveCode = (move: Move) => move.from + move.to;
function takenPiece(move: Move) {
  if (!move.captured) throw new Error(`Missing captured piece: ${move.san}`);
  return names[move.captured];
}
const moveText = (move: Move) => `${side(move)} ${names[move.piece]} on ${move.from} takes the ${takenPiece(move)} on ${move.to}.`;

export function treasureCaptureChoices(example: BoardExample) {
  const choices = "choices" in example ? example.choices : [example.capture];
  return choices.map(choice => evaluateTreasureCapture(example.fen, choice));
}

export function treasurePreview(exchange: ReturnType<typeof evaluateTreasureCapture>) {
  const [reply] = exchange.replies;
  return {
    capture: {
      fen: exchange.capture.after, text: moveText(exchange.capture),
      squares: [exchange.capture.from, exchange.capture.to],
    },
    replies: exchange.replies.map(move => ({
      id: treasureMoveCode(move), fen: move.after, text: moveText(move), squares: [move.from, move.to],
    })),
    material: reply ? `${side(exchange.capture)} took a ${takenPiece(exchange.capture)}. ${side(reply)} took a ${takenPiece(reply)} back.`
      : "No legal move takes that piece back on this square.",
    taken: takenPiece(exchange.capture),
    returned: reply ? takenPiece(reply) : undefined,
  };
}

export function treasureAttempt(example: TreasureExample, answer: string, help: Assistance) {
  const correct = treasureAnswers(example).includes(answer);
  return {
    outcome: correct ? "completed" : "wrong-answer",
    assistance: example.guided ? "demonstrated" : help,
  } as const;
}

export function treasureCaptureAction(example: BoardExample, choice: string, help: Assistance) {
  if (example.kind === "good-deal") return { kind: "inspect", choice } as const;
  const attempt = treasureAttempt(example, choice, help);
  return { kind: "predict", choice, attempt, saveAt: attempt.outcome === "completed" ? "finish" : "reveal" } as const;
}

export function treasureReviewHelp(attempt: Pick<AttemptEvent, "outcome" | "assistance">) {
  return attempt.outcome === "wrong-answer" && attempt.assistance === "independent" ? "hinted" as const : undefined;
}
