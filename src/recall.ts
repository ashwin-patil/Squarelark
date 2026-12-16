import { z } from "zod";
import { curriculum } from "./curriculumMap";
import { visionRoundIds, visionRoundSize } from "./engine";
import type { Learner, LearningEvent } from "./learning";

const intervals = [1, 3, 7, 14, 30];
const preference = ["unseen-equivalent", "unseen-alternative", "least-recent", "repeat", "pending-help"] as const;
const clockSchema = z.strictObject({ today: z.iso.date(), sessionId: z.string().min(1) });
type Clock = z.infer<typeof clockSchema>;
type Exercise = ReturnType<typeof curriculum.lookup>;
const key = (ref: Pick<Exercise, "activityId" | "contentVersion">) => `${ref.activityId}@${ref.contentVersion}`;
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
  last: LearningEvent;
  position: number;
  intervening: Set<string>;
};

function level({ completed, independent, delayed, transfer }: Evidence): "Discovered" | "Learning" | "Growing" | "Remembered" | "Mastered" {
  if (transfer && delayed.length >= 2) return "Mastered";
  if (delayed.length) return "Remembered";
  if (independent) return "Growing";
  return completed ? "Learning" : "Discovered";
}

function due(track: Track, clock: Clock) {
  const { schedule, last, intervening } = track;
  if (schedule.kind === "interval") return clock.today >= schedule.dueDate;
  return last.sessionId !== clock.sessionId || (schedule.kind === "retry" && intervening.size >= 2);
}

function interval(event: LearningEvent, days: number): Schedule {
  // The captured calendar day is authoritative, not the reader's offset or a 24-hour timer.
  const date = new Date(`${event.localDate}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return { kind: "interval", eventId: event.id, days, dueDate: date.toISOString().slice(0, 10) };
}

function nextSchedule(
  event: LearningEvent, exercise: Exercise, prior: Track | undefined, evidence: Evidence,
  independent: Map<string, LearningEvent>, previousHelp: LearningEvent | undefined,
): Schedule {
  const { id: eventId, diagnostic, assistance, localDate, sessionId } = event;
  if (event.outcome === "completed") evidence.completed ??= eventId;
  if (!diagnostic) return { kind: "legacy", eventId };
  if (assistance !== "independent" || exercise.variant.kind === "guided") return { kind: "assisted", eventId };
  if (diagnostic !== "solved") return { kind: "retry", eventId };

  // A quick correction is a completion, not a fresh independent retrieval.
  if (prior?.schedule.kind === "retry" && prior.intervening.size < 2 &&
      (prior.last.sessionId === sessionId || (prior.last.localDate === localDate && key(prior.last) === key(event)))) {
    return prior.schedule;
  }
  if (previousHelp?.localDate === localDate) {
    return { kind: "assisted", eventId: previousHelp.id };
  }

  evidence.independent ??= eventId;
  if (exercise.variant.kind === "transfer" && independent.get(key(exercise))?.localDate !== localDate) {
    const source = independent.get(key(exercise.variant.from));
    if (source) evidence.transfer ??= { source: source.id, target: eventId };
  }
  independent.set(key(exercise), event);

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

function explain({ schedule, intervening }: Track) {
  switch (schedule.kind) {
    case "retry": return intervening.size >= 2
      ? "Two other activities have made room for another try."
      : "A new visit is a chance to try again.";
    case "assisted": return "Last time there was help. Try it at your own pace.";
    case "legacy": return "Revisit an earlier activity to see what you remember.";
    case "interval": return "You solved this independently. See what you remember.";
  }
}

/** Project one validated explorer's journal without changing any saved state or route. */
export function recallFor(profile: Learner, clock: Clock) {
  clockSchema.parse(clock);
  const tracks = new Map<string, Track>();
  const seen = new Map<string, number>();
  const independent = new Map<string, LearningEvent>();
  const helped = new Map<string, LearningEvent>();
  for (const [position, event] of profile.history.entries()) {
    const exercise = curriculum.lookup(event);
    if (exercise.mode === "parent") continue;
    seen.set(key(event), position);
    if (event.diagnostic === "progress" || (!event.diagnostic && event.outcome === "practice")) continue;
    if (event.assistance !== "independent") helped.set(key(event), event);

    const { conceptId } = exercise;
    if (event.outcome === "completed") {
      for (const [other, track] of tracks) {
        if (other !== conceptId && track.schedule.kind === "retry" && track.intervening.size < 2) {
          track.intervening.add(key(event));
        }
      }
    }
    const prior = tracks.get(conceptId);
    const evidence = prior?.evidence ?? { discovered: event.id, delayed: [] };
    const schedule = nextSchedule(event, exercise, prior, evidence, independent, helped.get(key(event)));
    tracks.set(conceptId, { last: event, position, schedule, evidence, intervening: new Set() });
  }

  // Oldest last turn first, even when a more recently practised concept keeps missing.
  const ordered = [...tracks].sort(([, a], [, b]) => a.position - b.position);
  const concepts = ordered.map(([conceptId, { evidence, schedule }]) => ({
    conceptId, level: level(evidence), evidence, schedule,
  }));
  const queue = ordered.flatMap(([conceptId, track]) => due(track, clock) ? [{
    conceptId, reason: track.schedule, explanation: explain(track), ...nextExercise(conceptId, track.last, seen, profile),
  }] : []);
  return { concepts, queue };
}
