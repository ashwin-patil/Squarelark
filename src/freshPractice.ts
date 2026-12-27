import { curriculum } from "./curriculumMap";
import { isGuided, isParentVision, missionById, type Mission } from "./engine";
import type { Learner } from "./learning";
import { eventMission, questionFor, recentQuestionKeys, type SupplyQuestion } from "./practiceInstances";
import { practiceQuestionKey } from "./practiceQuestionKey";
import { generatePracticeQuestion, resolvePracticeQuestion } from "./practiceVariants";
import { recallWithEvidence } from "./recall";

type Clock = Parameters<typeof recallWithEvidence>[1];

function sameStart(source: Mission, target: Mission) {
  if (source.kind === "movement" && target.kind === "movement") {
    return source.piece === target.piece && source.from === target.from;
  }
  if (source.kind === "vision-lab" && target.kind === "vision-lab") {
    const layout = (m: typeof source) => m.card.board.map(p => `${p.square}:${p.type}`).sort().join();
    return layout(source) === layout(target);
  }
  return "fen" in source && "fen" in target && source.fen.split(" ")[0] === target.fen.split(" ")[0];
}

// One supplier per new set. The scheduler has already chosen every activity and its role.
export function freshQuestions(profile: Learner, clock: Clock, mode: "set" | "standalone" | "replay" = "set"): SupplyQuestion {
  let recent: Set<string> | undefined;
  const used = new Set<string>();
  const { history } = profile;
  let independent: Set<string> | undefined;

  function choose(activityId: string, index: number, ids: readonly string[]) {
    const base = missionById(activityId);
    if (isGuided(base) || isParentVision(activityId)) return;
    const prior = history.filter(e => e.activityId === activityId);
    const pin = profile.standaloneQuestions?.find(ref => ref.activityId === activityId);
    // Puzzle Masters resumes a suspended line by activity, including across routes.
    if (base.kind === "masters" && base.replies) {
      const line = prior.findLast(e => e.diagnostic === "progress" || e.outcome === "completed");
      if (line?.diagnostic === "progress") return line.question && resolvePracticeQuestion(line.question);
      const set = profile.practice;
      if (mode !== "set" && set?.activityIds.slice(set.completedEventIds.length).includes(activityId)) {
        const ref = questionFor(set, activityId);
        return ref && resolvePracticeQuestion(ref);
      }
      if (pin) return resolvePracticeQuestion(pin);
    }
    if (mode !== "set" && (pin || prior.findLast(e => !e.practiceSetId && !e.puzzle && !e.dailyAdventure)?.outcome === "practice")) {
      return pin && resolvePracticeQuestion(pin);
    }
    if ((profile.pendingHelp[activityId] ?? "independent") !== "independent") {
      const help = profile.stars.helpRequests?.findLast(h => h.activityId === activityId);
      const ref = help?.question;
      return ref && resolvePracticeQuestion(ref);
    }
    if (mode === "replay") {
      const ref = prior.findLast(e => e.outcome === "completed")?.question;
      return ref && resolvePracticeQuestion(ref);
    }

    const request = { activityId, contentVersion: 1, generatorVersion: 1, seed: history.length + index } as const;
    const { variant } = curriculum.lookup(request);
    let source: Mission | undefined;
    if (variant.kind === "transfer") {
      independent ??= recallWithEvidence({ ...profile, history: history.filter(e => e.localDate <= clock.today) }, clock).independentEvents;
      const solved = history.findLast(e => e.activityId === variant.from.activityId &&
        e.contentVersion === variant.from.contentVersion && independent?.has(e.id));
      if (solved) source = eventMission(solved);
    }
    const reserved = new Set(used);
    for (const id of ids.slice(index + 1)) reserved.add(practiceQuestionKey(missionById(id)));
    if (source) reserved.add(practiceQuestionKey(source));
    // Keep infrequent activities fresh even when several long sets separate visits.
    recent ??= recentQuestionKeys(profile);
    const excluded = history.length > 32 ? recentQuestionKeys({ history: prior }) : new Set<string>();
    for (const key of recent) {
      excluded.delete(key);
      excluded.add(key);
    }
    const original = practiceQuestionKey(base);
    if (source && sameStart(source, base)) reserved.add(original);
    for (const key of reserved) excluded.add(key);
    if (!excluded.has(original)) return;
    // Relax only recency, oldest first. Never relax the set or source constraints.
    const oldest = [...excluded].filter(key => !reserved.has(key));
    // Each pass either rejects a distinct source layout or frees one older key.
    while (true) {
      const next = generatePracticeQuestion(request, excluded);
      if (next.kind === "generated") {
        if (!source || !sameStart(source, next.mission)) return next;
        excluded.add(next.key);
        continue;
      }
      if (next.reason !== "pool-exhausted" || !oldest.length) return next;
      const key = oldest.shift()!;
      if (key === original) return next;
      excluded.delete(key);
    }
  }

  return (id, index, ids) => {
    const result = choose(id, index, ids);
    used.add(result?.key ?? practiceQuestionKey(missionById(id)));
    return result;
  };
}
