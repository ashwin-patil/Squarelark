import { z } from "zod";
import { dailyCatalog, dailyKinds, isGuided, isParentVision, isVision, kinds, missionById, missionSkills, skills, visionRoundIds, visionRoundSize, type Kind, type Mission, type SkillId } from "./engine";
import { orientations, type Orientation } from "./game";
import { notationStages, notationTopic, type NotationStage } from "./notation";
import { classicPositionFor, classicStops, isVisionJourneyStop, stopsFor } from "./journey";
import { dailyPuzzlesSchema, dailyPuzzleSetFor, puzzleProvenanceSchema, savedPuzzleSetFor, validateDailyPuzzles, type DailyPuzzleSet, type PuzzleProvenance } from "./dailyPuzzles";
import { isCurrentPracticeTurn, practiceCheckpoint, type PracticeTurn } from "./practice";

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
const previousDiagnosticEventSchema = previousEventSchema.extend({ diagnostic: diagnostic.optional() });
const currentEventSchema = previousDiagnosticEventSchema.extend({
  puzzle: puzzleProvenanceSchema.optional(), practiceSetId: z.uuid().optional(),
});
const badgeSchema = z.strictObject({ id: z.string(), evidence: z.array(z.string()).min(3), awardedAt: z.string().datetime() });
const adventureSchema = z.strictObject({
  id: z.string().min(1), localDate: dateKey, missionIds: z.array(z.string()).min(4).max(5),
  cursor: z.number().int().min(0), introducedKind: z.enum(kinds as [Kind, ...Kind[]]).nullable(),
});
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
  round: z.strictObject({ id: z.string().min(1), index: z.number().int().nonnegative(), cursor: z.number().int().min(0).max(visionRoundSize) }).nullable(),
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
const previousV5ProfileSchema = previousV4ProfileSchema.extend({ history: z.array(previousDiagnosticEventSchema) });
const previousV5StateSchema = previousV4StateSchema.extend({
  version: z.literal(5), profiles: z.array(previousV5ProfileSchema),
});
const profileSchema = previousV5ProfileSchema.extend({
  history: z.array(currentEventSchema),
  practice: practiceCheckpoint.optional(),
  puzzles: dailyPuzzlesSchema.optional(),
  journey: journeySchema.extend({
    classicThroughRun: z.number().int().nonnegative().optional(),
    resetId: z.uuid().optional(),
  }),
});
const stateSchema = previousV5StateSchema.extend({
  version: z.literal(6), profiles: z.array(profileSchema),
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
export type LearningEvent = z.infer<typeof currentEventSchema>;
export type LearningState = z.infer<typeof stateSchema>;
function supportsPractice(mission: Mission, value: PracticeDiagnostic) {
  switch (mission.kind) {
    case "piece": case "coordinate": case "danger": return value === "wrong-answer";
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
export const emptyState = (): LearningState => ({ version: 6, revision: 0, activeId: null, profiles: [] });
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
export function validateState(input: unknown): LearningState {
  const state = stateSchema.parse(input);
  const unique = (values: string[]) => new Set(values).size === values.length;
  if (!unique(state.profiles.map(p => p.id)) || (state.activeId !== null && !state.profiles.some(p => p.id === state.activeId))) throw new Error("Invalid profile references.");
  for (const p of state.profiles) {
    if (!unique(p.history.map(e => e.id)) || !unique(p.badges.map(b => b.id)) || !unique(p.introduced) || !unique(p.milestones)) throw new Error("Duplicate learning evidence.");
    for (const id of Object.keys(p.completed)) missionById(id);
    for (const id of Object.keys(p.pendingHelp)) missionById(id);
    for (const e of p.history) {
      const mission = missionById(e.activityId);
      if (e.practiceSetId && (e.journeyPosition !== undefined || e.vision)) throw new Error("Mixed Practice evidence.");
      if (e.puzzle && e.practiceSetId) throw new Error("An attempt cannot belong to both Daily Puzzles and Practice.");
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
    for (const badge of p.badges) {
      const evidence = qualifyingEvidence(p, badge.id, true).filter(e => badge.evidence.includes(e.id));
      if (!skills.some(s => s.id === badge.id) || !unique(badge.evidence) || evidence.length !== badge.evidence.length || !evidenceReady(evidence, badge.id)) throw new Error("Broken badge evidence.");
    }
    const totals = practice(p);
    for (const id of p.milestones) {
      const rule = milestoneRules.find(m => m.id === id);
      if (!rule || totals[rule.unit] < rule.count) throw new Error("Invalid practice milestone.");
    }
    if (p.adventure) {
      if (p.adventure.cursor > p.adventure.missionIds.length) throw new Error("Invalid adventure cursor.");
      for (const id of p.adventure.missionIds) missionById(id);
      for (const id of p.adventure.missionIds.slice(0, p.adventure.cursor)) {
        if (!p.history.some(e => !e.puzzle && e.sessionId === p.adventure!.id && e.activityId === id && e.outcome === "completed")) throw new Error("Adventure cursor has no completion evidence.");
      }
    }
    if (p.practice) {
      const { id, activityIds, completedEventIds } = p.practice;
      const evidence = p.history.filter(event => event.practiceSetId === id && event.outcome === "completed");
      if (evidence.length !== completedEventIds.length ||
        evidence.some((event, i) => event.id !== completedEventIds[i] || event.activityId !== activityIds[i])) {
        throw new Error("Practice checkpoint has no matching completion evidence.");
      }
    }
    validateJourney(p);
    validateDailyPuzzles(p);
    const round = p.vision.round;
    if (round) {
      const finished = p.history.filter(e => e.vision?.roundId === round.id && e.outcome === "completed").map(e => e.activityId);
      if (finished.length !== round.cursor || visionRoundIds(round.index).slice(0, round.cursor).some((id, i) => finished[i] !== id)) {
        throw new Error("Vision round cursor has no matching completion evidence.");
      }
    }
  }
  return state;
}
export function createProfile(state: LearningState, name: string, avatar: string): LearningState {
  const profile: Learner = { id: crypto.randomUUID(), name: name.trim().slice(0, 24) || `Explorer ${state.profiles.length + 1}`,
    avatar: z.enum(["owl", "fox", "frog"]).parse(avatar), completed: {}, pendingHelp: {}, history: [], introduced: [], badges: [], milestones: [],
    adventure: null, vision: emptyVision(), notationStage: "basics", journey: emptyJourney(), settings: { paused: false, sessionLength: 4 } };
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
    adventure: null, practice: undefined, puzzles: undefined, vision: { ...p.vision, round: null },
    journey: { ...emptyJourney(), resetId: crypto.randomUUID() } }));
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
export function beginVision(state: LearningState, id: string): LearningState {
  return updateProfile(state, id, p => {
    if (p.settings.paused) throw new Error("This explorer is paused in grown-up settings.");
    const previous = p.vision.round;
    if (previous && previous.cursor < visionRoundSize) return p;
    return { ...p, vision: { ...p.vision, round: { id: crypto.randomUUID(), index: previous ? previous.index + 1 : 0, cursor: 0 } } };
  });
}
const helpRank: Assistance[] = ["independent", "hinted", "demonstrated"];
const strongestHelp = (...modes: (Assistance | undefined)[]) =>
  helpRank[Math.max(0, ...modes.map(mode => helpRank.indexOf(mode ?? "independent")))];

export function puzzleHelp(profile: Learner, activityId: string, puzzle: PuzzleProvenance) {
  const set = profile.puzzles?.[puzzle.day];
  return strongestHelp(profile.pendingHelp[activityId],
    set?.cursor === puzzle.position ? set.pendingHelp : undefined);
}

function currentPuzzle(profile: Learner, activityId: string, { day, position }: PuzzleProvenance, resetId?: string) {
  const set = profile.puzzles?.[day];
  if (resetId !== profile.journey.resetId || set?.cursor !== position || set.steps[position].activityId !== activityId) {
    throw new Error("This set has changed. Return to Daily Puzzles.");
  }
  return set;
}

export function retainHelp(state: LearningState, id: string, activityId: string, mode: Assistance,
  turn?: PracticeTurn | (PuzzleProvenance & { resetId?: string })) {
  missionById(activityId);
  return updateProfile(state, id, p => {
    if (p.settings.paused) throw new Error("This explorer is paused in grown-up settings.");
    if (turn && !("day" in turn) && !isCurrentPracticeTurn(p.practice, turn, activityId)) {
      throw new Error("This Practice set has changed. Return to Practice.");
    }
    const puzzle = turn && "day" in turn ? turn : undefined;
    const help = strongestHelp(p.pendingHelp[activityId], mode);
    if (!puzzle) return { ...p, pendingHelp: { ...p.pendingHelp, [activityId]: help } };
    const set = currentPuzzle(p, activityId, puzzle, puzzle.resetId);
    const pinnedHelp = strongestHelp(help, set.pendingHelp);
    return { ...p, pendingHelp: { ...p.pendingHelp, [activityId]: pinnedHelp },
      puzzles: { ...p.puzzles, [puzzle.day]: { ...set, pendingHelp: pinnedHelp === "independent" ? undefined : pinnedHelp } } };
  });
}
export function introduce(state: LearningState, id: string, introduced: Kind[]) {
  return updateProfile(state, id, p => ({ ...p, introduced: [...new Set([...p.introduced, ...introduced])] }));
}
function hash(text: string) {
  let n = 0;
  for (const c of text) n = (Math.imul(31, n) + c.charCodeAt(0)) >>> 0;
  return n;
}
export function ensureAdventure(state: LearningState, id: string, today = localDate()): LearningState {
  return updateProfile(state, id, profile => {
    const existing = profile.adventure;
    if (existing && (existing.cursor < existing.missionIds.length || existing.localDate === today)) return profile;
    // Coordinates never gate visual movement; the first discovery is pieces, then board, then movement.
    const nextKind = dailyKinds.find(k => !profile.introduced.includes(k)) ?? null;
    const available = dailyCatalog.filter(m => profile.introduced.includes(m.kind) || m.kind === nextKind);
    const score = (id: string) => {
      // Daily historically saw two rows per solve and no illegal moves. Leave unclassified rows untouched.
      const events = profile.history.filter(e => e.activityId === id && e.diagnostic !== "illegal-move");
      const exposures = events.length + events.filter(e => e.diagnostic === "solved").length;
      const recent = events.slice(events.findLastIndex(e => e.outcome === "completed") + 1).slice(-3);
      const unfinished = recent.filter(e => e.outcome === "practice").length;
      return exposures * 10 + unfinished * 100 + (hash(`${profile.id}:${today}:${id}`) % 10);
    };
    const ordered = available.toSorted((a, b) => score(a.id) - score(b.id) || a.id.localeCompare(b.id));
    const discover = nextKind ? ordered.find(m => m.kind === nextKind) : null;
    const chosen = discover ? [discover, ...ordered.filter(m => m.id !== discover.id)] : ordered;
    if (!chosen.length) throw new Error("No activities are available.");
    const missionIds = Array.from({ length: profile.settings.sessionLength }, (_, i) => chosen[i % chosen.length].id);
    return { ...profile, introduced: nextKind ? [...profile.introduced, nextKind] : profile.introduced,
      adventure: { id: crypto.randomUUID(), localDate: today, missionIds, cursor: 0, introducedKind: nextKind } };
  });
}
export function ensureDailyPuzzles(state: LearningState, id: string, today = localDate(), sessionId?: string): LearningState {
  return updateProfile(state, id, profile => {
    if (profile.settings.paused) throw new Error("This explorer is paused in grown-up settings.");
    const saved = profile.puzzles ?? {};
    const set = dailyPuzzleSetFor(profile, saved, today, sessionId);
    return saved[set.localDate] === set ? profile : { ...profile, puzzles: { ...saved, [set.localDate]: set } };
  });
}
export function beginPractice(state: LearningState, id: string, activityIds: string[]) {
  return updateProfile(state, id, p => {
    if (p.settings.paused) throw new Error("This explorer is paused in grown-up settings.");
    return { ...p, practice: practiceCheckpoint.parse({ id: crypto.randomUUID(), activityIds, completedEventIds: [] }) };
  });
}
export type RecordInput = {
  id: string; activityId: string; sessionId: string; assistance: Assistance; outcome: "completed" | PracticeDiagnostic;
  now?: Date; adventureId?: string; visionRoundId?: string; visionMode?: "round" | "parent"; journeyPosition?: number;
  puzzle?: PuzzleProvenance;
  puzzleResetId?: string;
  practice?: PracticeTurn;
};
export function recordEvent(state: LearningState, profileId: string, input: RecordInput): LearningState {
  const mission = missionById(input.activityId), now = input.now ?? new Date();
  return updateProfile(state, profileId, p => {
    if (input.practice && (p.practice?.id !== input.practice.id || input.puzzle)) throw new Error("This Practice set has changed. Return to Practice.");
    const prior = p.history.find(e => e.id === input.id);
    if (prior) {
      if ((prior.puzzle || input.puzzle) && (prior.puzzle?.day !== input.puzzle?.day ||
        prior.puzzle?.position !== input.puzzle?.position || prior.activityId !== input.activityId ||
        prior.sessionId !== input.sessionId || prior.diagnostic !== (input.outcome === "completed" ? "solved" : input.outcome))) {
        throw new Error("This Daily Puzzles attempt ID is already in use.");
      }
      return p;
    }
    if (p.settings.paused) throw new Error("This explorer is paused in grown-up settings.");
    if (input.practice && (!isCurrentPracticeTurn(p.practice, input.practice, mission.id) ||
      input.adventureId || input.journeyPosition !== undefined || input.visionRoundId || input.visionMode)) {
      throw new Error("This Practice set has changed. Return to Practice.");
    }
    if (input.outcome !== "completed" && !supportsPractice(mission, input.outcome)) throw new Error("Invalid attempt diagnostic.");
    if (input.adventureId && (p.adventure?.id !== input.adventureId || p.adventure.missionIds[p.adventure.cursor] !== mission.id)) throw new Error("This adventure has changed. Return to Today.");
    const activityHelp = p.pendingHelp[mission.id];
    const effectiveHelp = isGuided(mission) ? "demonstrated" : strongestHelp(input.assistance,
      input.puzzle ? puzzleHelp(p, mission.id, input.puzzle) : activityHelp);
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
      const set = savedPuzzleSetFor(p.puzzles, localDate(now));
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
      skills: missionSkills(mission), timestamp: now.toISOString(), localDate: localDate(now), timezoneOffset: now.getTimezoneOffset(),
      sessionId: input.sessionId, assistance: effectiveHelp, mode: "digital",
      outcome: input.outcome === "completed" ? "completed" : "practice",
      diagnostic: input.outcome === "completed" ? "solved" : input.outcome,
      ...(input.puzzle ? { puzzle: input.puzzle } : {}),
      ...(input.practice ? { practiceSetId: input.practice.id } : {}),
      ...(input.outcome === "completed" && input.journeyPosition !== undefined
        ? { journeyPosition: input.journeyPosition, journeyRun: p.journey.run } : {}),
      ...(input.visionRoundId ? { vision: { roundId: input.visionRoundId, orientation: p.vision.orientation, mode: "round" as const } }
        : parentVision ? { vision: { orientation: p.vision.orientation, mode: "parent" as const } } : {}) };
    const introducesKind = !input.puzzle && !isVision(mission.id) && (input.outcome !== "illegal-move" || mission.kind === "notation");
    return awards({ ...p, pendingHelp, history: [...p.history, event], ...(updatedPuzzles ? { puzzles: updatedPuzzles } : {}),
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
  });
}
export function migrate(input: unknown): LearningState {
  if (input === undefined) return emptyState();
  if (typeof input === "object" && input !== null && "version" in input && input.version === 1) {
    const old = z.strictObject({
      version: z.literal(1), activeId: z.string().nullable(),
      profiles: z.array(z.strictObject({ id: z.string(), name: z.string(), avatar: z.string(), completed: z.record(z.string(), assistance) })),
    }).parse(input);
    // Legacy completions have no timestamps or sessions. Preserve keepsakes, never invent mastery/calendar evidence.
    return validateState({ version: 6, revision: 0, activeId: old.activeId, profiles: old.profiles.map(p => ({
      ...p, pendingHelp: {}, history: [], badges: [], milestones: [], introduced: [...new Set(Object.keys(p.completed).map(id => missionById(id).kind))],
      adventure: null, vision: emptyVision(), notationStage: "basics", journey: initialJourney(p), settings: { paused: false, sessionLength: 4 },
    })) });
  }
  if (typeof input === "object" && input !== null && "version" in input && (input.version === 4 || input.version === 5)) {
    const old = input.version === 4 ? previousV4StateSchema.parse(input) : previousV5StateSchema.parse(input);
    return validateState({ ...old, version: 6, profiles: old.profiles.map(p => ({
      ...p, journey: { ...p.journey, classicThroughRun: p.journey.run },
    })) });
  }
  if (typeof input === "object" && input !== null && "version" in input && input.version === 3) {
    const old = previousV3StateSchema.parse(input);
    return validateState({ ...old, version: 6, profiles: old.profiles.map(p => ({ ...p, journey: initialJourney(p) })) });
  }
  if (typeof input === "object" && input !== null && "version" in input && input.version === 2) {
    const old = previousStateSchema.parse(input);
    return validateState({ ...old, version: 6, profiles: old.profiles.map(p => ({
      ...p, vision: emptyVision(), notationStage: "basics", journey: initialJourney(p),
    })) });
  }
  return validateState(input);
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
  const validated = validateState(replacement), db = await openDatabase();
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction("progress", "readwrite"), store = tx.objectStore("progress");
      const read = store.get("local");
      let failure: unknown;
      const saved = { ...validated, revision: validated.revision + 1 };
      read.onsuccess = () => {
        try {
          if (migrate(read.result).revision !== validated.revision) throw new Error("Another tab changed these explorers. Reload before saving to avoid overwriting their progress.");
          store.put(saved, "local");
        } catch (error) { failure = error; tx.abort(); }
      };
      tx.oncomplete = () => resolve(saved);
      tx.onabort = () => reject(failure ?? tx.error ?? new Error("Could not save progress. Storage may be full or unavailable."));
    });
  } finally { db.close(); }
}
