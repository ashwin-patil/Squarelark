import { foundationTopics, pieceTopics } from "./curriculum";
import { challengeTopics, isFluency, isGuided, visionRoundIds, visionRoundSize, visionTargets, worldDefinitions, type Mission } from "./engine";
import { endgameConcept } from "./endgame";
import type { Learner } from "./learning";
import { mastersStart } from "./masters";
import { notationTopics } from "./notation";
import { openingCardFor, openingTopic, openingTopicNames } from "./openingAcademy";
import { strategyIdeas } from "./strategy";

type World = (typeof worldDefinitions)[number];
export type TrailWorldId = World["id"];
type ProfileEvidence = Pick<Learner, "completed" | "history" | "vision">;

export type WorldTrailActivity =
  | { kind: "mission"; id: string; title: string; mission: Mission; optional: boolean }
  | { kind: "vision-round"; id: "vision-round"; title: "Vision practice"; optional: false };

export type WorldTrailStop = WorldTrailActivity & {
  number: number;
  status: "completed" | "current" | "upcoming";
  resume: boolean;
};

function activitiesFor(world: World): WorldTrailActivity[] {
  const remaining = new Set(world.activities);
  const ordered: Mission[] = [];
  function add(missions: readonly Mission[]) {
    for (const mission of missions) if (remaining.delete(mission)) ordered.push(mission);
  }
  function addWhere(select: (mission: Mission) => boolean) {
    add(world.activities.filter(select));
  }

  for (const { piece, activities } of pieceTopics) {
    add(activities);
    addWhere(m => isFluency(m) && m.piece === piece && m.task.kind !== "identify");
  }
  for (const { activities } of foundationTopics) {
    for (const id of activities) addWhere(m => m.id === id);
  }
  addWhere(m => m.kind === "mixed" && m.stage !== "move");
  for (const { id } of challengeTopics.interaction) addWhere(m => m.kind === "interaction" && m.topic === id);
  for (const { id } of challengeTopics.tactic) addWhere(m => m.kind === "tactic" && m.topic === id);
  for (const idea of strategyIdeas) addWhere(m => m.kind === "strategy" && m.idea === idea);
  // Keep the authored guide/match and endgame-pair order; teach copied openings before independent plans.
  for (const topic of ["setup", "copy", ...Object.keys(openingTopicNames).filter(topic => topic !== "setup" && topic !== "copy")]) {
    addWhere(m => m.kind === "opening" && openingTopic(openingCardFor(m.id)) === topic);
  }
  for (const { id } of notationTopics) addWhere(m => m.kind === "notation" && m.topic === id);
  addWhere(m => m.kind === "treasure" && isGuided(m));
  addWhere(m => m.kind === "defense" && isGuided(m));
  add([...remaining]);

  const activities: WorldTrailActivity[] = ordered.map(mission => ({
    kind: "mission", id: mission.id, title: mission.title, mission,
    optional: mission.kind === "notation" || (mission.kind === "masters" && !!mission.stretch) ||
      (mission.kind === "endgame" && ["opposition", "rook-mate"].includes(endgameConcept(mission))),
  }));
  if (world.id === "vision") activities.unshift({ kind: "vision-round", id: "vision-round", title: "Vision practice", optional: false });
  return [...activities.filter(stop => !stop.optional), ...activities.filter(stop => stop.optional)];
}

const trails = worldDefinitions.map(world => ({ world, activities: activitiesFor(world) }));

function trailIndex(id: TrailWorldId) {
  const index = trails.findIndex(({ world }) => world.id === id);
  if (index === -1) throw new Error(`World has no published trail: ${id}`);
  return index;
}

function completedVisionRound(history: Learner["history"]) {
  const rounds = new Map<string, string[]>();
  for (const event of history) {
    const id = event.vision?.roundId;
    if (event.outcome !== "completed" || event.vision?.mode !== "round" || !id) continue;
    const round = rounds.get(id) ?? [];
    round.push(event.activityId);
    rounds.set(id, round);
  }
  return [...rounds.values()].some(round => round.length === visionRoundSize &&
    Array.from({ length: visionTargets.length / visionRoundSize }, (_, index) => index)
      .some(index => visionRoundIds(index).every((id, position) => id === round[position])));
}

export function worldTrailFor(id: TrailWorldId, profile: ProfileEvidence) {
  const index = trailIndex(id);
  const { world, activities } = trails[index];
  const round = profile.vision.round;
  const evidence = activities.map(activity => activity.kind === "vision-round" ? {
    earned: completedVisionRound(profile.history),
    resume: !!round && round.cursor < visionRoundSize,
  } : {
    earned: Object.hasOwn(profile.completed, activity.id),
    resume: activity.mission.kind === "masters" && !!activity.mission.replies &&
      !!mastersStart(profile.history, activity.id),
  });
  let nextIndex = evidence.findIndex(stop => stop.resume);
  if (nextIndex < 0) nextIndex = activities.findIndex((activity, i) => !activity.optional && !evidence[i].earned);

  const stops = activities.map((activity, i): WorldTrailStop => ({
    ...activity, number: i + 1, resume: evidence[i].resume,
    status: i === nextIndex ? "current" : evidence[i].earned ? "completed" : "upcoming",
  }));
  const count = 5;
  const center = nextIndex < 0 ? activities.findLastIndex(activity => !activity.optional) : nextIndex;
  const start = Math.max(0, Math.min(center - 2, stops.length - count));
  return {
    world, stops, next: nextIndex < 0 ? undefined : stops[nextIndex], nearby: stops.slice(start, start + count),
    completed: activities.filter((activity, i) => !activity.optional && evidence[i].earned).length,
    total: activities.filter(activity => !activity.optional).length,
    nextWorld: trails[index + 1]?.world,
  };
}

// Called only after the player finishes the board, not while a required prompt is still in progress.
export function worldTrailFollowUp(id: TrailWorldId, finishedId: string): WorldTrailActivity | undefined {
  const activities = trails[trailIndex(id)].activities;
  const finished = activities.find(activity => activity.id === finishedId);
  if (finished?.kind !== "mission") return;
  const mission = finished.mission;
  return activities.find(activity => {
    if (activity.kind !== "mission") return false;
    const next = activity.mission;
    if (mission.kind === "mixed" && next.kind === "mixed") {
      return mission.stage === "guide" && next.stage === "match" && next.topic === mission.topic;
    }
    if (mission.kind === "strategy" && next.kind === "strategy") {
      return mission.role === "compare" && next.role === "apply" && next.idea === mission.idea;
    }
    return mission.kind === "endgame" && next.kind === "endgame" &&
      mission.guided && !next.guided && next.goal === mission.goal;
  });
}
