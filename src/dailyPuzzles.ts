import { z } from "zod";
import { curriculum } from "./curriculumMap";
import { missionById } from "./engine";
import { localDate, type Learner } from "./learning";
import { recallFor } from "./recall";

type Exercise = ReturnType<typeof curriculum.lookup>;
type Purpose = "starter" | "warm-up" | "detective" | "transfer";
type Step = { activityId: string; contentVersion: 1; purpose: Purpose };
export type DailyPuzzleSet = {
  id: string;
  localDate: string;
  steps: [Step, Step, Step];
  cursor: 0 | 1 | 2 | 3;
};

const starterIds = ["square-01", "place-01", "place-02"] as const;
const difficulty = { introductory: 0, standard: 1, challenge: 2 };
const daySchema = z.iso.date();
const puzzleId = (profileId: string, day: string) => `puzzles:${day}:${profileId}`;

function eligible(exercise: Exercise) {
  if (exercise.mode !== "world" || exercise.variant.kind === "guided") return false;
  const mission = missionById(exercise.activityId);
  switch (mission.kind) {
    case "piece": case "movement": case "danger": case "fork": case "interaction": case "tactic": return true;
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
  const { concepts, queue } = recallFor({ ...profile, history }, { today, sessionId: id });
  const seen = new Set([...Object.keys(profile.completed), ...profile.history.map(event => event.activityId)]);
  const recent = [...history].reverse();
  const completed = recent.filter(event => event.outcome === "completed").map(curriculum.lookup).filter(eligible);
  const independent = new Set(concepts.flatMap(({ evidence }) => evidence.independent ? [evidence.independent] : []));
  const transfer = recent.flatMap(event => {
    if (!independent.has(event.id)) return [];
    const source = curriculum.lookup(event);
    return curriculum.forConcept(source.conceptId).filter(exercise => eligible(exercise) &&
      exercise.variant.kind === "transfer" && exercise.variant.from.activityId === source.activityId &&
      exercise.variant.from.contentVersion === source.contentVersion && !seen.has(exercise.activityId));
  })[0];
  const used = new Set(transfer ? [transfer.activityId] : []);
  function choose(candidate: Exercise | undefined, purpose: Purpose): Step {
    const activityId = candidate?.activityId ?? starterIds.find(starter => !used.has(starter));
    if (!activityId) throw new Error("Missing Daily Puzzles starter activity.");
    used.add(activityId);
    return { activityId, contentVersion: 1, purpose: candidate ? purpose : "starter" };
  }
  const warmUp = choose(completed.toSorted((a, b) => difficulty[a.difficulty] - difficulty[b.difficulty])
    .find(exercise => !used.has(exercise.activityId)), "warm-up");

  const cutoff = new Date(`${today}T00:00:00Z`);
  cutoff.setUTCDate(cutoff.getUTCDate() - 7);
  const earliest = cutoff.toISOString().slice(0, 10);
  const dueByEvent = new Map(queue.map(item => [item.reason.eventId, item]));
  const available = (exercise: Exercise) => eligible(exercise) && !used.has(exercise.activityId) &&
    (exercise.difficulty !== "challenge" || seen.has(exercise.activityId));
  const checked = new Set<string>();
  let revisit: Exercise | undefined;
  for (const event of recent) {
    const source = curriculum.lookup(event);
    if (event.localDate < earliest || source.mode !== "world" || event.diagnostic === "progress" ||
      (event.outcome === "practice" && !event.diagnostic) || checked.has(source.conceptId)) continue;
    checked.add(source.conceptId);
    if (!eligible(source) || (event.outcome === "completed" && event.assistance !== "hinted")) continue;
    const due = dueByEvent.get(event.id);
    if (due?.reason.kind !== "retry" && due?.reason.kind !== "assisted") continue;
    const equivalents = curriculum.forConcept(source.conceptId)
      .filter(exercise => exercise.format === source.format && exercise.variant.kind !== "transfer" && !seen.has(exercise.activityId));
    revisit = [curriculum.lookup(due), ...equivalents, source].find(available);
    if (revisit) break;
  }
  return [warmUp, choose(revisit, "detective"), choose(transfer, "transfer")];
}

/** Project a set; the caller must persist a newly selected set before play. */
export function dailyPuzzleSetFor(
  profile: Learner, saved: Readonly<Record<string, DailyPuzzleSet>>, today = localDate(),
): DailyPuzzleSet {
  daySchema.parse(today);
  const unfinished = Object.values(saved).find(set => set.cursor < 3);
  if (unfinished) return unfinished;
  if (saved[today]) return saved[today];
  const id = puzzleId(profile.id, today);
  return { id, localDate: today, cursor: 0, steps: select(profile, today, id) };
}
