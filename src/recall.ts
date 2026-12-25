import { z } from "zod";
import { curriculum, isLabRevisit } from "./curriculumMap";
import { dailyCatalog, isFluency, missionById, visionRoundIds, visionRoundSize, type Piece } from "./engine";
import type { Learner, LearningEvent } from "./learning";
import { visionLab } from "./visionLab";

const intervals = [1, 3, 7, 14, 30];
const dailyIds = new Set(dailyCatalog.map(mission => mission.id));
const preference = ["unseen-equivalent", "unseen-alternative", "least-recent", "repeat", "pending-help"] as const;
const clockSchema = z.strictObject({ today: z.iso.date(), sessionId: z.string().min(1) });
type Clock = z.infer<typeof clockSchema>;
type Exercise = ReturnType<typeof curriculum.lookup>;
const key = (ref: Pick<Exercise, "activityId" | "contentVersion">) => `${ref.activityId}@${ref.contentVersion}`;
const boardDay = (event: LearningEvent) => `${key(event)}:${event.localDate}`;
type Retry = { kind: "retry"; eventId: string };
type Schedule =
  | Retry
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
  retry?: Retry;
  retryDays: Map<string, Set<string>>;
};

type Attempts = {
  independent: Map<string, string>;
  independentEvents: Set<string>;
  transfers: Map<string, string>;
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
  const groups = new Set(history.filter(event => event.dailyAdventure).map(event => event.sessionId));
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
    if (rows.every((row, i) => row.journeyPosition === undefined && !row.puzzle && !row.practiceSetId &&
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

function dueReason({ schedule, retry, intervening, last, assistedReturn }: Track, clock: Clock, groups: ReadonlySet<string>) {
  if (retry && intervening.size >= 2) return retry;
  if (assistedReturn && hasReturned(assistedReturn.last, clock, groups)) return assistedReturn.schedule;
  const ready = schedule.kind === "interval"
    ? clock.today >= schedule.dueDate
    : hasReturned(last, clock, groups);
  return ready ? schedule : undefined;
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
  attempts: Attempts, groups: ReadonlySet<string>, firstExposure: boolean, startedWith?: string,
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
    const sameDay = prior.retryDays.get(board)?.has(localDate);
    if (sameDay || (prior.schedule.kind !== "interval" && !hasReturned(prior.last, event, groups))) return prior.schedule;
  }
  const previousHelp = attempts.helped.get(day);
  if (previousHelp) return { kind: "assisted", eventId: previousHelp };

  evidence.independent ??= eventId;
  if (exercise.variant.kind === "transfer" && (needsFreshBoard(exercise) ? firstExposure || startedWith : !repeated)) {
    const source = startedWith ?? attempts.independent.get(key(exercise.variant.from));
    if (source) {
      evidence.transfer ??= { source, target: eventId };
      attempts.transfers.set(eventId, source);
    }
  }
  attempts.independent.set(board, eventId);
  attempts.independentEvents.add(eventId);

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

function needsFreshBoard(item: Exercise) {
  return item.mode === "lab" || item.format === "mixed-move" || item.format === "masters";
}

function canRecommendBoard(item: Exercise, exposed: boolean, independent: Attempts["independent"]) {
  return !needsFreshBoard(item) || item.variant.kind !== "transfer" || exposed || independent.has(key(item.variant.from));
}

export function movementPiece(activityId: string) {
  const mission = missionById(activityId);
  if (isFluency(mission) && (mission.task.kind === "identify" || mission.task.kind === "blocker")) return undefined;
  if (mission.kind === "movement") return mission.piece;
  if (mission.kind === "knight" || mission.kind === "rook" || mission.kind === "bishop") return mission.kind;
  return undefined;
}

function defender(activityId: string) {
  const mission = missionById(activityId);
  return mission.kind === "interaction" && mission.topic === "defend"
    ? mission.pieces.find(piece => piece.square === mission.from)?.type : undefined;
}

export function familiarDefender(previous: string, candidate: string, known: ReadonlySet<Piece["type"]>) {
  const original = defender(previous);
  const replacement = defender(candidate);
  return !original || !!replacement && (original === replacement || known.has(replacement));
}

function nextExercise(conceptId: string, last: LearningEvent, seen: Map<string, number>,
  independent: Attempts["independent"], profile: Learner, guidedReturn: boolean,
  knownMovement: ReadonlySet<Piece["type"]>) {
  const previous = curriculum.lookup(last);
  const exercises = curriculum.forConcept(conceptId);
  const hasTriedFluency = exercises.some(item => item.format.startsWith("fluency-") &&
    (seen.has(key(item)) || Object.hasOwn(profile.completed, item.activityId)));
  if (guidedReturn && previous.mode === "world" && previous.variant.kind !== "guided") {
    const guides = exercises.filter(item => item.variant.kind === "guided" && item.mode === "world" &&
      (hasTriedFluency || !item.format.startsWith("fluency-")));
    const guide = guides.find(item => item.format === previous.format) ?? guides[0];
    if (guide) return { activityId: guide.activityId, contentVersion: guide.contentVersion, selection: "guided" as const };
  }
  const selectionFor = (item: Exercise): typeof preference[number] => {
    const help = profile.pendingHelp[item.activityId];
    if (help && help !== "independent") return "pending-help";
    if (key(item) === key(previous)) return "repeat";
    if (seen.has(key(item)) || Object.hasOwn(profile.completed, item.activityId)) return "least-recent";
    return item.format === previous.format ? "unseen-equivalent" : "unseen-alternative";
  };
  const candidates = exercises
    .filter(item => item.variant.kind !== "guided" &&
      (hasTriedFluency || !item.format.startsWith("fluency-")) &&
      (item.mode === "world" || item.mode === "round" && item.activityId === nextVisionTarget(profile.vision) ||
        item.mode === "lab" && isLabRevisit(previous, item)) &&
      (last.outcome !== "practice" || familiarDefender(last.activityId, item.activityId, knownMovement)))
    .map(item => ({ ...item, selection: selectionFor(item), seenAt: seen.get(key(item)) ?? -1 }))
    .filter(item => canRecommendBoard(item, !item.selection.startsWith("unseen-"), independent))
    .sort((a, b) => preference.indexOf(a.selection) - preference.indexOf(b.selection) || a.seenAt - b.seenAt);
  const choice = candidates[0];
  if (!choice) throw new Error(`No recall exercise for ${conceptId}`);
  return { activityId: choice.activityId, contentVersion: choice.contentVersion, selection: choice.selection };
}

function explain(schedule: Schedule, { intervening, last }: Track, clock: Clock) {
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
  const { concepts, queue } = recallWithEvidence(profile, clock);
  return { concepts, queue };
}

export function recallWithEvidence(profile: Learner, clock: Clock) {
  const { concepts, queue, independentEvents, knownMovement } = projectRecall(profile, clock);
  return { concepts, queue, independentEvents, knownMovement };
}

export function advancedEvidence(profile: Learner, clock: Clock) {
  const { independentEvents, transfers } = projectRecall(profile, clock, clock.today);
  return { independentEvents, transfers };
}

export function visionLabRecommendation(profile: Learner, clock: Clock) {
  const { queue, seen, independent } = projectRecall(profile, clock);
  const revisit = queue.find(item => curriculum.lookup(item).mode === "lab");
  if (revisit) return { kind: "revisit", activityId: revisit.activityId } as const;
  const next = visionLab.find(({ id: activityId }) => {
    if (Object.hasOwn(profile.completed, activityId)) return false;
    const item = curriculum.lookup({ activityId, contentVersion: 1 });
    const exposed = seen.has(key(item)) || (profile.pendingHelp[activityId] ?? "independent") !== "independent";
    return canRecommendBoard(item, exposed, independent);
  });
  if (next) return { kind: "next", activityId: next.id } as const;
}

function projectRecall(profile: Learner, clock: Clock, evidenceThrough?: string) {
  clockSchema.parse(clock);
  const groups = dailyGroups(profile);
  const tracks = new Map<string, Track>();
  const seen = new Map<string, number>();
  const attempts: Attempts = {
    independent: new Map(), independentEvents: new Set(), transfers: new Map(), helped: new Map(), completedDays: new Set(),
  };
  const started = new Map<string, string>();
  for (const [position, event] of profile.history.entries()) {
    const exercise = curriculum.lookup(event);
    if (exercise.mode === "parent") continue;
    const board = key(event);
    const firstExposure = !seen.has(board);
    seen.set(board, position);
    // Two learner moves form one retrieval. Freeze the source before the first move, even across reloads.
    const startedWith = started.get(board);
    started.delete(board);
    if (firstExposure && exercise.format === "masters" && exercise.variant.kind === "transfer" &&
        event.diagnostic === "progress" && event.assistance === "independent") {
      const source = attempts.independent.get(key(exercise.variant.from));
      if (source) started.set(board, source);
    }
    // Clock corrections never undo exposure or reopen a line. Only advice has a date cutoff.
    if (evidenceThrough && event.localDate > evidenceThrough) continue;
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
    const schedule = nextSchedule(event, exercise, prior, evidence, attempts, groups, firstExposure, startedWith);
    const unspaced = prior && prior.intervening.size < 2 ? prior : undefined;
    const retryDays = unspaced?.retryDays ?? new Map<string, Set<string>>();
    if (schedule.kind === "retry") {
      const dates = retryDays.get(board) ?? new Set<string>();
      dates.add(event.localDate);
      retryDays.set(board, dates);
    }
    const retry = schedule.kind === "retry" ? schedule : schedule.kind === "assisted" ? unspaced?.retry : undefined;
    // A quick correction can reuse an earlier assisted schedule; only new support
    // on another board preserves the gap already earned since the miss.
    const supportedInterlude = unspaced?.retry &&
      schedule.kind === "assisted" && schedule.eventId === event.id &&
      event.diagnostic === "solved" && !retryDays.has(board);
    const intervening = supportedInterlude ? unspaced.intervening : new Set<string>();
    // A retry or independent solve in this visit cannot serve a next-visit review.
    const help = prior?.schedule.kind === "assisted"
      ? { schedule: prior.schedule, last: prior.last } : prior?.assistedReturn;
    const assistedReturn = (schedule.kind === "interval" || schedule.kind === "retry") &&
      help && !hasReturned(help.last, event, groups)
      ? help : undefined;
    tracks.set(conceptId, { last: event, position, schedule, evidence, retry, retryDays, intervening, assistedReturn });
  }

  // Oldest last turn first, even when a more recently practised concept keeps missing.
  const ordered = [...tracks].sort(([, a], [, b]) => a.position - b.position);
  const concepts = ordered.map(([conceptId, { evidence, schedule, retry }]) => ({
    conceptId, level: level(evidence), evidence, schedule,
    ...(retry && { retryEventId: retry.eventId }),
  }));
  const historyById = new Map(profile.history.map(event => [event.id, event]));
  const knownMovement = new Set(profile.history.flatMap(event => {
    if (!attempts.independentEvents.has(event.id) || event.localDate > clock.today) return [];
    const piece = movementPiece(event.activityId);
    return piece ? [piece] : [];
  }));
  const queue = ordered.flatMap(([conceptId, track]) => {
    const reason = dueReason(track, clock, groups);
    if (!reason) return [];
    const trigger = historyById.get(reason.eventId);
    const demonstratedKind = trigger?.assistance === "demonstrated" ? missionById(trigger.activityId).kind : undefined;
    const guidedReturn = reason.kind === "assisted" && trigger?.assistance === "demonstrated" &&
      (demonstratedKind === "coordinate" || demonstratedKind === "movement") &&
      curriculum.lookup(trigger).variant.kind !== "guided";
    let source = track.last;
    if (guidedReturn || curriculum.lookup(source).mode === "lab" ||
        (trigger?.outcome === "practice" && defender(trigger.activityId))) {
      if (!trigger) throw new Error(`Missing recall event: ${reason.eventId}`);
      source = trigger;
    }
    const choice = nextExercise(conceptId, source, seen, attempts.independent, profile, guidedReturn, knownMovement);
    return [{
      conceptId, reason, explanation: choice.selection === "guided"
        ? "Follow the example again. Try a different board on a later visit." : explain(reason, track, clock),
      ...choice,
    }];
  });
  return { concepts, queue, seen, knownMovement, independent: attempts.independent, independentEvents: attempts.independentEvents, transfers: attempts.transfers };
}
