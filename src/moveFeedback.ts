import type { Piece } from "./engine";
import { activities } from "./game";
import type { Learner } from "./learning";

type AwardState = Pick<Learner, "completed"> & { badges: readonly Pick<Learner["badges"][number], "id">[] };
type MoveDetails = { piece: Piece["type"]; to: string; captured?: Piece["type"] };
const firstKnight = activities.find(activity => activity.kind === "knight");

export function acceptedAwards(before: AwardState, after: AwardState, activityId: string) {
  const badgeIds = new Set(before.badges.map(badge => badge.id));
  return {
    knightKeepsake: activityId === firstKnight?.id && !before.completed[activityId] && !!after.completed[activityId],
    badgeIds: after.badges.filter(badge => !badgeIds.has(badge.id)).map(badge => badge.id),
  };
}

export function recognitionRetry(picked: Piece["type"], clue: string) {
  return `That’s the ${picked}. ${clue}`;
}

export function describeMove({ piece, to, captured }: MoveDetails) {
  return {
    art: captured ? "basket" as const : "lantern" as const,
    text: `Your ${piece} ${piece === "knight" ? "hopped to" : "reached"} ${to}${captured ? ` and caught the ${captured}` : ""}.`,
  };
}
