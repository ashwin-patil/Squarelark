import { curriculum } from "./curriculumMap";
import { missionById } from "./engine";
import type { Learner, LearningEvent } from "./learning";
import { mastersTopic, mastersTopics } from "./masters";
import { recallWithEvidence } from "./recall";

type Topic = keyof typeof mastersTopics;
const related = new Map<string, Topic>([
  ["defense-leaves", "rescue"], ["strategy-protect-a-friend-apply", "rescue"],
  ["strategy-knight-room-apply", "activity"], ["strategy-open-file-apply", "activity"],
  ["climb-rain", "mate"], ["climb-dawn", "mate"], ["climb-acorn", "material"],
]);

export function advancedAdvice(profile: Learner, clock: Parameters<typeof recallWithEvidence>[1]) {
  // Keep older exposures, but a clock change must not let future attempts replace today's sources.
  const history = profile.history.filter(event => event.localDate <= clock.today);
  const { independentEvents, transfers } = recallWithEvidence({ ...profile, history }, clock);
  const start = new Date(`${clock.today}T00:00:00Z`);
  start.setUTCDate(start.getUTCDate() - 29);
  const since = start.toISOString().slice(0, 10);
  const recent = (event: LearningEvent) => event.localDate >= since;
  const byId = new Map(history.map(e => [e.id, e]));
  type Example = { event: LearningEvent; independent: boolean; source?: LearningEvent };
  const examples = new Map<string, Example[]>();
  const layouts = new Set<string>();
  for (const event of history.reverse()) {
    if (!event.diagnostic || event.diagnostic === "progress" || !recent(event)) continue;
    const board = missionById(event.activityId);
    const topic = board.kind === "masters" ? mastersTopic(board) : related.get(board.id);
    if (!topic || !("fen" in board) || !board.fen || curriculum.lookup(event).variant.kind === "guided") continue;
    const layout = board.fen.split(" ")[0];
    const rows = examples.get(topic) ?? [];
    if (layouts.has(layout) || rows.length === 5) continue;
    layouts.add(layout);
    const independent = independentEvents.has(event.id);
    const sourceId = transfers.get(event.id);
    const source = sourceId ? byId.get(sourceId) : undefined;
    rows.push({ event, independent, source: source && recent(source) && source.localDate <= event.localDate ? source : undefined });
    examples.set(topic, rows);
  }
  return Object.entries(mastersTopics).map(([topic, name]) => {
    const rows = examples.get(topic) ?? [];
    const wins = rows.filter(row => row.independent);
    const days = new Set(wins.map(row => row.event.localDate)).size;
    const transfer = wins.some(row => row.source);
    const ready = rows.length === 5 && wins.length >= 4 && days >= 2 && transfer;
    return { topic, name, ready, days, successes: wins.length, transfer, rows };
  });
}
