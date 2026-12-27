import { isGuided, isParentVision, notationCatalog, visionRoundIds, type Mission } from "../../src/engine";
import { freshQuestions } from "../../src/freshPractice";
import { beginPractice, beginStandalone, beginVision, ensureAdventure, ensureDailyPuzzles, turnQuestion, validateState, type RecordInput } from "../../src/learning";
import { notationTopic } from "../../src/notation";
import { openingCardFor } from "../../src/openingAcademy";
import { planPractice, type PracticeScope, type PracticeSize } from "../../src/practice";
import { eventMission, type SupplyQuestion } from "../../src/practiceInstances";
import { practiceQuestionKey } from "../../src/practiceQuestionKey";
import { visionLabRecommendation } from "../../src/recall";
import { worldTrailFor } from "../../src/worldTrails";
import { explorer, play, type visit } from "./recall";

export const cohorts = ["new", "progressing", "returning"] as const;
type Cohort = typeof cohorts[number];
const days = ["2028-02-28", "2028-02-29", "2028-03-01", "2028-03-02", "2028-03-03", "2028-03-04", "2028-03-05"];

function start(cohort: Cohort) {
  const state = explorer();
  // Adventure uses the profile ID (not just the local date) to break ties.
  state.activeId = state.profiles[0].id = "practice-baseline";
  if (cohort === "new") return state;
  const visit = { today: cohort === "progressing" ? "2028-02-27" : "2028-02-05", sessionId: "earlier" };
  let prior = play(play(state, "place-01", visit), "move-knight-02", visit);
  if (cohort === "progressing") return play(prior, "place-02", visit, { outcome: "wrong-answer" });
  for (const id of ["move-bishop-02", "move-rook-02", "knight-01", "vision-lab-rebuild-01", "fluency-knight-copy"]) {
    prior = play(prior, id, visit);
  }
  return play(prior, "move-rook-03", { today: "2028-02-21", sessionId: "later" }, { assistance: "demonstrated" });
}

type Pick = { mode: string; round: number; activityId: string; role?: string; mission: Mission; generated: boolean; fallback?: string };
const sets: [string, PracticeSize, PracticeScope?][] = [
  ["quick", "quick"], ["big", "big"], ["world", "big", { kind: "world", id: "jumps" }],
  ["piece", "quick", { kind: "piece", id: "knight" }], ["skill", "big", { kind: "skill", id: "board.coordinates" }],
];

// Return each actual selection, not just totals, so the integrated comparison can reuse the same scenarios.
export function practiceSelections(cohort: Cohort, fresh = false) {
  const initial = start(cohort), id = initial.activeId!;
  const picks: Pick[] = [];
  let state = initial;
  const fallbacks = new Map<string, string>();
  function supply(clock: typeof visit, mode: "set" | "standalone" = "set"): SupplyQuestion | undefined {
    if (!fresh) return;
    const choose = freshQuestions(state.profiles[0], clock, mode);
    return (id, index, ids) => {
      const choice = choose(id, index, ids);
      if (choice?.kind === "authored") fallbacks.set(id, choice.reason);
      else fallbacks.delete(id);
      return choice;
    };
  }
  function solve(mode: string, round: number, activityId: string, clock: typeof visit, turn: Partial<RecordInput>, role?: string) {
    const question = turnQuestion(state.profiles[0], activityId, turn);
    state = play(state, activityId, clock, { ...turn, question });
    const event = state.profiles[0].history.at(-1)!;
    picks.push({ mode, round, activityId, role, mission: eventMission(event), generated: !!event.question, fallback: fallbacks.get(activityId) });
  }
  for (const [round, today] of days.entries()) {
    const clock = { today, sessionId: `visit-${today}` };
    state = ensureDailyPuzzles(state, id, today, clock.sessionId, supply(clock));
    const set = state.profiles[0].puzzles![today];
    for (const position of [0, 1, 2] as const) {
      const { activityId, purpose } = set.steps[position];
      solve("puzzles", round, activityId, clock, { puzzle: { day: today, position } }, purpose);
    }
    state = ensureAdventure(state, id, today, supply({ today, sessionId: `outing:${today}:${id}` }));
    const adventure = state.profiles[0].adventure!;
    for (const [index, activityId] of adventure.missionIds.entries()) {
      solve("adventure", round, activityId, { today, sessionId: adventure.id }, { adventureId: adventure.id }, adventure.roles?.[index]);
    }
  }
  validateState(state);

  // Each voluntary series starts from the same pre-week history. Consecutive sets share one visit.
  const clock = { today: days[0], sessionId: "voluntary" };
  for (const [mode, size, scope] of sets) {
    state = initial;
    for (let round = 0; round < 7; round++) {
      const { activityIds } = planPractice(state.profiles[0], clock, size, scope);
      state = beginPractice(state, id, activityIds, supply(clock));
      for (const [cursor, activityId] of activityIds.entries()) {
        solve(mode, round, activityId, clock, { practice: { id: state.profiles[0].practice!.id, cursor } });
      }
    }
    validateState(state);
  }
  for (const mode of ["vision", "lab", "notation", "trail"]) {
    state = initial;
    for (let round = 0; round < 7; round++) {
      const profile = state.profiles[0];
      if (mode === "vision") {
        state = beginVision(state, id, supply(clock));
        const current = state.profiles[0].vision.round!;
        for (const activityId of visionRoundIds(current.index)) {
          solve(mode, round, activityId, clock, { visionRoundId: current.id });
        }
      } else {
        const activityId = mode === "lab" ? visionLabRecommendation(profile, clock)?.activityId
          : mode === "trail" ? worldTrailFor("jumps", profile).next?.id
          : notationCatalog.find(m => notationTopic(m).stage === profile.notationStage && !profile.completed[m.id])?.id;
        if (!activityId) throw new Error(`Missing ${mode} pick ${round} for ${cohort}`);
        const standalone = supply(clock, "standalone");
        if (standalone) state = beginStandalone(state, id, activityId, standalone);
        solve(mode, round, activityId, clock, { standalone: true });
      }
    }
    validateState(state);
  }
  return picks;
}

export function fixedExample(m: Mission) {
  return isParentVision(m.id) || isGuided(m) || m.kind === "piece" ||
    m.kind === "notation" && notationTopic(m).stage === "records" ||
    m.kind === "opening" && openingCardFor(m.id).kind === "setup";
}

// Additional exact tasks identified while reviewing the #135 candidates for #137.
export function fixedPracticeTask(m: Mission) {
  return fixedExample(m) || m.kind === "treasure" && m.example.kind === "match" ||
    m.kind === "notation" && (m.topic === "castling" || m.san.endsWith("#")) ||
    ["opening-white-center", "opening-open-line", "opening-black-center"].includes(m.id);
}

export function summarize(picks: Pick[]) {
  const missions = picks.map(pick => pick.mission);
  const unique = new Set(missions.map(practiceQuestionKey)).size;
  return { unique, repeats: picks.length - unique, fixed: missions.filter(fixedPracticeTask).length,
    generated: picks.filter(p => p.generated).length,
    exhausted: picks.filter(p => p.fallback === "pool-exhausted").length,
    unsafe: picks.filter(p => p.fallback === "no-safe-variant").length,
    guided: missions.filter(isGuided).length, starters: picks.filter(p => p.role === "starter").length,
    revisits: picks.filter(p => p.role === "try-again" || p.role === "detective" || p.role === "revisit").length };
}
