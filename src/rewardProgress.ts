import { celebrationsFor } from "./celebrations";
import { catalog, isParentVision, towerFor, visionCatalog, worldDefinitions } from "./engine";
import type { Learner } from "./learning";
import { acceptedAwards } from "./moveFeedback";
import { rankProgressFor, starsFor, type StarAward } from "./stars";

type WorldProgress = { id: string; name: string; explored: number; total: number };
type Prize = ReturnType<typeof celebrationsFor>["dailyPrizes"][number];
export type LessonRewards = ReturnType<typeof acceptedAwards> & {
  stars: number; bonuses: { reason: "recall" | "daily-set"; points: number }[];
  rankProgress?: { rank: string; remaining?: number };
  comeback: boolean;
  prize?: Prize & { resetId: string | undefined }; bestStreak?: number; newTower?: string; world?: WorldProgress; newRank?: string;
};

export function rewardMoment(awards: LessonRewards | null, journey?: "outing" | "journey") {
  if (journey === "journey") return "journey";
  if (awards?.world && awards.world.explored === awards.world.total) return "world";
  if (awards?.newRank || awards?.knightKeepsake || awards?.badgeIds.length) return "award";
  if (journey === "outing") return "outing";
  if (awards?.comeback) return "comeback";
  return "correct";
}

export function castleProgress(profile: Learner): { towers: string[]; worlds: WorldProgress[] } {
  const worlds = worldDefinitions.map(({ id, name, activities }) => {
    const boards = id === "vision" ? [...activities, ...visionCatalog] : activities;
    return { id, name, explored: boards.filter(m => profile.completed[m.id]).length, total: boards.length };
  });
  return { towers: castleTrailTowers(profile), worlds };
}

export function castleTrailTowers(profile: Learner): string[] {
  return [...new Set(catalog.filter(m => profile.completed[m.id]).map(m => towerFor(m.kind)))];
}

export function acceptedLessonAwards(before: Learner, after: Learner, eventId: string, newAwards: StarAward[]): LessonRewards | null {
  if (before.id !== after.id || before.history.some(e => e.id === eventId)) return null;
  const event = after.history.find(e => e.id === eventId);
  if (!event || event.outcome !== "completed" || isParentVision(event.activityId)) return null;
  const previous = celebrationsFor(before), current = celebrationsFor(after);
  const oldCastle = castleProgress(before), castle = castleProgress(after);
  const oldRank = starsFor(before, event.localDate).rank;
  const { lifetime } = starsFor(after, event.localDate);
  const { rank, next } = rankProgressFor(lifetime);
  const prize = current.unviewedPrizes.find(prize => prize.eventId === eventId);
  const earned = newAwards.filter(award => award.eventId === eventId);
  const stars = earned.reduce((total, award) => total + award.points, 0);
  const prior = before.history.findLast(e => e.activityId === event.activityId && e.sessionId === event.sessionId &&
    (e.outcome === "completed" || e.diagnostic && e.diagnostic !== "progress"));
  return {
    ...acceptedAwards(before, after, event.activityId),
    stars,
    rankProgress: stars ? { rank, remaining: next && next.minimum - lifetime } : undefined,
    comeback: prior?.outcome === "practice",
    bonuses: earned.flatMap(({ reason, points }) => reason === "recall" || reason === "daily-set" ? [{ reason, points }] : []),
    newRank: rank === oldRank ? undefined : rank,
    bestStreak: current.bestStreak > previous.bestStreak ? current.bestStreak : undefined,
    prize: prize && { ...prize, resetId: after.journey.resetId },
    newTower: castle.towers.find(tower => !oldCastle.towers.includes(tower)),
    world: castle.worlds.find((world, index) => world.explored > oldCastle.worlds[index].explored),
  };
}
