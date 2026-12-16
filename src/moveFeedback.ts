import type { Move } from "chess.js";
import type { Piece } from "./engine";
import { activities } from "./game";
import type { Learner } from "./learning";

type AwardState = Pick<Learner, "completed"> & { badges: readonly Pick<Learner["badges"][number], "id">[] };
type MoveDetails = { piece: Piece["type"]; to: string; captured?: Piece["type"] };
const firstKnight = activities.find(activity => activity.kind === "knight");
export type MoveResult = { text: string } & (
  { art: "piece"; piece: Piece["type"] } | { art: "lantern" | "basket" | "ribbon" }
);

export function acceptedAwards(before: AwardState, after: AwardState, activityId: string) {
  const badgeIds = new Set(before.badges.map(badge => badge.id));
  return {
    knightKeepsake: activityId === firstKnight?.id && !before.completed[activityId] && !!after.completed[activityId],
    badgeIds: after.badges.filter(badge => !badgeIds.has(badge.id)).map(badge => badge.id),
  };
}

export type LessonAwards = ReturnType<typeof acceptedAwards>;

export function recognitionRetry(picked: Piece["type"], clue: string) {
  return `That’s the ${picked}. ${clue}`;
}

export function describeMove({ piece, to, captured }: MoveDetails): MoveResult {
  return {
    art: captured ? "basket" : "lantern",
    text: `Your ${piece} ${piece === "knight" ? "hopped to" : "reached"} ${to}${captured ? ` and caught the ${captured}` : ""}.`,
  };
}

export function describeNotation({ san, to, captured }: Pick<Move, "san" | "to" | "captured">): MoveResult {
  if (san.startsWith("O-O")) return { art: "lantern", text: `${san}: Your king reached ${to} and the rook moved beside it.` };
  if (captured) return { art: "basket", text: `${san}: You captured and landed on ${to}.` };
  return { art: "lantern", text: `${san}: Your piece reached ${to}.` };
}
