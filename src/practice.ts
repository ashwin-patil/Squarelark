import { curriculum, curriculumPlan } from "./curriculumMap";
import { missionById, worldDefinitions, type Piece } from "./engine";
import type { Learner } from "./learning";
import { recallFor } from "./recall";

type Size = "quick" | "big";
type World = (typeof worldDefinitions)[number]["id"];
export type PracticeScope =
  | { kind: "world"; id: World }
  | { kind: "piece"; id: Piece["type"] }
  | { kind: "skill"; id: string };
type Suggestion =
  | { kind: "difficulty" | "recall"; conceptId: string; label: string }
  | { kind: "starter" | "manual"; label: string };
export type PracticeSet = { activityIds: string[]; suggestion: Suggestion };
type Exercise = ReturnType<typeof curriculum.lookup>;
const exercises = curriculum.recommendedOrder.flatMap(curriculum.forConcept).filter(item => item.mode === "world");
const byId = new Map(exercises.map(item => [item.activityId, item]));
const sizes = { quick: 5, big: 9 };
const difficulty = { introductory: 0, standard: 1, challenge: 2 };
const easier = (a: Exercise, b: Exercise) => difficulty[a.difficulty] - difficulty[b.difficulty];

function inScope(item: Exercise, scope: PracticeScope) {
  switch (scope.kind) {
    case "world": return item.worldId === scope.id;
    case "skill": return item.conceptId === scope.id;
    case "piece": return item.conceptId === `recognition.${scope.id}` ||
      item.conceptId === `movement.${scope.id}` || item.conceptId === `movement.${scope.id}-route` ||
      scope.id === "pawn" && item.conceptId === "movement.pawn-race";
  }
}

export function planPractice(
  profile: Learner, clock: Parameters<typeof recallFor>[1], size: Size, scope?: PracticeScope,
): PracticeSet {
  const { concepts, queue } = recallFor(profile, clock);
  const due = queue.flatMap(offer => {
    const item = byId.get(offer.activityId);
    return item && (!scope || inScope(item, scope)) ? [item] : [];
  });
  const recent = profile.history.flatMap(event => {
    const item = byId.get(event.activityId);
    return item && event.diagnostic && event.diagnostic !== "progress" ? [{ event, item }] : [];
  }).slice(-8);
  const retryIds = new Set(concepts.filter(concept => concept.schedule.kind === "retry").map(concept => concept.schedule.eventId));
  const missed = recent.findLast(({ event, item }) => retryIds.has(event.id) && (!scope || inScope(item, scope)))?.item;
  const focus = missed ?? due[0];
  const suggestion: Suggestion = scope ? { kind: "manual", label: "Practise your pick." } :
    focus ? {
      kind: missed ? "difficulty" : "recall", conceptId: focus.conceptId,
      label: focus.conceptId === "movement.bishop-route" ? "Help Benny find a diagonal." : `Try ${missionById(focus.activityId).title}.`,
    } : { kind: "starter", label: "Start with a playful board or piece activity." };

  const pool = scope ? exercises.filter(item => inScope(item, scope)) :
    exercises.filter(item => focus
      ? item.worldId === focus.worldId || due.includes(item)
      : item.worldId === "playground" && item.difficulty !== "challenge");
  if (!pool.length) throw new Error("No activities are available for this Practice pick.");

  const seen = new Map(profile.history.map((event, index) => [event.activityId, index]));
  const lastSeen = (item: Exercise) => seen.get(item.activityId) ?? -1;
  const hasHelp = (item: Exercise) => Number((profile.pendingHelp[item.activityId] ?? "independent") !== "independent");
  const focusDue = due.find(item => item.conceptId === focus?.conceptId);
  // Only the scheduler's offer is due; other boards here are for voluntary practice.
  const targets = pool.filter(item => item.conceptId === focus?.conceptId && item.variant.kind !== "guided")
    .sort((a, b) => Number(b === focusDue) - Number(a === focusDue) || hasHelp(a) - hasHelp(b) ||
      Number(a === missed) - Number(b === missed) || lastSeen(a) - lastSeen(b) || easier(a, b))
    .slice(0, 3);
  const prerequisites = curriculumPlan.find(concept => concept.id === focus?.conceptId)?.prerequisites ?? [];
  const completed = (item: Exercise) => Number(Object.hasOwn(profile.completed, item.activityId));
  const support = pool.filter(item => !targets.includes(item) && !due.includes(item));
  const finish = support.toSorted((a, b) => easier(a, b) ||
    Number(prerequisites.includes(b.conceptId)) - Number(prerequisites.includes(a.conceptId)) ||
    completed(b) - completed(a) || Number(b.variant.kind === "guided") - Number(a.variant.kind === "guided"))[0];
  const remaining = support.filter(item => item !== finish)
    .sort((a, b) => easier(a, b) || hasHelp(a) - hasHelp(b) || lastSeen(a) - lastSeen(b));
  const limit = sizes[size];
  const body = [...new Set([...targets, ...due, ...remaining])].slice(0, finish ? limit - 1 : limit);
  return { suggestion, activityIds: [...body, ...(finish ? [finish] : [])].map(item => item.activityId) };
}

export function currentPracticeActivity(set: PracticeSet, cursor: number): string | undefined {
  return set.activityIds[cursor];
}

export function advancePractice(set: PracticeSet, cursor: number, expectedCursor: number, activityId: string): number {
  return cursor === expectedCursor && currentPracticeActivity(set, cursor) === activityId ? cursor + 1 : cursor;
}
