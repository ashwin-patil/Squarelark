import {
  catalog, challengeTopics, missionById, notationCatalog, pieceTeachingOrder, visionRoundIds, worldFor, type Kind, type Mission,
} from "./engine";
import { foundationTopics, pieceTopics } from "./curriculum";
import type { Learner } from "./learning";
import { notationStages, notationTopic } from "./notation";

export type VisionJourneyStop = { id: "vision-round"; kind: "vision-round"; title: "Vision practice" };
export type JourneyStop = Mission | VisionJourneyStop;
export const isVisionJourneyStop = (stop: JourneyStop): stop is VisionJourneyStop => stop.kind === "vision-round";

const activity = (kind: Kind, topic?: string) => {
  const found = catalog.find(mission => mission.kind === kind && (!topic || "topic" in mission && mission.topic === topic));
  if (!found) throw new Error(`Missing recommended journey activity: ${kind}${topic ? `/${topic}` : ""}`);
  return found;
};
export const journeyStops: JourneyStop[] = [
  ...foundationTopics.map(topic => missionById(topic.activities[0])),
  { id: "vision-round", kind: "vision-round", title: "Vision practice" },
  ...notationStages.map(stage => notationCatalog.find(mission => notationTopic(mission).stage === stage)!),
  ...pieceTeachingOrder.flatMap(piece => {
    const topic = pieceTopics.find(entry => entry.piece === piece)!;
    return [topic.activities.find(mission => mission.kind === "piece")!, topic.activities.find(mission => mission.kind === "movement")!];
  }),
  ...(["knight", "rook", "bishop"] as const).map(kind => activity(kind)),
  activity("pawn"),
  activity("danger"),
  ...challengeTopics.interaction.map(topic => activity("interaction", topic.id)),
  activity("fork"),
  ...challengeTopics.tactic.map(topic => activity("tactic", topic.id)),
];

function completed(profile: Pick<Learner, "completed"> & Partial<Pick<Learner, "history">>, stop: JourneyStop) {
  if (!isVisionJourneyStop(stop)) return Object.hasOwn(profile.completed, stop.id);
  const history = profile.history ?? [];
  return history.some(event => {
    const roundId = event.vision?.roundId;
    if (!roundId || event.outcome !== "completed" || event.vision?.mode !== "round") return false;
    return [0, 1, 2].some(index => {
      const ids = visionRoundIds(index);
      const round = history.filter(e => e.outcome === "completed" && e.vision?.roundId === roundId);
      return event.activityId === ids.at(-1) && ids.every(id => round.some(e => e.activityId === id));
    });
  });
}

export function journeyPositionFor(profile: Pick<Learner, "completed"> & Partial<Pick<Learner, "history">>) {
  const next = journeyStops.findIndex(stop => !completed(profile, stop));
  return next < 0 ? journeyStops.length : next;
}

export function journeyWorld(stop: JourneyStop) {
  return isVisionJourneyStop(stop) ? "Foundation garden" : worldFor(stop.kind);
}
