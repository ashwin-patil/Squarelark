import { z } from "zod";
import { curriculum } from "./curriculumMap";
import { puzzleProvenanceSchema } from "./dailyPuzzles";
import type { Learner, LearningEvent } from "./learning";
import { practiceQuestionRefSchema } from "./practiceVariants";

const points = { completion: 5, independent: 5, recall: 10, "daily-set": 15, challenge: 25, badge: 30 } as const;
const ranks = [
  [0, "Little Explorer"], [50, "Pawn Pioneer"], [150, "Rook Ranger"], [300, "Bishop Adventurer"],
  [500, "Knight Scout"], [750, "Castle Guardian"], [1000, "Royal Explorer"], [1500, "Chess Hero"],
  [2500, "Squarelark Champion"],
] as const;

export function rankFor(lifetime: number) {
  return rankProgressFor(lifetime).rank;
}

export function rankProgressFor(lifetime: number) {
  const index = ranks.findLastIndex(([minimum]) => lifetime >= minimum);
  if (index < 0) throw new Error("Invalid Lark Star total.");
  const [floor, rank] = ranks[index], next = ranks[index + 1];
  return { floor, rank, next: next && { minimum: next[0], rank: next[1] } };
}

export const starEvidenceSchema = z.strictObject({
  recallOf: z.string().min(1).optional(),
  dailySet: z.strictObject({ day: z.iso.date(), position: z.literal([1, 2, 3]) }).optional(),
}).refine(e => e.recallOf || e.dailySet, "Missing star evidence.");

const awardSchema = z.strictObject({
  reason: z.enum(["completion", "independent", "recall", "daily-set", "challenge", "badge"]),
  subject: z.string().min(1),
  eventId: z.string().min(1),
});
type Award = z.infer<typeof awardSchema>;
export const starsSchema = z.strictObject({
  start: z.number().int().nonnegative(),
  awards: z.array(awardSchema),
  helpRequests: z.array(z.strictObject({
    after: z.number().int().nonnegative(), activityId: z.string().min(1), contentVersion: z.literal(1),
    localDate: z.iso.date(), assistance: z.enum(["hinted", "demonstrated"]),
    puzzle: puzzleProvenanceSchema.optional(),
    question: practiceQuestionRefSchema.optional(),
    questionSetId: z.string().min(1).optional(),
  })).optional(),
});
export const emptyStars = (start = 0): z.infer<typeof starsSchema> => ({ start, awards: [] });

type RecallAttempt = Pick<LearningEvent, "activityId" | "contentVersion" | "localDate" | "sessionId" | "diagnostic" | "assistance">;
const boardOnDay = ({ activityId, contentVersion, localDate }: Pick<RecallAttempt, "activityId" | "contentVersion" | "localDate">) =>
  `${activityId}@${contentVersion}:${localDate}`;
const recordsHelp = (event: LearningEvent, legacy: boolean) =>
  event.assistance !== "independent" && (!legacy || !!event.diagnostic || event.outcome === "completed");

// A reward needs a specific miss and an independent return, not just a queue suggestion.
function recallMiss(history: LearningEvent[], index: number, event: RecallAttempt, helpedToday: boolean) {
  const exercise = curriculum.lookup(event);
  const outside = new Set<string>();
  if (!helpedToday && event.diagnostic === "solved" && event.assistance === "independent" &&
      exercise.mode !== "parent" && exercise.format !== "piece") {
    for (let i = index - 1; i >= 0; i--) {
      const prior = history[i];
      if (prior.diagnostic === "progress" || prior.vision?.mode === "parent") continue;
      if (curriculum.lookup(prior).conceptId !== exercise.conceptId) {
        if (prior.diagnostic === "solved") outside.add(prior.activityId);
        continue;
      }
      if (prior.outcome === "practice" && prior.assistance === "independent" &&
          (outside.size >= 2 || (event.localDate > prior.localDate && event.sessionId !== prior.sessionId))) return prior.id;
      break;
    }
  }
}

export function recallEvidenceFor(profile: Learner, event: RecallAttempt) {
  const { start, helpRequests = [] } = profile.stars;
  const boardDay = boardOnDay(event);
  const helpedToday = helpRequests.some(help => boardOnDay(help) === boardDay) ||
    profile.history.some((prior, index) => recordsHelp(prior, index < start) && boardOnDay(prior) === boardDay);
  const history = profile.history.slice(start);
  return recallMiss(history, history.length, event, helpedToday);
}

// The same deterministic projection creates the ledger and verifies it on import.
export function earnedStars(profile: Learner): Award[] {
  const { start, helpRequests = [] } = profile.stars;
  const legacy = profile.history.slice(0, start);
  if (start > profile.history.length || legacy.some(e => e.starEvidence || e.dailyAdventure)) {
    throw new Error("Invalid Lark Star history boundary.");
  }
  const history = profile.history.slice(start);
  const adventures = new Set(history.filter(e => e.dailyAdventure).map(e => e.sessionId));
  if (profile.adventure) adventures.add(profile.adventure.id);
  const awards: Award[] = [];
  const seen = new Set<string>();
  const helped = new Set<string>();
  for (const event of legacy) {
    if (recordsHelp(event, true)) helped.add(boardOnDay(event));
  }
  const daily = new Map<string, Set<string>>();
  const puzzleSolves = new Map<string, number>();
  let request = 0;
  for (const [index, event] of history.entries()) {
    // Journal order, not the device clock, decides which requests preceded this solve.
    while (helpRequests[request]?.after === start + index) {
      const help = helpRequests[request++];
      helped.add(boardOnDay(help));
    }
    if (!event.diagnostic) throw new Error("Missing Lark Star attempt diagnostic.");
    const { recallOf, dailySet } = event.starEvidence ?? {};
    const exercise = curriculum.lookup(event);
    const board = `${event.activityId}@${event.contentVersion}`;
    const boardDay = boardOnDay(event);
    if (recordsHelp(event, false)) helped.add(boardDay);
    if (recallOf && recallMiss(history, index, event, helped.has(boardDay)) !== recallOf) {
      throw new Error("Invalid recall evidence.");
    }
    if (dailySet) {
      const { day, position } = dailySet;
      const solved = daily.get(day) ?? new Set<string>();
      if (event.diagnostic !== "solved" || exercise.mode !== "world" || event.journeyPosition !== undefined ||
          event.practiceSetId || event.puzzle || adventures.has(event.sessionId) ||
          (position === 1 && day !== event.localDate) || position !== solved.size + 1 || solved.has(board)) {
        throw new Error("Invalid daily set evidence.");
      }
      daily.set(day, solved.add(board));
    }
    if (event.diagnostic !== "solved") continue;
    function earn(reason: Award["reason"], subject: string) {
      const key = `${reason}:${subject}`;
      if (seen.has(key)) return;
      seen.add(key);
      awards.push({ reason, subject, eventId: event.id });
    }
    earn("completion", board);
    if (event.assistance === "independent") earn("independent", board);
    if (recallOf) earn("recall", exercise.conceptId);
    if (dailySet?.position === 3) earn("daily-set", dailySet.day);
    if (event.puzzle) {
      // The pinned set validates order and distinct boards. Count only post-upgrade solves.
      const { day } = event.puzzle;
      const count = (puzzleSolves.get(day) ?? 0) + 1;
      puzzleSolves.set(day, count);
      if (count === 3) earn("daily-set", day);
    }
    if (exercise.mode === "world" && exercise.difficulty === "challenge") earn("challenge", exercise.worldId);
    for (const badge of profile.badges) {
      if (badge.evidence.at(-1) === event.id && badge.awardedAt === event.timestamp) earn("badge", badge.id);
    }
  }
  return awards;
}

export function validateStars(profile: Learner) {
  const expected = earnedStars(profile), actual = profile.stars.awards;
  if (actual.length !== expected.length || expected.some(({ reason, subject, eventId }, i) =>
    actual[i].reason !== reason || actual[i].subject !== subject || actual[i].eventId !== eventId)) {
    throw new Error("Invalid Lark Star award evidence.");
  }
}

export function awardDetails(profile: Learner, from: number) {
  const dates = new Map(profile.history.map(event => [event.id, event.localDate]));
  return profile.stars.awards.slice(from).map(award => {
    const localDate = dates.get(award.eventId);
    if (!localDate) throw new Error("Missing Lark Star event.");
    return { ...award, localDate, points: points[award.reason] };
  });
}

export type StarAward = ReturnType<typeof awardDetails>[number];

export function starsFor(profile: Learner, day: string) {
  z.iso.date().parse(day);
  const awards = awardDetails(profile, 0);
  let daily = 0, lifetime = 0;
  for (const award of awards) {
    lifetime += award.points;
    if (award.localDate === day) daily += award.points;
  }
  return { lifetime, daily, rank: rankFor(lifetime), awards };
}
