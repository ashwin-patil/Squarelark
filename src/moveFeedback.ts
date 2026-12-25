import type { Move, PieceSymbol } from "chess.js";
import type { Mission, Piece } from "./engine";
import { activities } from "./game";
import type { Learner, RecordInput } from "./learning";

type AwardState = Pick<Learner, "completed"> & { badges: readonly Pick<Learner["badges"][number], "id">[] };
type MoveDetails = { piece: Piece["type"]; to: string; captured?: Piece["type"] };
const firstKnight = activities.find(activity => activity.kind === "knight");
export type MoveResult = { text: string } & (
  { art: "piece"; piece: Piece["type"] } | { art: "lantern" | "basket" | "ribbon" }
);

export type BoardAnswer = { status: "correct" | "wrong"; squares: readonly string[] };

export function describeTargets(m: Mission, answers: string[]): MoveResult {
  const squares = answers.join(", ");
  return m.kind === "movement"
    ? { art: "ribbon", text: `Your ${m.piece} can reach ${squares} in one move.` }
    : m.kind === "danger"
      ? { art: "lantern", text: `You spotted the pieces under attack on ${squares}.` }
      : { art: "lantern", text: answers.length === 1 ? `You lit the lantern on ${squares}.` : `You lit the lanterns on ${squares}.` };
}

export function describeTrace(piece: Piece["type"], to: string): MoveResult {
  return { art: "ribbon", text: `Your ${piece} followed the path to ${to}.` };
}

export function boardAnswer(outcome: RecordInput["outcome"], attempt?: string | readonly string[]): BoardAnswer | undefined {
  if (!attempt || !attempt.length) return;
  if (outcome === "completed") return { status: "correct", squares: typeof attempt === "string" ? [attempt] : attempt };
  if (outcome === "wrong-answer" || outcome === "bad-trace") {
    // An exact-set miss grades the set, not each selected square. Even a correct subset can be incomplete.
    return { status: "wrong", squares: typeof attempt === "string" ? [attempt] : [] };
  }
}

export function legalMoveRetry(cue: string) {
  return `That move is legal, but it misses the goal. ${cue}`;
}

export function acceptedAwards(before: AwardState, after: AwardState, activityId: string) {
  const badgeIds = new Set(before.badges.map(badge => badge.id));
  return {
    knightKeepsake: activityId === firstKnight?.id && !before.completed[activityId] && !!after.completed[activityId],
    badgeIds: after.badges.filter(badge => !badgeIds.has(badge.id)).map(badge => badge.id),
  };
}

export const notationPieceNames: Record<PieceSymbol, Piece["type"]> = {
  p: "pawn", n: "knight", b: "bishop", r: "rook", q: "queen", k: "king",
};

export function recognitionRetry(picked: Piece["type"], clue: string) {
  return `That’s the ${picked}. ${clue}`;
}

export function describeMove({ piece, to, captured }: MoveDetails): MoveResult {
  return {
    art: captured ? "basket" : "lantern",
    text: `Your ${piece} ${piece === "knight" ? "hopped to" : "reached"} ${to}${captured ? ` and caught the ${captured}` : ""}.`,
  };
}

export function describeNotation({ san, to, captured, promotion }: Pick<Move, "san" | "to" | "captured" | "promotion">): MoveResult {
  if (san.startsWith("O-O")) return { art: "lantern", text: `${san}: Your king reached ${to} and the rook moved beside it.` };
  if (promotion) return {
    art: captured ? "basket" : "lantern",
    text: `${san}: Your pawn ${captured ? "captured on" : "reached"} ${to} and became a ${notationPieceNames[promotion]}.`,
  };
  if (captured) return { art: "basket", text: `${san}: You captured and landed on ${to}.` };
  return { art: "lantern", text: `${san}: Your piece reached ${to}.` };
}
