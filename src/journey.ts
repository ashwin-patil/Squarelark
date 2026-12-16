import { missionById, playableWorld, towerFor, visionRoundIds, worldDefinitionFor, type Mission, type Piece } from "./engine";
import type { Learner } from "./learning";

export type VisionJourneyStop = { id: "vision-round"; kind: "vision-round"; title: "Vision practice" };
export type JourneyStop = Mission | VisionJourneyStop;
export const isVisionJourneyStop = (stop: JourneyStop): stop is VisionJourneyStop => stop.kind === "vision-round";

function route(ids: string[]): readonly JourneyStop[] {
  return ids.map(id => id === "vision-round" ? { id, kind: "vision-round", title: "Vision practice" } : missionById(id));
}

// Published numeric positions must not depend on catalog order or future content packs.
export const classicStops = route([
  "file-01", "rank-01", "shade-01", "square-01", "vision-round",
  "notation-pawns-01", "notation-captures-01", "notation-disambiguation-01", "notation-numbers-01",
  "piece-04", "move-pawn-01", "piece-02", "move-rook-01", "piece-01", "move-knight-01",
  "piece-03", "move-bishop-01", "piece-05", "move-queen-01", "piece-06", "move-king-01",
  "knight-01", "rook-01", "bishop-01", "pawn-01", "danger-01",
  "interaction-attack-01", "interaction-defend-01", "interaction-trade-01", "interaction-gambit-01", "fork-01",
  "tactic-pin-01", "tactic-skewer-01", "tactic-battery-01", "tactic-discovered-01",
  "tactic-check-01", "tactic-checkmate-01", "tactic-stalemate-01", "tactic-king-safety-01",
]);

function moves(piece: Piece["type"]) {
  return ["01", "02", "04"].map(number => `move-${piece}-${number}`);
}
export const journeyStops = route([
  "piece-04", ...moves("pawn"), "file-01", "pawn-01", "rank-01", "shade-01", "square-01", "place-01",
  "piece-02", ...moves("rook"), "rook-01", "piece-03", ...moves("bishop"), "bishop-01",
  "piece-01", ...moves("knight"), "knight-01",
  "piece-05", ...moves("queen"), "piece-06", ...moves("king"),
  "vision-round",
  "danger-01", "interaction-attack-01", "interaction-defend-01", "interaction-trade-01",
  "tactic-king-safety-01", "tactic-check-01",
]);

type Journey = Learner["journey"];
export function stopsFor(journey: Journey, run = journey.run) {
  return journey.classicThroughRun !== undefined && run <= journey.classicThroughRun ? classicStops : journeyStops;
}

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

export function classicPositionFor(profile: Pick<Learner, "completed"> & Partial<Pick<Learner, "history">>) {
  const next = classicStops.findIndex(stop => !completed(profile, stop));
  return next < 0 ? classicStops.length : next;
}

export function destinationFor(stop: JourneyStop) {
  return isVisionJourneyStop(stop) ? playableWorld("vision") : worldDefinitionFor(stop);
}

export function journeyWorld(stop: JourneyStop, journey: Journey) {
  if (stopsFor(journey) === classicStops) return towerFor(isVisionJourneyStop(stop) ? "coordinate" : stop.kind);
  return destinationFor(stop).name;
}
