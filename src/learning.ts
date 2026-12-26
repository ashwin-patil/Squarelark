import { z } from "zod";
import { dailyCatalog, dailyKinds, isGuided, isParentVision, isVision, kinds, missionById, missionSkills, skills, visionRoundIds, visionRoundSize, type Kind, type Mission, type SkillId } from "./engine";
import { orientations, type Orientation } from "./game";
import { notationStages, notationTopic, type NotationStage } from "./notation";
import { classicPositionFor, classicStops, isVisionJourneyStop, stopsFor } from "./journey";
import { adaptiveDailyBoards, dailyPuzzlesSchema, dailyPuzzleSetFor, isShortPuzzle, puzzleProvenanceSchema, savedPuzzleSetFor, strongestHelp, validateDailyPuzzles, validateDailyTransfer, type DailyPuzzleSet, type PuzzleProvenance } from "./dailyPuzzles";
import { isCurrentPracticeTurn, practiceCheckpoint, type PracticeTurn } from "./practice";
import { eventMission, pinQuestions, questionFor, questionMission, questionsSchema, sameQuestion, validateQuestions, type SupplyQuestion } from "./practiceInstances";
import { practiceQuestionRefSchema, type PracticeQuestionRef } from "./practiceVariants";
import { awardDetails, earnedStars, emptyStars, recallEvidenceFor, starEvidenceSchema, starsSchema, validateStars } from "./stars";
import { celebrationsFor } from "./celebrations";
import { checkMastersMove, mastersMove, mastersStart } from "./masters";
export { rankFor, starsFor, type StarAward } from "./stars";

const assistance = z.enum(["independent", "hinted", "demonstrated"]);
export type Assistance = z.infer<typeof assistance>;
const dateKey = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(s => {
  const parsed = new Date(`${s}T12:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === s;
}, "Invalid calendar date");
const previousEventSchema = z.strictObject({
  id: z.string().min(1), activityId: z.string().min(1), contentVersion: z.literal(1),
  title: z.string().min(1), skills: z.array(z.string()).min(1),
  timestamp: z.string().datetime(), localDate: dateKey, timezoneOffset: z.number().int().min(-840).max(840),
  sessionId: z.string().min(1), assistance, outcome: z.enum(["completed", "practice"]), mode: z.literal("digital"),
  journeyPosition: z.number().int().nonnegative().optional(), journeyRun: z.number().int().nonnegative().optional(),
  vision: z.strictObject({ roundId: z.string().min(1).optional(), orientation: z.enum(orientations), mode: z.enum(["round", "parent"]).default("round") }).optional(),
});
const diagnostic = z.enum(["wrong-answer", "bad-trace", "illegal-move", "progress", "unsolved", "solved"]);
type PracticeDiagnostic = Exclude<z.infer<typeof diagnostic>, "solved">;
const previousV5EventSchema = previousEventSchema.extend({ diagnostic: diagnostic.optional() });
const previousV6EventSchema = previousV5EventSchema.extend({
  puzzle: puzzleProvenanceSchema.optional(), practiceSetId: z.uuid().optional(),
});
const eventSchema = previousV6EventSchema.extend({
  question: practiceQuestionRefSchema.optional(),
  mastersMove: mastersMove.optional(),
  starEvidence: starEvidenceSchema.optional(), dailyAdventure: z.literal(true).optional(),
});
const badgeSchema = z.strictObject({ id: z.string(), evidence: z.array(z.string()).min(3), awardedAt: z.string().datetime() });
const outingRole = z.enum(["warm-up", "guided", "revisit", "learn", "practice", "puzzle"]);
export type OutingRole = z.infer<typeof outingRole>;
const adventureSchema = z.strictObject({
  questions: questionsSchema.optional(),
  openedAfter: z.number().int().nonnegative().optional(),
  id: z.string().min(1), localDate: dateKey, missionIds: z.array(z.string()).min(4).max(5),
  cursor: z.number().int().min(0), introducedKind: z.enum(kinds as [Kind, ...Kind[]]).nullable(),
  roles: z.array(outingRole).min(4).max(5).optional(),
});
export type AdventurePlan = Pick<z.infer<typeof adventureSchema>, "missionIds" | "roles" | "introducedKind">;
const previousProfileSchema = z.strictObject({
  id: z.string().min(1), name: z.string().max(24), avatar: z.enum(["owl", "fox", "frog"]),
  completed: z.record(z.string(), assistance),
  pendingHelp: z.record(z.string(), assistance),
  history: z.array(previousEventSchema), introduced: z.array(z.enum(kinds as [Kind, ...Kind[]])),
  badges: z.array(badgeSchema), milestones: z.array(z.string()),
  adventure: adventureSchema.nullable(),
  settings: z.strictObject({ paused: z.boolean(), sessionLength: z.union([z.literal(4), z.literal(5)]) }),
});
const visionSchema = z.strictObject({
  orientation: z.enum(orientations),
  showCoordinates: z.boolean().default(true),
  round: z.strictObject({ id: z.string().min(1), index: z.number().int().nonnegative(), cursor: z.number().int().min(0).max(visionRoundSize),
    questions: questionsSchema.optional() }).nullable(),
});
const journeySchema = z.strictObject({
  cursor: z.number().int().min(0), start: z.number().int().min(0), outingProgress: z.number().int().min(0).max(5),
  run: z.number().int().nonnegative(),
});
const previousCurrentProfileSchema = previousProfileSchema.extend({ vision: visionSchema, notationStage: z.enum(notationStages).default("basics") });
const previousV4ProfileSchema = previousCurrentProfileSchema.extend({ journey: journeySchema });
const previousV4StateSchema = z.strictObject({
  version: z.literal(4), revision: z.number().int().nonnegative(), activeId: z.string().nullable(),
  profiles: z.array(previousV4ProfileSchema),
});
const previousV5ProfileSchema = previousV4ProfileSchema.extend({ history: z.array(previousV5EventSchema) });
const previousV5StateSchema = previousV4StateSchema.extend({
  version: z.literal(5), profiles: z.array(previousV5ProfileSchema),
});
const previousV6ProfileSchema = previousV5ProfileSchema.extend({
  history: z.array(previousV6EventSchema),
  practice: practiceCheckpoint.optional(),
  puzzles: dailyPuzzlesSchema.optional(),
  journey: journeySchema.extend({
    classicThroughRun: z.number().int().nonnegative().optional(),
    resetId: z.uuid().optional(),
  }),
});
const previousV6StateSchema = previousV5StateSchema.extend({
  version: z.literal(6), profiles: z.array(previousV6ProfileSchema),
});
export const boardThemes = ["meadow", "lake", "orchard"] as const;
export type BoardTheme = typeof boardThemes[number];
const profileSchema = previousV6ProfileSchema.extend({
  standaloneQuestions: questionsSchema.optional(),
  boardTheme: z.enum(boardThemes).optional(),
  history: z.array(eventSchema), stars: starsSchema, viewedPrizeIds: z.array(z.string().min(1)),
});
const stateSchema = previousV6StateSchema.extend({
  version: z.literal(7), profiles: z.array(profileSchema),
});
const legacyPrizeStateSchema = stateSchema.extend({
  profiles: z.array(profileSchema.partial({ viewedPrizeIds: true })),
});
const previousV3StateSchema = z.strictObject({
  version: z.literal(3), revision: z.number().int().nonnegative(), activeId: z.string().nullable(),
  profiles: z.array(previousCurrentProfileSchema),
});
const previousStateSchema = z.strictObject({
  version: z.literal(2), revision: z.number().int().nonnegative(), activeId: z.string().nullable(),
  profiles: z.array(previousProfileSchema),
});
export type Learner = z.infer<typeof profileSchema>;
export type LearningEvent = z.infer<typeof eventSchema>;
export type LearningState = z.infer<typeof stateSchema>;
function supportsPractice(mission: Mission, value: PracticeDiagnostic) {
  switch (mission.kind) {
    case "masters": return value === "illegal-move" || value === "wrong-answer" || (value === "progress" && !!mission.replies);
    case "mixed": return value === "wrong-answer" || (mission.stage === "move" && value === "illegal-move");
    case "endgame": return value === "illegal-move" || value === "wrong-answer" || (value === "progress" && !!mission.reply);
    case "defense": case "opening": return value === "illegal-move" || value === "wrong-answer";
    case "piece": case "coordinate": case "danger": case "treasure": case "vision-lab": case "strategy": return value === "wrong-answer";
    case "movement": return value === (mission.objective === "trace" ? "bad-trace" : "wrong-answer");
    case "notation": return value === "illegal-move" || value === "wrong-answer" || (value === "progress" && notationTopic(mission).stage === "records");
    case "knight": case "rook": case "bishop": case "pawn":
      return value === "illegal-move" || value === "unsolved" || (value === "progress" && (mission.kind === "pawn" || mission.maxMoves > 1));
    case "interaction": case "tactic": case "fork": return value === "illegal-move" || value === "unsolved";
  }
}
const emptyVision = (): Learner["vision"] => ({ orientation: "white", showCoordinates: true, round: null });
const emptyJourney = (cursor = 0, run = 0): Learner["journey"] => ({ cursor, start: cursor, outingProgress: 0, run });
const initialJourney = (profile: Pick<Learner, "completed"> & Partial<Pick<Learner, "history">>) => ({
  ...emptyJourney(classicPositionFor(profile)), classicThroughRun: 0,
});
export const emptyState = (): LearningState => ({ version: 7, revision: 0, activeId: null, profiles: [] });
function journeyEvidenceMatches(profile: Learner, index: number, event: LearningEvent) {
  const stop = stopsFor(profile.journey, event.journeyRun)[index];
  if (!stop || event.outcome !== "completed") return false;
  if (!isVisionJourneyStop(stop)) return event.activityId === stop.id;
  const roundId = event.vision?.roundId;
  if (!roundId || event.vision?.mode !== "round") return false;
  const round = profile.history.filter(e => e.outcome === "completed" && e.vision?.roundId === roundId);
  if (round.length !== visionRoundSize || round.at(-1) !== event) return false;
  return [0, 1, 2].some(roundIndex => {
    const ids = visionRoundIds(roundIndex);
    return ids.every((id, i) => round[i].activityId === id);
  });
}
function validateJourney(profile: Learner) {
  const { cursor, start, run, outingProgress, classicThroughRun } = profile.journey;
  const stops = stopsFor(profile.journey);
  if ((classicThroughRun !== undefined && classicThroughRun > run) ||
    cursor > stops.length || start > cursor || outingProgress > cursor - start ||
    (start > 0 && (run !== 0 || stops !== classicStops || start > classicPositionFor(profile)))) throw new Error("Invalid journey cursor.");
  let next = start;
  let previousRun = -1, previousPosition = -1;
  for (const event of profile.history) {
    const { journeyPosition: position, journeyRun } = event;
    if (position === undefined && journeyRun === undefined) continue;
    if (position === undefined || journeyRun === undefined || journeyRun > run || journeyRun < previousRun ||
      (journeyRun === previousRun && position !== previousPosition + 1) ||
      (journeyRun !== previousRun && journeyRun > 0 && position !== 0) ||
      !journeyEvidenceMatches(profile, position, event)) throw new Error("Invalid journey evidence.");
    if (journeyRun === run) {
      if (position !== next) throw new Error("Invalid journey evidence.");
      next++;
    }
    previousRun = journeyRun;
    previousPosition = position;
  }
  if (next !== cursor) throw new Error("Journey cursor has no completion evidence.");
}
export function localDate(now = new Date()): string {
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}
export function weekKey(day: string): string {
  const d = new Date(`${day}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() - (d.getUTCDay() + 6) % 7);
  return d.toISOString().slice(0, 10);
}
export function practice(profile: Learner) {
  const dates = [...new Set(profile.history.map(e => e.localDate))].sort();
  return { dates, days: dates.length, weeks: new Set(dates.map(weekKey)).size };
}
export const milestoneRules = [
  { id: "days-1", label: "First practice day", unit: "days", count: 1 },
  { id: "days-5", label: "Five practice days", unit: "days", count: 5 },
  { id: "days-10", label: "Ten practice days", unit: "days", count: 10 },
  { id: "weeks-2", label: "Two practice weeks", unit: "weeks", count: 2 },
  { id: "weeks-4", label: "Four practice weeks", unit: "weeks", count: 4 },
] as const;
function qualifyingEvidence(profile: Learner, skill: string, legacyBadge = false): LearningEvent[] {
  const matching = skill === "route-planner" ? ["rook", "bishop"] : skill === "threat-reader" ? ["danger", "fork"] : [skill];
  return profile.history.filter(e => e.outcome === "completed" && e.assistance === "independent" && matching.some(s => e.skills.includes(s)) &&
    (e.activityId !== "square-01" || legacyBadge));
}
function evidenceReady(events: LearningEvent[], skill: string) {
  const required = skill === "route-planner" ? ["rook", "bishop"] : skill === "threat-reader" ? ["danger", "fork"] : [skill];
  return new Set(events.map(e => e.activityId)).size >= 3 && new Set(events.map(e => e.sessionId)).size >= 2 && required.every(s => events.some(e => e.skills.includes(s)));
}
function awards(profile: Learner, timestamp: string): Learner {
  const badges = [...profile.badges];
  for (const skill of skills) {
    const evidence = qualifyingEvidence(profile, skill.id);
    if (!badges.some(b => b.id === skill.id) && evidenceReady(evidence, skill.id)) {
      badges.push({ id: skill.id, evidence: evidence.map(e => e.id), awardedAt: timestamp });
    }
  }
  const totals = practice(profile);
  return { ...profile, badges, milestones: [...new Set([...profile.milestones, ...milestoneRules.filter(m => totals[m.unit] >= m.count).map(m => m.id)])] };
}
function validateBadges(profile: Learner) {
  const { history, badges, stars: { start } } = profile;
  const legacyIds = new Set(history.slice(0, start).map(e => e.id));
  for (const badge of badges) {
    const links = new Set(badge.evidence);
    const legacy = badge.evidence.every(id => legacyIds.has(id));
    const eligible = qualifyingEvidence(profile, badge.id, legacy);
    const evidence = legacy ? eligible.filter(e => links.has(e.id)) : eligible.slice(0, links.size);
    if (!skills.some(s => s.id === badge.id) || links.size !== badge.evidence.length ||
        evidence.length !== links.size || !evidenceReady(evidence, badge.id) ||
        (!legacy && evidence.some((e, i) => e.id !== badge.evidence[i]))) throw new Error("Broken badge evidence.");
    if (legacy) continue;
    // New badges must link the complete first qualifying prefix, not a later replay.
    const trigger = evidence.at(-1)!;
    if (trigger.timestamp !== badge.awardedAt ||
        (trigger !== history[start] && evidenceReady(evidence.slice(0, -1), badge.id))) {
      throw new Error("Invalid badge award event.");
    }
  }
  if (history.length === start) return;
  for (const skill of skills) {
    if (!badges.some(b => b.id === skill.id) && evidenceReady(qualifyingEvidence(profile, skill.id), skill.id)) {
      throw new Error("Missing earned badge.");
    }
  }
}
function eventSetId(event: LearningEvent) {
  return event.practiceSetId ?? event.puzzle?.day ?? event.vision?.roundId ?? (event.dailyAdventure ? event.sessionId : undefined);
}

// Even the same seed can be open in two routes. Only the requesting turn can clear its own help.
export function requestedHelp(profile: Learner, activityId: string, question?: PracticeQuestionRef, setId?: string) {
  const requests = profile.stars.helpRequests ?? [];
  if (!question && !requests.some(h => h.activityId === activityId && h.question)) return profile.pendingHelp[activityId];
  const solved = profile.history.findLastIndex(e => e.activityId === activityId && e.outcome === "completed" &&
    sameQuestion(e.question, question) && (!question || eventSetId(e) === setId));
  let mode: Assistance = "independent";
  for (const help of requests) {
    if (help.activityId === activityId && help.after > solved && sameQuestion(help.question, question) &&
        (!question || (help.questionSetId ?? help.puzzle?.day) === setId)) {
      mode = strongestHelp(mode, help.assistance);
    }
  }
  return mode;
}

function validateHelp(profile: Learner) {
  const pending = new Map<string, Assistance>();
  const clearedBySolve = new Map<string, Assistance>();
  const standalone = new Map<string, PracticeQuestionRef>();
  function checkStandalone(question: PracticeQuestionRef, completed = false) {
    const previous = standalone.get(question.activityId);
    if (previous && !sameQuestion(previous, question)) throw new Error("Standalone question changed before completion.");
    if (completed) standalone.delete(question.activityId);
    else standalone.set(question.activityId, question);
  }
  const requested = new Map<string, Assistance>();
  const assisted = new Map<string, Assistance>(), generated = new Map<string, Assistance>();
  const instance = (id: string, ref?: PracticeQuestionRef, setId?: string) =>
    ref ? JSON.stringify([id, ref.generatorVersion, ref.seed, setId]) : id;
  const { start, helpRequests = [] } = profile.stars;
  let request = 0;
  // Include the trailing prefix: help can be saved before the next attempt exists.
  for (let index = 0; index <= profile.history.length; index++) {
    while (index >= start && helpRequests[request]?.after === index) {
      const help = helpRequests[request++];
      questionMission(help.activityId, help.question);
      if (help.questionSetId) {
        const set = [profile.practice, profile.adventure, profile.vision.round].find(s => s?.id === help.questionSetId);
        if (!help.question || help.puzzle || set && !sameQuestion(questionFor(set, help.activityId), help.question)) {
          throw new Error("Help does not match the saved question.");
        }
      } else if (help.question && !help.puzzle) checkStandalone(help.question);
      const key = instance(help.activityId, help.question, help.questionSetId ?? help.puzzle?.day);
      requested.set(key, strongestHelp(requested.get(key), help.assistance));
      pending.set(help.activityId, strongestHelp(pending.get(help.activityId), help.assistance));
    }
    if (index === profile.history.length) break;
    const event = profile.history[index];
    if (event.question && !event.practiceSetId && !event.dailyAdventure && !event.puzzle && !event.vision) {
      checkStandalone(event.question, event.outcome === "completed");
    }
    // Classified attempts can carry help into v7. A legacy practice twin cannot establish it.
    if (!event.diagnostic && event.outcome === "practice") continue;
    const key = instance(event.activityId, event.question, eventSetId(event));
    const day = `${event.activityId}:${event.localDate}`;
    const previous = strongestHelp(pending.get(event.activityId), requested.get(key),
      (event.question ? assisted : generated).get(day));
    const weaker = strongestHelp(previous, event.assistance) !== event.assistance;
    if (index >= start && weaker) throw new Error("Attempt lost recorded help.");
    if (event.assistance !== "independent") {
      assisted.set(day, strongestHelp(assisted.get(day), event.assistance));
      if (event.question) generated.set(day, strongestHelp(generated.get(day), event.assistance));
    }
    if (event.outcome === "completed") {
      const cleared = pending.get(event.activityId);
      if (!event.puzzle && cleared && cleared !== "independent") clearedBySolve.set(event.id, cleared);
      pending.delete(event.activityId);
      requested.delete(key);
    } else if (!weaker) pending.set(event.activityId, event.assistance);
  }
  if (request !== helpRequests.length) throw new Error("Invalid help request order or history boundary.");
  for (const [id, question] of standalone) {
    if (!sameQuestion(question, profile.standaloneQuestions?.find(ref => ref.activityId === id))) {
      throw new Error("Missing or mismatched unfinished standalone question.");
    }
  }
  for (const [id, mode] of pending) {
    const saved = profile.pendingHelp[id] ?? "independent";
    if (strongestHelp(saved, mode) !== saved) throw new Error("Missing pending help.");
  }
  return clearedBySolve;
}
export function validateState(input: unknown): LearningState {
  return validateParsedState(stateSchema.parse(input));
}
function validateParsedState(state: LearningState): LearningState {
  const unique = (values: string[]) => new Set(values).size === values.length;
  if (!unique(state.profiles.map(p => p.id)) || (state.activeId !== null && !state.profiles.some(p => p.id === state.activeId))) throw new Error("Invalid profile references.");
  for (const p of state.profiles) {
    if (!unique(p.history.map(e => e.id)) || !unique(p.badges.map(b => b.id)) || !unique(p.introduced) || !unique(p.milestones)) throw new Error("Duplicate learning evidence.");
    for (const id of Object.keys(p.completed)) missionById(id);
    for (const id of Object.keys(p.pendingHelp)) missionById(id);
    validateQuestions({ questions: p.standaloneQuestions });
    const lines = new Map<string, string>();
    for (const [index, e] of p.history.entries()) {
      const mission = eventMission(e);
      if (e.question && (index < p.stars.start || !e.diagnostic || e.title !== mission.title ||
          e.journeyPosition !== undefined && !e.vision)) throw new Error("Invalid generated question evidence.");
      if (mission.kind === "masters") {
        checkMastersMove(mission, lines.get(mission.id), e.mastersMove, e.diagnostic === "solved" ? "completed" : e.diagnostic ?? "");
        if (e.diagnostic === "progress" && e.mastersMove) lines.set(mission.id, e.mastersMove);
        if (e.outcome === "completed") lines.delete(mission.id);
      } else if (e.mastersMove) throw new Error("Unexpected Puzzle Masters move.");
      if (e.practiceSetId && (e.journeyPosition !== undefined || e.vision || e.dailyAdventure)) throw new Error("Mixed Practice evidence.");
      if (e.puzzle && e.practiceSetId) throw new Error("An attempt cannot belong to both Daily Puzzles and Practice.");
      if (e.puzzle && e.dailyAdventure) throw new Error("Mixed Daily Puzzles and adventure evidence.");
      if (e.diagnostic && (e.diagnostic === "solved" ? e.outcome !== "completed" :
        e.outcome !== "practice" || !supportsPractice(mission, e.diagnostic))) throw new Error("Invalid attempt diagnostic.");
      if (isVision(e.activityId) !== !!e.vision) throw new Error("Missing or unexpected vision evidence.");
      if (e.vision && (e.vision.mode === "parent" ? !isParentVision(e.activityId) || !!e.vision.roundId : isParentVision(e.activityId) || !e.vision.roundId)) {
        throw new Error("Invalid vision practice evidence.");
      }
      if (isGuided(mission) && (mission.id !== "square-01" || e.diagnostic) && e.assistance === "independent") throw new Error("Guided practice is not independent.");
      if (!unique(e.skills) || e.skills.length !== missionSkills(mission).length || e.skills.some(s => !missionSkills(mission).includes(s as SkillId))) throw new Error("Unknown skill evidence.");
      const recordedDate = new Date(new Date(e.timestamp).getTime() - e.timezoneOffset * 60_000).toISOString().slice(0, 10);
      if (recordedDate !== e.localDate) throw new Error("Practice date does not match its recorded timezone.");
    }
    const clearedBySolve = validateHelp(p);
    validateBadges(p);
    const totals = practice(p);
    for (const id of p.milestones) {
      const rule = milestoneRules.find(m => m.id === id);
      if (!rule || totals[rule.unit] < rule.count) throw new Error("Invalid practice milestone.");
    }
    if (p.adventure) {
      validateQuestions(p.adventure, p.adventure.missionIds);
      if (p.adventure.questions || p.adventure.openedAfter !== undefined) {
        const { id, localDate, questions, openedAfter, missionIds } = p.adventure;
        if (!questions || openedAfter === undefined || openedAfter > p.history.length ||
            p.history.some((e, i) => e.sessionId === id && (i < openedAfter || !e.dailyAdventure))) {
          throw new Error("Invalid generated adventure opening.");
        }
        for (const ref of questions) {
          validateDailyTransfer(p, ref.activityId, localDate, id, openedAfter, ref.activityId === missionIds.at(-1));
        }
      }
      validateQuestionTurns(p.adventure, p.adventure.missionIds, p.adventure.cursor,
        p.history.filter(e => e.sessionId === p.adventure!.id));
      if (p.adventure.cursor > p.adventure.missionIds.length) throw new Error("Invalid adventure cursor.");
      if (p.adventure.roles && p.adventure.roles.length !== p.adventure.missionIds.length) throw new Error("Invalid adventure stop labels.");
      for (const id of p.adventure.missionIds) missionById(id);
      for (const id of p.adventure.missionIds.slice(0, p.adventure.cursor)) {
        if (!p.history.some(e => !e.puzzle && e.sessionId === p.adventure!.id && e.activityId === id && e.outcome === "completed")) throw new Error("Adventure cursor has no completion evidence.");
      }
    }
    if (p.practice) {
      const { id, activityIds, completedEventIds } = p.practice;
      validateQuestions(p.practice, activityIds);
      validateQuestionTurns(p.practice, activityIds, completedEventIds.length, p.history.filter(e => e.practiceSetId === id));
      const evidence = p.history.filter(event => event.practiceSetId === id && event.outcome === "completed");
      if (evidence.length !== completedEventIds.length ||
        evidence.some((event, i) => event.id !== completedEventIds[i] || event.activityId !== activityIds[i])) {
        throw new Error("Practice checkpoint has no matching completion evidence.");
      }
    }
    validateJourney(p);
    validateDailyPuzzles(p, clearedBySolve);
    const round = p.vision.round;
    if (round) {
      validateQuestions(round, visionRoundIds(round.index));
      validateQuestionTurns(round, visionRoundIds(round.index), round.cursor, p.history.filter(e => e.vision?.roundId === round.id));
      const finished = p.history.filter(e => e.vision?.roundId === round.id && e.outcome === "completed").map(e => e.activityId);
      if (finished.length !== round.cursor || visionRoundIds(round.index).slice(0, round.cursor).some((id, i) => finished[i] !== id)) {
        throw new Error("Vision round cursor has no matching completion evidence.");
      }
    }
    validateStars(p);
    if (p.viewedPrizeIds.length) {
      const earned = new Set(celebrationsFor(p).dailyPrizes.map(prize => prize.id));
      if (!unique(p.viewedPrizeIds) || p.viewedPrizeIds.some(id => !earned.has(id))) {
        throw new Error("Invalid daily prize receipt.");
      }
    }
  }
  return state;
}
function validateQuestionTurns(set: { questions?: PracticeQuestionRef[] }, ids: string[], cursor: number, events: LearningEvent[]) {
  if (!set.questions && !events.some(event => event.question)) return;
  let position = 0;
  for (const event of events) {
    if (event.activityId !== ids[position] || !sameQuestion(event.question, questionFor(set, event.activityId))) {
      throw new Error("Saved question does not match its turn.");
    }
    if (event.outcome === "completed") position++;
  }
  if (position !== cursor) throw new Error("Invalid saved question cursor.");
}
export function createProfile(state: LearningState, name: string, avatar: string): LearningState {
  const profile: Learner = { id: crypto.randomUUID(), name: name.trim().slice(0, 24) || `Explorer ${state.profiles.length + 1}`,
    avatar: z.enum(["owl", "fox", "frog"]).parse(avatar), completed: {}, pendingHelp: {}, history: [], introduced: [], badges: [], milestones: [],
    adventure: null, vision: emptyVision(), notationStage: "basics", journey: emptyJourney(), stars: emptyStars(), viewedPrizeIds: [],
    settings: { paused: false, sessionLength: 4 } };
  return { ...state, activeId: profile.id, profiles: [...state.profiles, profile] };
}
export function updateProfile(state: LearningState, id: string, change: (profile: Learner) => Learner): LearningState {
  if (!state.profiles.some(p => p.id === id)) throw new Error("Explorer no longer exists.");
  return { ...state, profiles: state.profiles.map(p => p.id === id ? change(p) : p) };
}
export function continueJourney(state: LearningState, id: string) {
  return updateProfile(state, id, profile => ({
    ...profile,
    journey: { ...profile.journey, outingProgress: profile.journey.outingProgress >= profile.settings.sessionLength ? 0 : profile.journey.outingProgress },
  }));
}
export function finishJourneyOuting(state: LearningState, id: string) {
  return updateProfile(state, id, profile => ({ ...profile, journey: { ...profile.journey, outingProgress: 0 } }));
}
export function replayJourney(state: LearningState, id: string) {
  return updateProfile(state, id, profile => ({ ...profile, journey: { ...profile.journey, ...emptyJourney(0, profile.journey.run + 1) } }));
}
export function renameProfile(state: LearningState, id: string, name: string, avatar: Learner["avatar"]) {
  return updateProfile(state, id, p => ({ ...p, name: name.trim().slice(0, 24) || "Explorer", avatar }));
}
export function deleteProfile(state: LearningState, id: string) {
  if (!state.profiles.some(p => p.id === id)) throw new Error("Explorer no longer exists.");
  return { ...state, activeId: state.activeId === id ? null : state.activeId, profiles: state.profiles.filter(p => p.id !== id) };
}
export function resetProfile(state: LearningState, id: string) {
  return updateProfile(state, id, p => ({ ...p, completed: {}, pendingHelp: {}, history: [], introduced: [], badges: [], milestones: [],
    adventure: null, practice: undefined, puzzles: undefined, standaloneQuestions: undefined, viewedPrizeIds: [], vision: { ...p.vision, round: null },
    journey: { ...emptyJourney(), resetId: crypto.randomUUID() }, stars: emptyStars() }));
}
export function setVisionOrientation(state: LearningState, id: string, orientation: Orientation) {
  return updateProfile(state, id, p => ({ ...p, vision: { ...p.vision, orientation } }));
}
export function setVisionCoordinates(state: LearningState, id: string, showCoordinates: boolean) {
  return updateProfile(state, id, p => ({ ...p, vision: { ...p.vision, showCoordinates } }));
}
export function setNotationStage(state: LearningState, id: string, notationStage: NotationStage) {
  return updateProfile(state, id, p => ({ ...p, notationStage }));
}
export function beginVision(state: LearningState, id: string, supply?: SupplyQuestion): LearningState {
  return updateProfile(state, id, p => {
    if (p.settings.paused) throw new Error("This explorer is paused in grown-up settings.");
    const previous = p.vision.round;
    if (previous && previous.cursor < visionRoundSize) return p;
    const index = previous ? previous.index + 1 : 0;
    return { ...p, vision: { ...p.vision, round: { id: crypto.randomUUID(), index, cursor: 0,
      ...pinQuestions(visionRoundIds(index), supply) } } };
  });
}
export function puzzleHelp(profile: Learner, activityId: string, puzzle: PuzzleProvenance) {
  const set = profile.puzzles?.[puzzle.day];
  const question = questionFor(set, activityId);
  if (question || profile.stars.helpRequests?.some(h => h.activityId === activityId && h.question)) {
    const requested = requestedHelp(profile, activityId, question, puzzle.day);
    const pinned = profile.stars.helpRequests?.findLast(h => h.puzzle?.day === puzzle.day && h.puzzle.position === puzzle.position);
    return strongestHelp(requested, pinned?.assistance);
  }
  return strongestHelp(profile.pendingHelp[activityId],
    set?.cursor === puzzle.position ? set.pendingHelp : undefined);
}

type QuestionTurn = QuestionContext & { practice?: PracticeTurn; puzzle?: PuzzleProvenance };
export function turnQuestion(p: Learner, activityId: string, turn: QuestionTurn) {
  const set = turn.puzzle ? p.puzzles?.[turn.puzzle.day] : turn.practice ? p.practice :
    turn.adventureId ? p.adventure : turn.visionRoundId ? p.vision.round :
    turn.standalone ? { questions: p.standaloneQuestions } : undefined;
  return questionFor(set, activityId);
}

function checkTurnQuestion(p: Learner, activityId: string, turn: QuestionTurn) {
  if (!sameQuestion(turnQuestion(p, activityId, turn), turn.question) ||
      turn.standalone && (turn.puzzle || turn.practice || turn.adventureId || turn.visionRoundId)) {
    throw new Error("This saved question has changed. Reopen the activity.");
  }
}

function currentPuzzle(profile: Learner, activityId: string, { day, position }: PuzzleProvenance, resetId?: string) {
  const set = profile.puzzles?.[day];
  if (resetId !== profile.journey.resetId || set?.cursor !== position || set.steps[position].activityId !== activityId) {
    throw new Error("This set has changed. Return to Daily Puzzles.");
  }
  return set;
}

export function retainHelp(state: LearningState, id: string, activityId: string, mode: Assistance,
  turn?: PracticeTurn | (PuzzleProvenance & { resetId?: string }), context: QuestionContext = {}) {
  questionMission(activityId, context.question);
  return updateProfile(state, id, p => {
    if (p.settings.paused) throw new Error("This explorer is paused in grown-up settings.");
    if (turn && !("day" in turn) && (turn.replay || !isCurrentPracticeTurn(p.practice, turn, activityId))) {
      throw new Error("This Practice set has changed. Return to Practice.");
    }
    const puzzle = turn && "day" in turn
      ? { set: currentPuzzle(p, activityId, turn, turn.resetId), position: turn.position }
      : undefined;
    if (context.adventureId && (p.adventure?.id !== context.adventureId || p.adventure.missionIds[p.adventure.cursor] !== activityId) ||
        context.visionRoundId && (p.vision.round?.id !== context.visionRoundId ||
          visionRoundIds(p.vision.round.index)[p.vision.round.cursor] !== activityId)) throw new Error("This turn has changed.");
    checkTurnQuestion(p, activityId, { ...context, ...(turn && ("day" in turn ? { puzzle: turn } : { practice: turn })) });
    const setId = turn && "id" in turn ? turn.id : context.adventureId ?? context.visionRoundId;
    return withRetainedHelp(p, activityId, mode, localDate(), puzzle, context.question, setId);
  });
}

function withRetainedHelp(p: Learner, activityId: string, mode: Assistance, day: string,
  puzzle?: { set: DailyPuzzleSet; position: PuzzleProvenance["position"] }, question?: PracticeQuestionRef, questionSetId?: string): Learner {
  const set = puzzle?.set;
  const help = strongestHelp(p.pendingHelp[activityId], mode, set?.pendingHelp);
  const next = { ...p, pendingHelp: { ...p.pendingHelp, [activityId]: help } };
  if (set) next.puzzles = { ...p.puzzles, [set.localDate]: { ...set, pendingHelp: help === "independent" ? undefined : help } };
  if (mode === "independent") return next;
  const helpRequests = [...(p.stars.helpRequests ?? [])];
  helpRequests.push({ after: p.history.length, activityId, contentVersion: 1, localDate: day, assistance: mode,
    ...(question ? { question, questionSetId } : {}),
    ...(puzzle ? { puzzle: { day: puzzle.set.localDate, position: puzzle.position } } : {}) });
  return { ...next, stars: { ...p.stars, helpRequests } };
}
export function introduce(state: LearningState, id: string, introduced: Kind[]) {
  return updateProfile(state, id, p => ({ ...p, introduced: [...new Set([...p.introduced, ...introduced])] }));
}
function hash(text: string) {
  let n = 0;
  for (const c of text) n = (Math.imul(31, n) + c.charCodeAt(0)) >>> 0;
  return n;
}
export function adventurePlanFor(profile: Learner, today: string): AdventurePlan {
  // Keep the existing discovery order and playable fallback pool.
  const nextKind = dailyKinds.find(k => !profile.introduced.includes(k)) ?? null;
  const available = dailyCatalog.filter(m => profile.introduced.includes(m.kind) || m.kind === nextKind);
  const score = (id: string) => {
    // Daily historically saw two rows per solve and no illegal moves. Leave unclassified rows untouched.
    const events = profile.history.filter(e => e.activityId === id && e.localDate <= today && e.diagnostic !== "illegal-move");
    const exposures = events.length + events.filter(e => e.diagnostic === "solved").length;
    const recent = events.slice(events.findLastIndex(e => e.outcome === "completed") + 1).slice(-3);
    const unfinished = recent.filter(e => e.outcome === "practice").length;
    return exposures * 10 + unfinished * 100 + (hash(`${profile.id}:${today}:${id}`) % 10);
  };
  const ordered = available.toSorted((a, b) => score(a.id) - score(b.id) || a.id.localeCompare(b.id));
  const discover = nextKind ? ordered.find(m => m.kind === nextKind) : undefined;
  const chosen = discover ? [discover, ...ordered.filter(m => m.id !== discover.id)] : ordered;
  if (!chosen.length) throw new Error("No activities are available.");
  const size = profile.settings.sessionLength;
  const { steps: [first, second, third], familiarWarmUp, dueReview } = adaptiveDailyBoards(profile, today, `outing:${today}:${profile.id}`);
  const review = first.purpose === "reinforcement" ? first.activityId :
    (second.purpose === "detective" || second.purpose === "try-again") && isShortPuzzle(second.activityId) ? second.activityId : dueReview;
  // The outing uses the shared mission player, not a separate puzzle set or bonus.
  const finish = third.purpose === "transfer" && isShortPuzzle(third.activityId) ? third.activityId : undefined;
  const stops: { id: string; role: OutingRole }[] = [];
  if (review && isShortPuzzle(review) || finish) {
    const used = new Set<string>();
    function add(id: string | undefined, role: OutingRole) {
      if (!id || used.has(id)) return;
      used.add(id);
      stops.push({ id, role });
    }
    const isSpare = (m: Mission) => m.id !== review && m.id !== discover?.id && m.id !== finish && isShortPuzzle(m.id);
    add(familiarWarmUp && familiarWarmUp !== review ? familiarWarmUp : chosen.find(isSpare)?.id, "warm-up");
    add(review && isShortPuzzle(review) ? review : undefined, first.purpose === "reinforcement" ? "guided" : "revisit");
    add(discover?.id, "learn");
    for (const mission of chosen) {
      if (stops.length >= size - 1) break;
      if (isSpare(mission)) add(mission.id, stops.some(stop => stop.role === "learn") ? "practice" : "learn");
    }
    add(finish ?? chosen.find(m => !used.has(m.id) && isSpare(m))?.id, "puzzle");
  }
  if (stops.length !== size) {
    return {
      missionIds: Array.from({ length: size }, (_, i) => chosen[i % chosen.length].id),
      roles: Array.from({ length: size }, (_, i) => i === size - 1 ? "puzzle" :
        i === 0 ? discover ? "learn" : "warm-up" : "practice"),
      introducedKind: nextKind,
    };
  }
  return { missionIds: stops.map(stop => stop.id), roles: stops.map(stop => stop.role), introducedKind: nextKind };
}

export function ensureAdventure(state: LearningState, id: string, today = localDate(), supply?: SupplyQuestion): LearningState {
  return updateProfile(state, id, profile => {
    const existing = profile.adventure;
    if (existing && (existing.cursor < existing.missionIds.length || existing.localDate === today)) return profile;
    const plan = adventurePlanFor(profile, today);
    const kind = plan.introducedKind;
    const { questions } = pinQuestions(plan.missionIds, supply);
    return { ...profile, introduced: kind ? [...profile.introduced, kind] : profile.introduced,
      adventure: { ...plan, ...(questions ? { questions, openedAfter: profile.history.length } : {}),
        id: crypto.randomUUID(), localDate: today, cursor: 0 } };
  });
}
export function ensureDailyPuzzles(state: LearningState, id: string, today = localDate(), sessionId?: string, supply?: SupplyQuestion): LearningState {
  return updateProfile(state, id, profile => {
    if (profile.settings.paused) throw new Error("This explorer is paused in grown-up settings.");
    const saved = profile.puzzles ?? {};
    const set = dailyPuzzleSetFor(profile, saved, today, sessionId);
    return saved[set.localDate] === set ? profile : {
      ...profile, puzzles: { ...saved, [set.localDate]: { ...set, openedAfter: profile.history.length,
        ...pinQuestions(set.steps.map(step => step.activityId), supply) } },
    };
  });
}
export function beginPractice(state: LearningState, id: string, activityIds: string[], supply?: SupplyQuestion) {
  return updateProfile(state, id, p => {
    if (p.settings.paused) throw new Error("This explorer is paused in grown-up settings.");
    return { ...p, practice: practiceCheckpoint.parse({ id: crypto.randomUUID(), activityIds, completedEventIds: [],
      ...pinQuestions(activityIds, supply) }) };
  });
}
export function replayPractice(state: LearningState, id: string, setId: string, cursor?: number) {
  return updateProfile(state, id, p => {
    const set = p.practice;
    if (p.settings.paused || !set?.questions || set.id !== setId || set.completedEventIds.length !== set.activityIds.length ||
        set.replayCursor !== cursor) throw new Error("This Practice replay has changed. Return to Practice.");
    const next = cursor === undefined ? 0 : cursor + 1;
    return { ...p, practice: { ...set, replayCursor: next < set.activityIds.length ? next : undefined } };
  });
}
export function beginStandalone(state: LearningState, id: string, activityId: string, supply: SupplyQuestion) {
  return updateProfile(state, id, p => {
    if (p.settings.paused) throw new Error("This explorer is paused in grown-up settings.");
    if (p.standaloneQuestions?.some(ref => ref.activityId === activityId)) return p;
    const { questions } = pinQuestions([activityId], supply);
    if (!questions) return p;
    return { ...p, standaloneQuestions: [...(p.standaloneQuestions ?? []), ...questions] };
  });
}
type QuestionContext = {
  question?: PracticeQuestionRef; standalone?: boolean; adventureId?: string; visionRoundId?: string;
};
export type RecordInput = QuestionContext & {
  id: string; activityId: string; sessionId: string; assistance: Assistance; outcome: "completed" | PracticeDiagnostic;
  mastersMove?: string;
  now?: Date; visionMode?: "round" | "parent"; journeyPosition?: number;
  starEvidence?: LearningEvent["starEvidence"];
  puzzle?: PuzzleProvenance;
  puzzleResetId?: string;
  practice?: PracticeTurn;
};
// A Date retains its instant, not the timezone in which the attempt was made.
// Players keep the original Date across retries, even when rebuilding the input.
type AttemptTime = Pick<LearningEvent, "timestamp" | "localDate" | "timezoneOffset">;
const attemptTimes = new WeakMap<Date | RecordInput, Map<string, AttemptTime>>();
// Freeze the original candidate, but never substitute a different miss on retry.
const automaticRecall = new WeakMap<AttemptTime, string | undefined>();
function attemptTime(profileId: string, input: RecordInput): AttemptTime {
  const key = input.now ?? input;
  const attempts = attemptTimes.get(key) ?? new Map<string, AttemptTime>();
  const identity = JSON.stringify([profileId, input.id]);
  const captured = attempts.get(identity);
  if (captured) return captured;
  const now = input.now ?? new Date();
  const time = { timestamp: now.toISOString(), localDate: localDate(now), timezoneOffset: now.getTimezoneOffset() };
  attempts.set(identity, time);
  attemptTimes.set(key, attempts);
  return time;
}
export function recordEvent(state: LearningState, profileId: string, input: RecordInput): LearningState {
  return applyEvent(state, profileId, input, attemptTime(profileId, input));
}
function isDuplicateAttempt(profile: Learner, input: RecordInput, source: "recordEvent" | "saveEvent") {
  const prior = profile.history.find(e => e.id === input.id);
  if (!prior) return false;
  if (!sameQuestion(prior.question, input.question)) throw new Error("This question attempt ID is already in use.");
  if (prior.mastersMove !== input.mastersMove) throw new Error("This move ID is already in use.");
  const sameAttempt = prior.activityId === input.activityId && prior.sessionId === input.sessionId &&
    prior.diagnostic === (input.outcome === "completed" ? "solved" : input.outcome);
  if ((prior.practiceSetId || input.practice) && (prior.practiceSetId !== input.practice?.id || !sameAttempt)) {
    throw new Error("This Practice attempt ID is already in use.");
  }
  if ((prior.puzzle || input.puzzle) && (prior.puzzle?.day !== input.puzzle?.day ||
    prior.puzzle?.position !== input.puzzle?.position || !sameAttempt)) {
    throw new Error("This Daily Puzzles attempt ID is already in use.");
  }
  // Legacy replays ignore ordinary IDs, but a durable receipt must identify the submitted action.
  if (source === "saveEvent") {
    const evidence = input.starEvidence === undefined ? undefined : starEvidenceSchema.parse(input.starEvidence);
    if (!sameAttempt || prior.journeyPosition !== input.journeyPosition ||
        prior.starEvidence?.recallOf !== evidence?.recallOf ||
        prior.starEvidence?.dailySet?.day !== evidence?.dailySet?.day ||
        prior.starEvidence?.dailySet?.position !== evidence?.dailySet?.position) {
      throw new Error("This attempt ID is already in use.");
    }
  }
  return true;
}
function attemptAssistance(profile: Learner, mission: Mission, input: RecordInput, day: string) {
  if (isGuided(mission)) return "demonstrated";
  // A different seed is not a new opportunity for independent credit on a helped board today.
  let prior: Assistance = "independent";
  for (const event of profile.history) {
    if ((input.question || event.question) && event.activityId === mission.id && event.localDate === day) {
      prior = strongestHelp(prior, event.assistance);
    }
  }
  const setId = input.practice?.id ?? input.puzzle?.day ?? input.visionRoundId ?? input.adventureId;
  return strongestHelp(input.assistance, prior, requestedHelp(profile, mission.id, input.question, setId),
    profile.pendingHelp[mission.id], input.puzzle && profile.puzzles?.[input.puzzle.day]?.pendingHelp);
}
function applyEvent(state: LearningState, profileId: string, input: RecordInput, time: AttemptTime): LearningState {
  const mission = questionMission(input.activityId, input.question);
  return updateProfile(state, profileId, p => {
    if (isDuplicateAttempt(p, input, "recordEvent")) return p;
    if (p.settings.paused) throw new Error("This explorer is paused in grown-up settings.");
    checkTurnQuestion(p, mission.id, input);
    if (input.practice && (input.practice.replay || !isCurrentPracticeTurn(p.practice, input.practice, mission.id) ||
      input.puzzle || input.adventureId || input.journeyPosition !== undefined || input.visionRoundId || input.visionMode)) {
      throw new Error("This Practice set has changed. Return to Practice.");
    }
    if (input.outcome !== "completed" && !supportsPractice(mission, input.outcome)) throw new Error("Invalid attempt diagnostic.");
    if (mission.kind === "masters") {
      checkMastersMove(mission, mastersStart(p.history, mission.id), mastersMove.parse(input.mastersMove), input.outcome);
    } else if (input.mastersMove !== undefined) throw new Error("Unexpected Puzzle Masters move.");
    if (input.starEvidence?.dailySet && input.adventureId) throw new Error("Daily adventure is not a daily puzzle set.");
    if (input.adventureId && (p.adventure?.id !== input.adventureId || p.adventure.missionIds[p.adventure.cursor] !== mission.id ||
        input.question && input.sessionId !== input.adventureId)) throw new Error("This adventure has changed. Return to Today.");
    const activityHelp = p.pendingHelp[mission.id];
    const effectiveHelp = attemptAssistance(p, mission, input, time.localDate);
    let updatedPuzzles = p.puzzles;
    if (input.puzzle) {
      const { day, position } = puzzleProvenanceSchema.parse(input.puzzle);
      const set = currentPuzzle(p, mission.id, input.puzzle, input.puzzleResetId);
      if (input.adventureId ||
        input.journeyPosition !== undefined || input.visionRoundId || input.visionMode || input.sessionId === p.adventure?.id) {
        throw new Error("This set has changed. Return to Daily Puzzles.");
      }
      if (input.outcome === "completed") {
        const cursor: DailyPuzzleSet["cursor"] = position === 0 ? 1 : position === 1 ? 2 : 3;
        updatedPuzzles = { ...p.puzzles, [day]: { ...set, pendingHelp: undefined, cursor, solvedEventIds: [...set.solvedEventIds, input.id] } };
      } else if (effectiveHelp !== "independent") {
        updatedPuzzles = { ...p.puzzles, [day]: { ...set, pendingHelp: effectiveHelp } };
      }
    } else if (input.outcome === "completed" && activityHelp && activityHelp !== "independent") {
      // Older saves can have only activity-wide help, which this solve is about to clear.
      const set = savedPuzzleSetFor(p.puzzles, time.localDate);
      if (set && set.cursor !== 3 && set.steps[set.cursor].activityId === mission.id) {
        const pendingHelp = strongestHelp(activityHelp, set.pendingHelp);
        if (pendingHelp !== "independent") updatedPuzzles = { ...p.puzzles, [set.localDate]: { ...set, pendingHelp } };
      }
    }
    if (input.journeyPosition !== undefined) {
      const stop = stopsFor(p.journey)[input.journeyPosition];
      const journeyStopMatches = stop && (isVisionJourneyStop(stop)
        ? isVision(mission.id) && p.vision.round &&
          p.vision.round.cursor === visionRoundSize - 1 && visionRoundIds(p.vision.round.index)[p.vision.round.cursor] === mission.id
        : stop.id === mission.id);
      if (input.outcome !== "completed" || p.journey.cursor !== input.journeyPosition || !journeyStopMatches) {
        throw new Error("This journey has changed. Return to the journey map.");
      }
    }
    const round = p.vision.round;
    const parentVision = isParentVision(mission.id);
    if (parentVision
      ? input.visionMode !== "parent" || !!input.visionRoundId
      : isVision(mission.id) !== !!input.visionRoundId || input.visionMode === "parent" ||
        input.visionRoundId && (!round || round.id !== input.visionRoundId || visionRoundIds(round.index)[round.cursor] !== mission.id)) {
      throw new Error("This vision round has changed. Return to Vision practice.");
    }
    const pendingHelp = { ...p.pendingHelp };
    if (input.outcome === "completed") delete pendingHelp[mission.id];
    else pendingHelp[mission.id] = effectiveHelp;
    const event: LearningEvent = { id: input.id, activityId: mission.id, contentVersion: 1, title: mission.title,
      ...(input.question ? { question: input.question } : {}),
      skills: missionSkills(mission), ...time,
      sessionId: input.sessionId, assistance: effectiveHelp, mode: "digital",
      outcome: input.outcome === "completed" ? "completed" : "practice",
      diagnostic: input.outcome === "completed" ? "solved" : input.outcome,
      ...(input.mastersMove ? { mastersMove: input.mastersMove } : {}),
      ...(input.starEvidence ? { starEvidence: starEvidenceSchema.parse(input.starEvidence) } : {}),
      ...(input.adventureId ? { dailyAdventure: true } : {}),
      ...(input.puzzle ? { puzzle: input.puzzle } : {}),
      ...(input.practice ? { practiceSetId: input.practice.id } : {}),
      ...(input.outcome === "completed" && input.journeyPosition !== undefined
        ? { journeyPosition: input.journeyPosition, journeyRun: p.journey.run } : {}),
      ...(input.visionRoundId ? { vision: { roundId: input.visionRoundId, orientation: p.vision.orientation, mode: "round" as const } }
        : parentVision ? { vision: { orientation: p.vision.orientation, mode: "parent" as const } } : {}) };
    const introducesKind = !input.puzzle && !isVision(mission.id) && mission.kind !== "vision-lab" &&
      (input.outcome !== "illegal-move" || mission.kind === "notation");
    const next = awards({ ...p, pendingHelp, history: [...p.history, event], ...(updatedPuzzles ? { puzzles: updatedPuzzles } : {}),
      ...(input.standalone && input.question && input.outcome === "completed"
        ? { standaloneQuestions: p.standaloneQuestions?.length === 1 ? undefined : p.standaloneQuestions?.filter(ref => ref.activityId !== mission.id) } : {}),
      introduced: introducesKind ? [...new Set([...p.introduced, mission.kind])] : p.introduced,
      completed: input.outcome === "completed" && !Object.hasOwn(p.completed, mission.id) ? { ...p.completed, [mission.id]: effectiveHelp } : p.completed,
      ...(input.practice && input.outcome === "completed" && p.practice
        ? { practice: { ...p.practice, completedEventIds: [...p.practice.completedEventIds, event.id] } } : {}),
      adventure: input.adventureId && input.outcome === "completed" && p.adventure ? { ...p.adventure, cursor: p.adventure.cursor + 1 } : p.adventure,
      journey: input.journeyPosition !== undefined && input.outcome === "completed"
        ? { ...p.journey, cursor: p.journey.cursor + 1, outingProgress: Math.min(p.journey.outingProgress + 1, 5) }
        : p.journey,
      vision: input.visionRoundId && input.outcome === "completed" && round ? { ...p.vision, round: { ...round, cursor: round.cursor + 1 } } : p.vision,
    }, event.timestamp);
    const recorded = { ...next, stars: { ...next.stars, awards: earnedStars(next) } };
    // Save assistance atomically before feedback can reveal an answer.
    const revealsClue = mission.kind === "strategy" && input.outcome === "wrong-answer" ||
      mission.kind === "masters" && (input.outcome === "illegal-move" || input.outcome === "wrong-answer");
    return revealsClue && effectiveHelp === "independent"
      ? withRetainedHelp(recorded, mission.id, "hinted", time.localDate, undefined, input.question, input.practice?.id ?? input.adventureId)
      : recorded;
  });
}
function upgradePrizeReceipts(input: unknown): LearningState {
  const saved = legacyPrizeStateSchema.parse(input);
  return validateParsedState({ ...saved, profiles: saved.profiles.map(p => {
    const profile: Learner = { ...p, viewedPrizeIds: p.viewedPrizeIds ?? [] };
    // Missing is a pre-feature save. An explicit empty list must keep genuine surprises pending.
    if (p.viewedPrizeIds === undefined) profile.viewedPrizeIds = celebrationsFor(profile).dailyPrizes.map(prize => prize.id);
    return profile;
  }) });
}
function upgradeStars(input: unknown): LearningState {
  const old = previousV6StateSchema.parse(input);
  if (old.profiles.some(p => p.practice?.questions || p.adventure?.questions || p.vision.round?.questions ||
      Object.values(p.puzzles ?? {}).some(set => set.questions))) throw new Error("Unexpected questions in a legacy save.");
  return upgradePrizeReceipts({ ...old, version: 7, profiles: old.profiles.map(p => ({
    ...p,
    ...(p.puzzles ? { puzzles: Object.fromEntries(Object.entries(p.puzzles).map(([day, set]) => [
      day, set.openedAfter === undefined && set.cursor === 0 && !p.history.some(event => event.puzzle?.day === day)
        ? { ...set, openedAfter: p.history.length } : set,
    ])) } : {}),
    stars: emptyStars(p.history.length),
  })) });
}
export function migrate(input: unknown): LearningState {
  if (input === undefined) return emptyState();
  if (typeof input === "object" && input !== null && "version" in input && input.version === 6) return upgradeStars(input);
  if (typeof input === "object" && input !== null && "version" in input && input.version === 1) {
    const old = z.strictObject({
      version: z.literal(1), activeId: z.string().nullable(),
      profiles: z.array(z.strictObject({ id: z.string(), name: z.string(), avatar: z.string(), completed: z.record(z.string(), assistance) })),
    }).parse(input);
    // Legacy completions have no timestamps or sessions. Preserve keepsakes, never invent mastery/calendar evidence.
    return upgradeStars({ version: 6, revision: 0, activeId: old.activeId, profiles: old.profiles.map(p => ({
      ...p, pendingHelp: {}, history: [], badges: [], milestones: [], introduced: [...new Set(Object.keys(p.completed).map(id => missionById(id).kind))],
      adventure: null, vision: emptyVision(), notationStage: "basics", journey: initialJourney(p), settings: { paused: false, sessionLength: 4 },
    })) });
  }
  if (typeof input === "object" && input !== null && "version" in input && (input.version === 4 || input.version === 5)) {
    const old = input.version === 4 ? previousV4StateSchema.parse(input) : previousV5StateSchema.parse(input);
    return upgradeStars({ ...old, version: 6, profiles: old.profiles.map(p => ({
      ...p, journey: { ...p.journey, classicThroughRun: p.journey.run },
    })) });
  }
  if (typeof input === "object" && input !== null && "version" in input && input.version === 3) {
    const old = previousV3StateSchema.parse(input);
    return upgradeStars({ ...old, version: 6, profiles: old.profiles.map(p => ({ ...p, journey: initialJourney(p) })) });
  }
  if (typeof input === "object" && input !== null && "version" in input && input.version === 2) {
    const old = previousStateSchema.parse(input);
    return upgradeStars({ ...old, version: 6, profiles: old.profiles.map(p => ({
      ...p, vision: emptyVision(), notationStage: "basics", journey: initialJourney(p),
    })) });
  }
  return upgradePrizeReceipts(input);
}
export const BACKUP_MAX_BYTES = 10_000_000;
function checkBackupSize(text: string) {
  if (new TextEncoder().encode(text).byteLength > BACKUP_MAX_BYTES) throw new Error("Backup exceeds the 10 MB limit.");
}
export function exportBackup(state: LearningState): string {
  const text = JSON.stringify({ format: "squarelark-backup", version: 1, state: validateState(state) }, null, 2);
  checkBackupSize(text);
  return text;
}
export function importBackup(text: string, revision: number): LearningState {
  checkBackupSize(text);
  const envelope = z.strictObject({ format: z.literal("squarelark-backup"), version: z.literal(1), state: z.unknown() }).parse(JSON.parse(text));
  return { ...migrate(envelope.state), revision };
}
function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open("squarelark", 1);
    request.onupgradeneeded = () => request.result.createObjectStore("progress");
    request.onerror = () => reject(request.error);
    request.onblocked = () => reject(new Error("Close other Squarelark tabs and reload."));
    request.onsuccess = () => { const db = request.result; db.onversionchange = () => db.close(); resolve(db); };
  });
}
export async function loadLearning(): Promise<LearningState> {
  const db = await openDatabase();
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction("progress", "readonly"), request = tx.objectStore("progress").get("local");
      tx.oncomplete = () => { try { resolve(migrate(request.result)); } catch (error) { reject(error); } };
      tx.onabort = () => reject(tx.error ?? new Error("Cannot read local progress."));
    });
  } finally { db.close(); }
}
export async function saveLearning(next: LearningState, { replaceProfiles = false, temporary = false } = {}): Promise<LearningState> {
  const replacement = replaceProfiles ? { ...next, profiles: next.profiles.map(p => ({
    ...p, journey: { ...p.journey, resetId: crypto.randomUUID() },
  })) } : next;
  if (temporary) return { ...replacement, revision: replacement.revision + 1 };
  const validated = validateState(replacement);
  return commitLearning(validated.revision, () => validated);
}

async function commitLearning(revision: number, prepare: (current: LearningState) => LearningState): Promise<LearningState> {
  const db = await openDatabase();
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction("progress", "readwrite"), store = tx.objectStore("progress");
      const read = store.get("local");
      let failure: unknown;
      let saved: LearningState;
      read.onsuccess = () => {
        try {
          const current = migrate(read.result);
          if (current.revision !== revision) throw new Error("Another tab changed these explorers. Reload before saving to avoid overwriting their progress.");
          const next = prepare(current);
          if (next === current) {
            saved = current;
            return;
          }
          saved = { ...next, revision: revision + 1 };
          store.put(saved, "local");
        } catch (error) { failure = error; tx.abort(); }
      };
      tx.oncomplete = () => resolve(saved);
      tx.onabort = () => reject(failure ?? tx.error ?? new Error("Could not save progress. Storage may be full or unavailable."));
    });
  } finally { db.close(); }
}

export async function saveEvent(state: LearningState, profileId: string, input: RecordInput, { earnRecall = false } = {}) {
  const time = attemptTime(profileId, input);
  const attempt = structuredClone(input);
  const caller = state.profiles.find(p => p.id === profileId);
  if (!caller) throw new Error("Explorer no longer exists.");
  const claimed = caller.history.find(e => e.id === attempt.id);
  const inferRecall = earnRecall && attempt.outcome === "completed" && !attempt.starEvidence?.recallOf;
  const currentRecall = (profile: Learner) => recallEvidenceFor(profile, {
    activityId: attempt.activityId, contentVersion: 1, localDate: time.localDate, sessionId: attempt.sessionId,
    diagnostic: "solved", assistance: attemptAssistance(profile, questionMission(attempt.activityId, attempt.question), attempt, time.localDate),
  });
  if (inferRecall) {
    if (!automaticRecall.has(time)) {
      automaticRecall.set(time, claimed ? claimed.starEvidence?.recallOf : currentRecall(caller));
    }
  }
  let newAwards: ReturnType<typeof awardDetails> = [];
  const saved = await commitLearning(state.revision, current => {
    const index = current.profiles.findIndex(p => p.id === profileId);
    if (index < 0) throw new Error("Explorer no longer exists.");
    const profile = current.profiles[index];
    const recallOf = inferRecall ? automaticRecall.get(time) : undefined;
    if (recallOf) {
      const prior = profile.history.find(e => e.id === attempt.id);
      // Check the proof at commit time, or honor the result of its earlier commit.
      if (prior ? prior.starEvidence?.recallOf : currentRecall(profile) === recallOf) {
        attempt.starEvidence = { ...attempt.starEvidence, recallOf };
      }
    }
    if (isDuplicateAttempt(profile, attempt, "saveEvent")) return current;
    if (claimed) throw new Error("This attempt was not saved. Reload before retrying.");
    const next = validateState(applyEvent(current, profileId, attempt, time));
    newAwards = awardDetails(next.profiles[index], profile.stars.awards.length);
    return next;
  });
  return { state: saved, newAwards };
}

// Use the reset ID captured when the prize was shown, not the latest profile's reset ID.
export async function savePrizeViewed(state: LearningState, profileId: string, prizeId: string, resetId: string | undefined) {
  return commitLearning(state.revision, current => {
    const profile = current.profiles.find(p => p.id === profileId);
    if (!profile) throw new Error("Explorer no longer exists.");
    if (profile.journey.resetId !== resetId) throw new Error("This explorer's progress has changed. Reopen Treasure.");
    const viewed = profile.viewedPrizeIds;
    if (viewed.includes(prizeId)) return current;
    if (!celebrationsFor(profile).dailyPrizes.some(prize => prize.id === prizeId)) {
      throw new Error("This daily prize has not been earned by this explorer.");
    }
    return updateProfile(current, profileId, p => ({ ...p, viewedPrizeIds: [...viewed, prizeId] }));
  });
}
