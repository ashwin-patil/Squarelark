import { z } from "zod";
import { curriculum } from "./curriculumMap";
import { dailyCatalog, visionRoundIds, visionRoundSize } from "./engine";
import type { Learner, LearningEvent } from "./learning";

const intervals = [1, 3, 7, 14, 30];
const dailyIds = new Set(dailyCatalog.map(mission => mission.id));
const preference = ["unseen-equivalent", "unseen-alternative", "least-recent", "repeat", "pending-help"] as const;
const clockSchema = z.strictObject({ today: z.iso.date(), sessionId: z.string().min(1) });
type Clock = z.infer<typeof clockSchema>;
type Exercise = ReturnType<typeof curriculum.lookup>;
const key = (ref: Pick<Exercise, "activityId" | "contentVersion">) => `${ref.activityId}@${ref.contentVersion}`;
const boardDay = (event: LearningEvent) => `${key(event)}:${event.localDate}`;
type Schedule =
  | { kind: "retry"; eventId: string }
  | { kind: "assisted" | "legacy"; eventId: string }
  | { kind: "interval"; eventId: string; days: number; dueDate: string };

type Evidence = {
  discovered: string;
  completed?: string;
  independent?: string;
  delayed: string[];
  transfer?: { source: string; target: string };
};

type Track = {
  evidence: Evidence;
  schedule: Schedule;
  assistedReturn?: { schedule: Schedule; last: LearningEvent };
  last: LearningEvent;
  position: number;
  intervening: Set<string>;
  retryDays: Set<string>;
};

type Attempts = {
  independent: Map<string, string>;
  helped: Map<string, string>;
  completedDays: Set<string>;
};

function level({ completed, independent, delayed, transfer }: Evidence): "Discovered" | "Learning" | "Growing" | "Remembered" | "Mastered" {
  if (transfer && delayed.length >= 2) return "Mastered";
  if (delayed.length) return "Remembered";
  if (independent) return "Growing";
  return completed ? "Learning" : "Discovered";
}

function dailyGroups({ adventure, history }: Learner) {
  const groups = new Set<string>();
  if (!adventure) return groups;
  groups.add(adventure.id);
  const sessions = new Map<string, LearningEvent[]>();
  for (const event of history) {
    const rows = sessions.get(event.sessionId);
    if (rows) rows.push(event);
    else sessions.set(event.sessionId, [event]);
  }
  // Only a finished 4- or 5-stop outing can have been replaced. Within its ID, a
  // practice row must be followed by another attempt at the same stop.
  for (const [id, rows] of sessions) {
    if (id === adventure.id || rows.length < 4) continue;
    const stops = rows.filter(row => row.outcome === "completed");
    if (stops.length !== 4 && stops.length !== 5) continue;
    // Replacement requires a different start date, not necessarily a later one.
    if (!rows.some(row => row.localDate !== adventure.localDate)) continue;
    if (rows.every((row, i) => row.journeyPosition === undefined &&
        dailyIds.has(row.activityId) && (row.outcome === "completed" || row.activityId === rows[i + 1]?.activityId))) {
      groups.add(id);
    }
  }
  return groups;
}

function hasReturned(last: LearningEvent, next: Clock | LearningEvent, groups: ReadonlySet<string>) {
  const today = "today" in next ? next.today : next.localDate;
  if (groups.has(last.sessionId) || groups.has(next.sessionId)) {
    return today > last.localDate;
  }
  return last.sessionId !== next.sessionId || today >= addDays(last.localDate, 2);
}

function due({ schedule, intervening, last }: Track, next: Clock | LearningEvent, groups: ReadonlySet<string>) {
  if (schedule.kind === "interval") return ("today" in next ? next.today : next.localDate) >= schedule.dueDate;
  if (schedule.kind === "retry" && intervening.size >= 2) return true;
  return hasReturned(last, next, groups);
}

function addDays(localDate: string, days: number) {
  // The captured calendar day is authoritative, not the reader's offset or a 24-hour timer.
  const date = new Date(`${localDate}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

function interval(event: LearningEvent, days: number): Schedule {
  return { kind: "interval", eventId: event.id, days, dueDate: addDays(event.localDate, days) };
}

function nextSchedule(
  event: LearningEvent, exercise: Exercise, prior: Track | undefined, evidence: Evidence,
  attempts: Attempts, groups: ReadonlySet<string>,
): Schedule {
  const { id: eventId, diagnostic, assistance, localDate } = event;
  const board = key(event);
  const day = boardDay(event);
  const repeated = attempts.completedDays.has(day);
  if (event.outcome === "completed") {
    evidence.completed ??= eventId;
    attempts.completedDays.add(day);
  }
  if (assistance !== "independent") attempts.helped.set(day, eventId);
  if (!diagnostic) return { kind: "legacy", eventId };
  if (assistance !== "independent" || exercise.variant.kind === "guided") return { kind: "assisted", eventId };
  if (diagnostic !== "solved") return { kind: "retry", eventId };
  // PieceChoices shows both the target and named options even without a requested hint.
  if (exercise.format === "piece") return { kind: "assisted", eventId };

  // A quick correction is a completion, not a fresh independent retrieval.
  if (prior && prior.retryDays.size && prior.intervening.size < 2) {
    if (prior.retryDays.has(day) || (prior.schedule.kind !== "interval" && !due(prior, event, groups))) return prior.schedule;
  }
  const previousHelp = attempts.helped.get(day);
  if (previousHelp) return { kind: "assisted", eventId: previousHelp };

  evidence.independent ??= eventId;
  if (exercise.variant.kind === "transfer" && !repeated) {
    const source = attempts.independent.get(key(exercise.variant.from));
    if (source) evidence.transfer ??= { source, target: eventId };
  }
  attempts.independent.set(board, eventId);

  const previous = prior?.schedule;
  if (previous?.kind !== "interval") return interval(event, intervals[0]);
  if (localDate < previous.dueDate) return previous;
  evidence.delayed.push(eventId);
  return interval(event, intervals[Math.min(intervals.indexOf(previous.days) + 1, intervals.length - 1)]);
}

function nextVisionTarget({ round }: Learner["vision"]) {
  if (round && round.cursor < visionRoundSize) return visionRoundIds(round.index)[round.cursor];
  return visionRoundIds(round ? round.index + 1 : 0)[0];
}

function nextExercise(conceptId: string, last: LearningEvent, seen: Map<string, number>, profile: Learner) {
  const previous = curriculum.lookup(last);
  const selectionFor = (item: Exercise): typeof preference[number] => {
    const help = profile.pendingHelp[item.activityId];
    if (help && help !== "independent") return "pending-help";
    if (key(item) === key(previous)) return "repeat";
    if (seen.has(key(item)) || Object.hasOwn(profile.completed, item.activityId)) return "least-recent";
    return item.format === previous.format ? "unseen-equivalent" : "unseen-alternative";
  };
  const candidates = curriculum.forConcept(conceptId)
    .filter(item => item.variant.kind !== "guided" &&
      (item.mode === "world" || item.mode === "round" && item.activityId === nextVisionTarget(profile.vision)))
    .map(item => ({ ...item, selection: selectionFor(item), seenAt: seen.get(key(item)) ?? -1 }))
    .sort((a, b) => preference.indexOf(a.selection) - preference.indexOf(b.selection) || a.seenAt - b.seenAt);
  const choice = candidates[0];
  if (!choice) throw new Error(`No recall exercise for ${conceptId}`);
  return { activityId: choice.activityId, contentVersion: choice.contentVersion, selection: choice.selection };
}

function explain({ schedule, intervening, last }: Track, clock: Clock) {
  switch (schedule.kind) {
    case "retry": return intervening.size >= 2
      ? "Two other activities have made room for another try."
      : clock.today > last.localDate ? "Another day is a chance to try again." : "A new visit is a chance to try again.";
    case "assisted": return curriculum.lookup(last).format === "piece"
      ? "The piece and its name are visible. Practise matching them again."
      : "You had help earlier. Try it at your own pace.";
    case "legacy": return "Revisit an earlier activity to see what you remember.";
    case "interval": return "You solved this independently. See what you remember.";
  }
}

/** Project one validated explorer's journal without changing any saved state or route. */
export function recallFor(profile: Learner, clock: Clock) {
  clockSchema.parse(clock);
  const groups = dailyGroups(profile);
  const tracks = new Map<string, Track>();
  const seen = new Map<string, number>();
  const attempts: Attempts = { independent: new Map(), helped: new Map(), completedDays: new Set() };
  for (const [position, event] of profile.history.entries()) {
    const exercise = curriculum.lookup(event);
    if (exercise.mode === "parent") continue;
    seen.set(key(event), position);
    if (event.diagnostic === "progress" || (!event.diagnostic && event.outcome === "practice")) continue;

    const { conceptId } = exercise;
    if (event.outcome === "completed") {
      for (const [other, track] of tracks) {
        if (other !== conceptId && track.retryDays.size && track.intervening.size < 2) {
          track.intervening.add(key(event));
        }
      }
    }
    const prior = tracks.get(conceptId);
    const evidence = prior?.evidence ?? { discovered: event.id, delayed: [] };
    const schedule = nextSchedule(event, exercise, prior, evidence, attempts, groups);
    const retryDays = prior && prior.intervening.size < 2 ? prior.retryDays : new Set<string>();
    if (schedule.kind === "retry") retryDays.add(boardDay(event));
    // A quick correction can reuse an earlier assisted schedule; only new support
    // on another board preserves the gap already earned since the miss.
    const supportedInterlude = prior && prior.schedule.kind !== "interval" && retryDays.size &&
      schedule.kind === "assisted" && schedule.eventId === event.id &&
      event.diagnostic === "solved" && !retryDays.has(boardDay(event));
    const intervening = supportedInterlude ? prior.intervening : new Set<string>();
    // Another board can earn an interval before the promised next-visit review.
    const help = prior?.schedule.kind === "assisted"
      ? { schedule: prior.schedule, last: prior.last } : prior?.assistedReturn;
    const assistedReturn = schedule.kind === "interval" && help && !hasReturned(help.last, event, groups)
      ? help : undefined;
    tracks.set(conceptId, { last: event, position, schedule, evidence, retryDays, intervening, assistedReturn });
  }

  // Oldest last turn first, even when a more recently practised concept keeps missing.
  const ordered = [...tracks].sort(([, a], [, b]) => a.position - b.position);
  const concepts = ordered.map(([conceptId, { evidence, schedule }]) => ({
    conceptId, level: level(evidence), evidence, schedule,
  }));
  const queue = ordered.flatMap(([conceptId, track]) => {
    const help = track.assistedReturn;
    const review = help && hasReturned(help.last, clock, groups) ? { ...track, ...help } : track;
    if (!due(review, clock, groups)) return [];
    return [{
      conceptId, reason: review.schedule, explanation: explain(review, clock), ...nextExercise(conceptId, track.last, seen, profile),
    }];
  });
  return { concepts, queue };
}
