import { isParentVision } from "./engine";
import type { Learner } from "./learning";

const cosmetics = ["frog-hat", "knight-glasses", "castle-flag"] as const;
const dayMs = 86_400_000;

type DailyPrize = {
  id: string;
  localDate: string;
  eventId: string;
  cosmeticId: typeof cosmetics[number];
};

export function celebrationsFor(profile: Learner) {
  const practiceDays = new Map<string, string | undefined>();
  for (const event of profile.history) {
    if (isParentVision(event.activityId)) continue;
    if (!practiceDays.has(event.localDate)) practiceDays.set(event.localDate, undefined);
    if (event.outcome === "completed" && practiceDays.get(event.localDate) === undefined) {
      practiceDays.set(event.localDate, event.id);
    }
  }

  let bestStreak = 0, consecutive = 0, previousDay = -Infinity;
  const dailyPrizes: DailyPrize[] = [];
  const days = [...practiceDays].sort(([a], [b]) => a.localeCompare(b));
  for (const [localDate, eventId] of days) {
    // Treat the saved local date as a calendar day, regardless of DST or the current device zone.
    const day = Date.parse(localDate) / dayMs;
    consecutive = day === previousDay + 1 ? consecutive + 1 : 1;
    bestStreak = Math.max(bestStreak, consecutive);
    previousDay = day;
    if (eventId === undefined) continue;
    const cosmeticIndex = ((day % cosmetics.length) + cosmetics.length) % cosmetics.length;
    dailyPrizes.push({ id: JSON.stringify([profile.id, localDate, eventId]), localDate, eventId, cosmeticId: cosmetics[cosmeticIndex] });
  }
  const viewed = new Set(profile.viewedPrizeIds);
  return { bestStreak, dailyPrizes, unviewedPrizes: dailyPrizes.filter(prize => !viewed.has(prize.id)) };
}
