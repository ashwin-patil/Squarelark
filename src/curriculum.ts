import { catalog, isVision, missionById, movementActivities, pieceTeachingOrder, visionRoundSize, type Mission } from "./engine";
import type { Learner } from "./learning";
import { isVisionJourneyStop, journeyStops, stopsFor } from "./journey";

export const foundationTopics = [
  { conceptId: "board.files", title: "Files", activities: ["file-01", "file-02", "square-03", "file-03"] },
  { conceptId: "board.ranks", title: "Ranks", activities: ["rank-01", "rank-02", "square-04", "rank-03"] },
  { conceptId: "board.shade", title: "Light and dark", activities: ["shade-01", "square-02", "square-06", "shade-02"] },
  { conceptId: "board.coordinates", title: "Coordinates", activities: ["square-01", "place-01", "square-05", "place-02"] },
];
const topicOf = (id: string) => isVision(id) ? foundationTopics[3] : foundationTopics.find(topic => topic.activities.includes(id));
const firstSteps = foundationTopics.flatMap(topic => topic.activities.slice(0, 2));
export const pieceTopics = pieceTeachingOrder.map(piece => ({
  piece, activities: [...catalog.filter(m => m.kind === "piece" && m.answer === piece), ...movementActivities(piece)],
}));
const laterSteps = [...pieceTopics.flatMap(topic => topic.activities), ...catalog.filter(m => m.kind === "knight")];
type Recommendation = { kind: "foundation" | "review" | "explore"; mission: Mission } | { kind: "vision" };

export function recommend(profile: Learner, sessionId?: string): Recommendation {
  const route = stopsFor(profile.journey);
  const current = route[profile.journey.cursor];
  if (route === journeyStops && current && !isVisionJourneyStop(current) && !profile.completed[current.id] &&
    (current.kind === "piece" || current.kind === "movement")) return { kind: "explore", mission: current };
  const first = firstSteps.find(id => !profile.completed[id]);
  if (first) return { kind: "foundation", mission: missionById(first) };
  const round = profile.vision.round;
  if (!round || round.index === 0 && round.cursor < visionRoundSize) return { kind: "vision" };

  const history = profile.history.filter(event => event.outcome === "completed");
  const latest = history.at(-1);
  const explore = laterSteps.find(m => !profile.completed[m.id]);
  // Alternate a board revisit with other learning when there is a new piece or jump to explore.
  if (!explore || !latest || latest.sessionId !== sessionId || !topicOf(latest.activityId)) {
    const due = foundationTopics.flatMap(topic => {
      const last = history.findLastIndex(event => topicOf(event.activityId) === topic);
      if (last < 0) return [];
      const intervening = new Set(history.slice(last + 1).filter(event => topicOf(event.activityId) !== topic).map(event => event.activityId));
      return history[last].sessionId !== sessionId || intervening.size >= 2 ? [{ topic, last }] : [];
    }).sort((a, b) => a.last - b.last)[0];
    if (due) {
      const candidates = due.topic.activities.slice(1).map(id => ({
        id, last: history.findLastIndex(event => event.activityId === id),
      })).sort((a, b) => {
        const priority = (index: number) => index < 0 ? 0 : history[index].assistance === "independent" ? 2 : 1;
        return priority(a.last) - priority(b.last) || a.last - b.last;
      });
      return { kind: "review", mission: missionById(candidates[0].id) };
    }
  }
  return explore ? { kind: "explore", mission: explore } : { kind: "vision" };
}
