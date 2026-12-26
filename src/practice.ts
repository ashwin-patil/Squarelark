import { z } from "zod";
import { curriculum, curriculumPlan } from "./curriculumMap";
import { isFluency, missionById, skillName, worldDefinitions, type Piece } from "./engine";
import type { Learner } from "./learning";
import { questionsSchema } from "./practiceInstances";
import { familiarDefender, movementPiece, recallWithEvidence } from "./recall";

export type PracticeSize = "quick" | "big";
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
export const practiceSkills = [...new Set(exercises.map(item => item.conceptId))].map(id => {
  const [group, skill] = id.split(".");
  if (group === "masters") return { id, name: skillName(`masters-${skill}`) };
  const name = group === "recognition" ? `Meet the ${skill}` : `${skill.replaceAll("-", " ")}${group === "notation" ? " notation" : ""}`;
  return { id, name: name[0].toUpperCase() + name.slice(1) };
});
const sizes = { quick: 5, big: 9 };
const difficulty = { introductory: 0, standard: 1, challenge: 2 };
const easier = (a: Exercise, b: Exercise) => difficulty[a.difficulty] - difficulty[b.difficulty];

export const practiceCheckpoint = z.strictObject({
  id: z.uuid(),
  activityIds: z.array(z.string().refine(id => byId.has(id), "Unavailable Practice activity.")).min(1).max(sizes.big),
  completedEventIds: z.array(z.string().min(1)).max(sizes.big),
  questions: questionsSchema.optional(),
  replayCursor: z.number().int().nonnegative().optional(),
}).refine(set => new Set(set.activityIds).size === set.activityIds.length &&
  new Set(set.completedEventIds).size === set.completedEventIds.length &&
  (set.replayCursor === undefined || !!set.questions && set.completedEventIds.length === set.activityIds.length &&
    set.replayCursor < set.activityIds.length) &&
  set.completedEventIds.length <= set.activityIds.length, "Invalid Practice checkpoint.");
export type PracticeCheckpoint = z.infer<typeof practiceCheckpoint>;
export type PracticeTurn = { id: string; cursor: number; replay?: boolean };

export function currentPracticeTurn(set: PracticeCheckpoint | undefined) {
  if (!set) return undefined;
  const cursor = set.replayCursor ?? set.completedEventIds.length, activityId = currentPracticeActivity(set, cursor);
  return activityId ? { id: set.id, cursor, activityId, ...(set.replayCursor !== undefined ? { replay: true } : {}) } : undefined;
}

export function isCurrentPracticeTurn(set: PracticeCheckpoint | undefined, turn: PracticeTurn, activityId: string) {
  const current = currentPracticeTurn(set);
  return !!current && current.id === turn.id && current.cursor === turn.cursor && current.activityId === activityId && current.replay === turn.replay;
}

function inScope(item: Exercise, scope: PracticeScope) {
  if (item.format === "fluency-identify" && scope.kind !== "world") return false;
  switch (scope.kind) {
    case "world": return item.worldId === scope.id;
    case "skill": return item.conceptId === scope.id;
    case "piece": return item.conceptId === `recognition.${scope.id}` ||
      item.conceptId === `movement.${scope.id}` || item.conceptId === `movement.${scope.id}-route` ||
      scope.id === "pawn" && item.conceptId === "movement.pawn-race";
  }
}

export function planPractice(
  profile: Learner, clock: Parameters<typeof recallWithEvidence>[1], size: PracticeSize, scope?: PracticeScope,
): PracticeSet {
  return planPracticeWithEvidence(profile, clock, size, scope).set;
}

export function planPracticeWithEvidence(
  profile: Learner, clock: Parameters<typeof recallWithEvidence>[1], size: PracticeSize, scope?: PracticeScope,
) {
  const { concepts, queue, independentEvents } = recallWithEvidence(profile, clock);
  const independent = new Set(profile.history.filter(e => independentEvents.has(e.id)).map(e => e.activityId));
  const seen = new Map(profile.history.map((event, index) => [event.activityId, index]));
  const optedIn = (item: Exercise) => item.format !== "masters" || scope?.kind === "world" && scope.id === "puzzles" ||
    scope?.kind === "skill" && scope.id === item.conceptId;
  const due = queue.flatMap(offer => {
    const item = byId.get(offer.activityId);
    return item && optedIn(item) && (!scope || inScope(item, scope)) ? [item] : [];
  });
  const recent = profile.history.flatMap(event => {
    const item = byId.get(event.activityId);
    return item && optedIn(item) && event.diagnostic && event.diagnostic !== "progress" ? [{ event, item }] : [];
  }).slice(-8);
  const retryIds = new Set(concepts.flatMap(({ retryEventId }) => retryEventId ? [retryEventId] : []));
  const latest = new Map(recent.map(row => [row.item.conceptId, row.event.id]));
  const missed = recent.findLast(({ event, item }) => {
    const assistedMiss = event.assistance !== "independent" && event.outcome === "practice" &&
      latest.get(item.conceptId) === event.id;
    return (retryIds.has(event.id) || assistedMiss) && (!scope || inScope(item, scope));
  });
  const guided = !scope && due.find(item => queue.some(offer => offer.activityId === item.activityId && offer.selection === "guided"));
  const focus = guided || missed?.item || due[0];
  // Fluency starts in the worlds; Puzzle Masters always needs an explicit pick.
  const triedFluency = profile.history.some(event => isFluency(missionById(event.activityId)));
  const available = exercises.filter(item => {
    if (!optedIn(item)) return false;
    if (guided && item.conceptId === guided.conceptId && item !== guided) return false;
    if ((item.format === "mixed-move" || item.format === "masters") && item.variant.kind === "transfer") {
      return seen.has(item.activityId) || independent.has(item.variant.from.activityId);
    }
    return triedFluency || !item.format.startsWith("fluency-");
  });
  const pool = scope ? available.filter(item => inScope(item, scope)) :
    available.filter(item => focus
      ? item.worldId === focus.worldId || due.includes(item)
      : item.worldId === "playground" && item.difficulty !== "challenge");
  if (!pool.length) throw new Error("No activities are available for this Practice pick.");

  const lastSeen = (item: Exercise) => seen.get(item.activityId) ?? -1;
  const hasHelp = (item: Exercise) => Number((profile.pendingHelp[item.activityId] ?? "independent") !== "independent");
  const focusDue = due.find(item => item.conceptId === focus?.conceptId);
  const knownMovement = new Set(profile.history.filter(event => independentEvents.has(event.id) && event.localDate <= clock.today)
    .map(event => movementPiece(event.activityId)).filter(piece => piece !== undefined));
  const fitsMiss = (item: Exercise) => scope || !missed || item.conceptId !== missed.item.conceptId ||
    familiarDefender(missed.event.activityId, item.activityId, knownMovement);
  // Only the scheduler's offer is due; other boards here are for voluntary practice.
  const targets = pool.filter(item => item.conceptId === focus?.conceptId &&
    (item.variant.kind !== "guided" || item === guided) && fitsMiss(item))
    .sort((a, b) => Number(b === focusDue) - Number(a === focusDue) || hasHelp(a) - hasHelp(b) ||
      Number(a === missed?.item) - Number(b === missed?.item) || lastSeen(a) - lastSeen(b) || easier(a, b))
    .slice(0, 3);
  const prerequisites = curriculumPlan.find(concept => concept.id === focus?.conceptId)?.prerequisites ?? [];
  const completed = (item: Exercise) => Number(Object.hasOwn(profile.completed, item.activityId));
  const support = pool.filter(item => !targets.includes(item) && !due.includes(item) && fitsMiss(item));
  const finish = support.toSorted((a, b) => easier(a, b) ||
    Number(prerequisites.includes(b.conceptId)) - Number(prerequisites.includes(a.conceptId)) ||
    completed(b) - completed(a) || Number(b.variant.kind === "guided") - Number(a.variant.kind === "guided"))[0];
  const remaining = support.filter(item => item !== finish)
    .sort((a, b) => easier(a, b) || hasHelp(a) - hasHelp(b) || lastSeen(a) - lastSeen(b));
  const limit = sizes[size];
  const body = [...new Set([...targets, ...due, ...remaining])].slice(0, finish ? limit - 1 : limit);
  const activityIds = [...body, ...(finish ? [finish] : [])].map(item => item.activityId);
  const suggestion: Suggestion = scope ? { kind: "manual", label: "Practise your pick." } :
    focus ? {
      kind: missed && !guided ? "difficulty" : "recall", conceptId: focus.conceptId,
      label: focus.conceptId === "movement.bishop-route" ? "Help Benny find a diagonal." : `Try ${missionById(activityIds[0]).title}.`,
    } : { kind: "starter", label: "Start with a playful board or piece activity." };
  const set: PracticeSet = { suggestion, activityIds };
  if (suggestion.kind === "difficulty" && missed) {
    const eventId = missed.event.id;
    const offer = queue.find(entry => entry.reason.eventId === eventId);
    return { set, evidence: { eventId, explanation: offer?.explanation ?? "Another board can help after a recent difficult attempt." } };
  }
  const offer = suggestion.kind === "recall" && queue.find(entry => entry.activityId === focusDue?.activityId);
  return { set, evidence: offer ? { eventId: offer.reason.eventId, explanation: offer.explanation } : null };
}

export function currentPracticeActivity(set: Pick<PracticeSet, "activityIds">, cursor: number): string | undefined {
  return set.activityIds[cursor];
}
