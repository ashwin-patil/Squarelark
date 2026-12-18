import { z } from "zod";
import { curriculum, isLabRevisit } from "./curriculumMap";
import { missionById } from "./engine";
import type { Assistance, Learner } from "./learning";
import { recallWithEvidence } from "./recall";

type Exercise = ReturnType<typeof curriculum.lookup>;
const daySchema = z.iso.date();
const puzzleStepSchema = z.strictObject({
  activityId: z.string().min(1), contentVersion: z.literal(1),
  purpose: z.enum(["starter", "warm-up", "detective", "transfer"]),
});
type Step = z.infer<typeof puzzleStepSchema>;
type Purpose = Step["purpose"];
const puzzlePosition = z.union([z.literal(0), z.literal(1), z.literal(2)]);
export const puzzleProvenanceSchema = z.strictObject({ day: daySchema, position: puzzlePosition });
export type PuzzleProvenance = z.infer<typeof puzzleProvenanceSchema>;
const dailyPuzzleSetSchema = z.strictObject({
  id: z.string().min(1), localDate: daySchema, steps: z.tuple([puzzleStepSchema, puzzleStepSchema, puzzleStepSchema]),
  cursor: z.union([puzzlePosition, z.literal(3)]), solvedEventIds: z.array(z.string().min(1)).max(3),
  pendingHelp: z.enum(["hinted", "demonstrated"]).optional(),
  openedAfter: z.number().int().nonnegative().optional(),
});
export const dailyPuzzlesSchema = z.record(daySchema, dailyPuzzleSetSchema);
export type DailyPuzzleSet = z.infer<typeof dailyPuzzleSetSchema>;

const starterIds = ["square-01", "place-01", "place-02"] as const;
const difficulty = { introductory: 0, standard: 1, challenge: 2 };
const puzzleId = (profileId: string, day: string) => `puzzles:${day}:${profileId}`;

function dangerAttackers(mission: ReturnType<typeof missionById>) {
  return mission.kind === "danger" ? mission.pieces.filter(piece => piece.color === "black").map(piece => piece.type) : [];
}

function eligible(exercise: Exercise, includeSavedPieceChoices = false) {
  if ((exercise.mode !== "world" && exercise.mode !== "lab") || exercise.variant.kind === "guided") return false;
  const mission = missionById(exercise.activityId);
  switch (mission.kind) {
    case "mixed": return mission.stage === "move";
    case "piece": return includeSavedPieceChoices;
    case "movement": case "danger": case "fork": case "interaction": case "tactic": case "vision-lab": return true;
    case "coordinate": return mission.objective === "square";
    case "knight": case "rook": case "bishop": return mission.maxMoves === 1;
    default: return false;
  }
}

export const dailyPuzzleCatalog = curriculum.recommendedOrder.flatMap(conceptId =>
  curriculum.forConcept(conceptId)
    .filter(exercise => eligible(exercise) || starterIds.some(id => id === exercise.activityId))
    .map(exercise => missionById(exercise.activityId)),
);

function select(profile: Learner, today: string, id: string): DailyPuzzleSet["steps"] {
  // A timezone change can make a correctly recorded prior visit look future-dated.
  const history = profile.history.filter(event => event.localDate <= today);
  const { independentEvents, queue } = recallWithEvidence({ ...profile, history }, { today, sessionId: id });
  const seen = new Set([...Object.keys(profile.completed), ...profile.history.map(event => event.activityId)]);
  const recent = [...history].reverse();
  const completed = recent.filter(event => event.outcome === "completed").map(curriculum.lookup).filter(exercise => eligible(exercise));
  const transfer = recent.flatMap(event => {
    if (!independentEvents.has(event.id)) return [];
    const source = curriculum.lookup(event);
    return curriculum.forConcept(source.conceptId).filter(exercise => eligible(exercise) &&
      exercise.variant.kind === "transfer" && exercise.variant.from.activityId === source.activityId &&
      exercise.variant.from.contentVersion === source.contentVersion && !seen.has(exercise.activityId) &&
      (profile.pendingHelp[exercise.activityId] ?? "independent") === "independent");
  })[0];
  const used = new Set(transfer ? [transfer.activityId] : []);
  function choose(candidate: Exercise | undefined, purpose: Purpose): Step {
    const activityId = candidate?.activityId ?? starterIds.find(starter => !used.has(starter));
    if (!activityId) throw new Error("Missing Daily Puzzles starter activity.");
    used.add(activityId);
    return { activityId, contentVersion: 1, purpose: candidate ? purpose : "starter" };
  }
  const familiar = completed.toSorted((a, b) => difficulty[a.difficulty] - difficulty[b.difficulty])
    .filter(exercise => !used.has(exercise.activityId));
  const preferred = familiar[0];
  const warmUpId = preferred?.activityId ?? starterIds.find(starter => !used.has(starter));

  const cutoff = new Date(`${today}T00:00:00Z`);
  cutoff.setUTCDate(cutoff.getUTCDate() - 7);
  const earliest = cutoff.toISOString().slice(0, 10);
  const dueByEvent = new Map(queue.map(item => [item.reason.eventId, item]));
  const knownAttackers = new Set(recent.filter(event => independentEvents.has(event.id)).flatMap(event => {
    const mission = missionById(event.activityId);
    // White pawn movement does not teach a black pawn's diagonal attacks.
    if (mission.kind === "movement" && mission.piece !== "pawn") return [mission.piece];
    if (mission.kind === "rook" || mission.kind === "bishop" || mission.kind === "knight") return [mission.kind];
    return dangerAttackers(mission);
  }));
  const available = (exercise: Exercise) => eligible(exercise) && !used.has(exercise.activityId) &&
    (exercise.variant.kind !== "transfer" || seen.has(exercise.activityId)) &&
    (exercise.difficulty !== "challenge" || seen.has(exercise.activityId));
  function findRevisit(excludedId: string | undefined) {
    for (const event of recent) {
      const source = curriculum.lookup(event);
      if (event.localDate < earliest) continue;
      if (!eligible(source) || (event.outcome === "completed" && event.assistance !== "hinted")) continue;
      const due = dueByEvent.get(event.id);
      if (due?.reason.kind !== "retry" && due?.reason.kind !== "assisted") continue;
      const equivalents = curriculum.forConcept(source.conceptId)
        .filter(exercise => exercise.format === source.format && exercise.variant.kind !== "transfer");
      const familiarAttackers = dangerAttackers(missionById(source.activityId));
      const familiarRepeats = familiarAttackers.length ? equivalents.filter(exercise => seen.has(exercise.activityId)) : [];
      const revisit = [curriculum.lookup(due), ...equivalents.filter(exercise => !seen.has(exercise.activityId)), source, ...familiarRepeats]
        .find(exercise => exercise.activityId !== excludedId && available(exercise) &&
          (source.mode !== "lab" || isLabRevisit(source, exercise)) &&
          dangerAttackers(missionById(exercise.activityId)).every(piece => familiarAttackers.includes(piece) || knownAttackers.has(piece)));
      if (revisit) return revisit;
    }
  }
  const revisit = findRevisit(warmUpId);
  const alternate = !revisit ? familiar.find(exercise => exercise.activityId !== warmUpId) : undefined;
  const alternateRevisit = alternate ? findRevisit(alternate.activityId) : undefined;
  return [choose(alternateRevisit ? alternate : preferred, "warm-up"),
    choose(revisit ?? alternateRevisit, "detective"), choose(transfer, "transfer")];
}

/** Project a set; the caller must persist a newly selected set before play. */
export function dailyPuzzleSetFor(
  profile: Learner, saved: Readonly<Record<string, DailyPuzzleSet>>, today: string, sessionId = puzzleId(profile.id, today),
): DailyPuzzleSet {
  daySchema.parse(today);
  const existing = savedPuzzleSetFor(saved, today);
  if (existing) return existing;
  const id = puzzleId(profile.id, today);
  return { id, localDate: today, cursor: 0, steps: select(profile, today, sessionId), solvedEventIds: [] };
}

export function savedPuzzleSetFor(saved: Learner["puzzles"], today: string) {
  return Object.values(saved ?? {}).find(set => set.cursor < 3) ?? saved?.[today];
}

const helpRank: Assistance[] = ["independent", "hinted", "demonstrated"];
export const strongestHelp = (...modes: (Assistance | undefined)[]) =>
  helpRank[Math.max(0, ...modes.map(mode => helpRank.indexOf(mode ?? "independent")))];

export function validateDailyPuzzles(profile: Learner, clearedBySolve: ReadonlyMap<string, Assistance>) {
  const sets = profile.puzzles ?? {};
  const cursors = new Map<string, number>();
  const closed = new Set<string>();
  const openings = new Map<number, string>();
  let activeDay: string | undefined;
  for (const [day, set] of Object.entries(sets)) {
    if (set.id !== puzzleId(profile.id, day) || set.localDate !== day || set.cursor !== set.solvedEventIds.length ||
      (set.cursor === 3 && set.pendingHelp !== undefined) ||
      new Set(set.steps.map(step => step.activityId)).size !== 3 ||
      set.steps.some((step, i) => {
        const exercise = curriculum.lookup(step);
        return step.purpose === "starter" ? !starterIds.some(id => id === step.activityId) :
          !eligible(exercise, true) || (step.purpose === "warm-up" ? i !== 0 :
            step.purpose === "detective" ? i !== 1 : i !== 2 || exercise.variant.kind !== "transfer");
      })) throw new Error("Invalid Daily Puzzles set.");
    if (set.openedAfter !== undefined) {
      if (set.openedAfter > profile.history.length || openings.has(set.openedAfter)) {
        throw new Error("Invalid Daily Puzzles opening.");
      }
      openings.set(set.openedAfter, day);
    }
  }
  if (Object.values(sets).filter(set => set.cursor < 3).length > 1) throw new Error("Multiple unfinished Daily Puzzles sets.");
  // Only a solve of the pinned step clears its help, not a solve of that board elsewhere.
  const { helpRequests = [] } = profile.stars;
  let request = 0;
  let pinned: Assistance = "independent";
  let requiresPinnedHelp = false;
  for (let index = 0; index <= profile.history.length; index++) {
    const opened = openings.get(index);
    if (opened !== undefined) {
      if (activeDay !== undefined || closed.has(opened) || cursors.has(opened)) throw new Error("Invalid Daily Puzzles opening.");
      activeDay = opened;
    }
    while (helpRequests[request]?.after === index) {
      const help = helpRequests[request++];
      if (!help.puzzle) continue;
      const { day, position } = help.puzzle;
      if (sets[day]?.steps[position].activityId !== help.activityId || (cursors.get(day) ?? 0) !== position ||
          (sets[day].openedAfter !== undefined && sets[day].openedAfter > index) ||
          (activeDay !== undefined && activeDay !== day)) throw new Error("Invalid Daily Puzzles help request.");
      activeDay = day;
      requiresPinnedHelp = true;
      pinned = strongestHelp(pinned, help.assistance);
    }
    if (index === profile.history.length) break;
    const event = profile.history[index];
    if (!event.puzzle) {
      // Mirror applyEvent: transfer only outstanding help cleared by this solve, not its own assistance.
      const cleared = clearedBySolve.get(event.id);
      if (cleared && activeDay !== undefined &&
          sets[activeDay].steps[cursors.get(activeDay) ?? 0].activityId === event.activityId) {
        pinned = strongestHelp(pinned, cleared);
        requiresPinnedHelp = true;
      }
      continue;
    }
    const { day, position } = event.puzzle;
    const set = sets[day], cursor = cursors.get(day) ?? 0;
    const step = set?.steps[position];
    if (!step || closed.has(day) || (activeDay !== undefined && activeDay !== day) || position !== cursor ||
      (set.openedAfter !== undefined && set.openedAfter > index) ||
      step.activityId !== event.activityId || step.contentVersion !== event.contentVersion ||
      event.vision || event.journeyPosition !== undefined || event.journeyRun !== undefined ||
      !event.diagnostic) throw new Error("Invalid Daily Puzzles attempt.");
    activeDay = day;
    if (strongestHelp(pinned, event.assistance) !== event.assistance) throw new Error("Daily Puzzles attempt lost recorded help.");
    pinned = event.assistance;
    if (event.outcome === "completed") {
      if (set.solvedEventIds[position] !== event.id || event.diagnostic !== "solved") throw new Error("Invalid Daily Puzzles solve.");
      pinned = "independent";
      requiresPinnedHelp = false;
      cursors.set(day, cursor + 1);
      if (cursor === 2) { closed.add(day); activeDay = undefined; }
    }
  }
  for (const [day, set] of Object.entries(sets)) {
    if (set.cursor !== (cursors.get(day) ?? 0)) throw new Error("Daily Puzzles cursor has no completion evidence.");
    if (day === activeDay && set.cursor !== 3) {
      // Older saves can rely on activity-wide help only until another solve clears it.
      const legacy = requiresPinnedHelp ? undefined : profile.pendingHelp[set.steps[set.cursor].activityId];
      const saved = set.pendingHelp ?? legacy ?? "independent";
      if (strongestHelp(pinned, saved) !== saved) throw new Error("Missing Daily Puzzles pending help.");
    }
  }
}
