"use client";

import { useEffect, useRef, useState } from "react";
import { activities, type Orientation } from "../game";
import { isParentVision, isVision, missionById, mixedMissions, notationCatalog, parentVisionMission, strategyMissions, visionRoundIds, visionRoundSize, worldDefinitions, worldFor, type Mission } from "../engine";
import type { NotationStage } from "../notation";
import { openingCardFor } from "../openingAcademy";
import { mastersStart } from "../masters";
import {
  adventurePlanFor, beginPractice, beginVision, continueJourney, createProfile, emptyState, ensureAdventure, ensureDailyPuzzles, finishJourneyOuting, loadLearning, localDate, puzzleHelp, recordEvent, replayJourney, retainHelp, saveEvent, saveLearning, savePrizeViewed, setNotationStage, setVisionCoordinates, setVisionOrientation,
  beginStandalone, replayPractice, requestedHelp, turnQuestion, updateProfile, type Assistance, type Learner, type LearningState, type RecordInput,
} from "../learning";
import { isVisionJourneyStop, stopsFor, journeyWorld, type JourneyStop } from "../journey";
import { acceptedLessonAwards } from "../rewardProgress";
import { recallWithEvidence } from "../recall";
import { Avatar, Hero, Icon, ProfilePicker, SidePractice, Today, displayName } from "../components/FieldGuide";
import { Daily, ExplorerRewards, Journal, JourneyMap, PracticeStreak, Puzzles, Vision, Worlds } from "../components/ExplorerPages";
import { savedPuzzleSetFor, type DailyPuzzleSet, type PuzzleProvenance } from "../dailyPuzzles";
import GrownUps from "../components/GrownUps";
import MissionPlayer, { type AttemptEvent, type RecordAcceptance } from "../components/MissionPlayer";
import TreasureTradersPlayer from "../components/TreasureTradersPlayer";
import PositionPlayer from "../components/PositionPlayer";
import OpeningAcademyPlayer from "../components/OpeningAcademyPlayer";
import EndgamePlayer from "../components/EndgamePlayer";
import StrategyPlayer from "../components/StrategyPlayer";
import NotationPlayer, { NotationLobby } from "../components/NotationPlayer";
import PracticePlayground from "../components/PracticePlayground";
import MiniChessLeague from "../components/MiniChessLeague";
import type { ExitGuard } from "../components/FullChess";
import { VisionLabLobby, VisionLabPlayer } from "../components/VisionLabPlayer";
import { currentPracticeTurn, isCurrentPracticeTurn, type PracticeTurn } from "../practice";
import { questionMission, sameQuestion } from "../practiceInstances";
import { freshQuestions } from "../freshPractice";
import { resolvePracticeQuestion } from "../practiceVariants";
import { leaguePicker } from "../practiceLeague";
import type { JourneyDeparture } from "../components/journey-map/JourneyMap";
import { WorldTrail } from "../components/journey-map/WorldTrail";
import { worldTrailFollowUp, worldTrailFor, type TrailWorldId, type WorldTrailActivity } from "../worldTrails";

type Screen = "profiles" | "profile" | "today" | "journey" | "practice" | "league" | "daily" | "puzzles" | "worlds" | "vision" | "vision-lab" | "notation" | "castle" | "journal" | "grownups" | "lesson";
type Source = "practice" | "playground" | "journey" | "worlds" | "daily" | "puzzles" | "trail" | "vision" | "parentVision" | "notation" | "vision-lab";
type PuzzlePlay = PuzzleProvenance & { replay: boolean; resetId?: string };
type Outing = {
  key: string; profileId: string; mission: Mission; source: Source; sessionId: string;
  puzzle?: PuzzlePlay;
  restoringPuzzleHelp?: boolean;
  practice?: PracticeTurn;
  question?: RecordInput["question"]; standalone?: boolean;
  adventureId?: string; visionRoundId?: string; visionCursor?: number; journeyPosition?: number; title: string; introduced: boolean;
  journeyDeparture?: JourneyDeparture;
  worldTrail?: TrailWorldId;
};
const sections = [
  { screen: "today", label: "Adventure", icon: "trail", pages: ["today", "journey"] },
  { screen: "practice", label: "Practice", icon: "leaf", pages: ["practice", "worlds", "vision", "vision-lab", "notation", "daily", "puzzles", "league"] },
  { screen: "castle", label: "Treasure", icon: "castle", pages: ["castle", "journal"] },
] as const satisfies readonly { screen: Screen; label: string; icon: string; pages: readonly Screen[] }[];
const practiceDestinations = [
  { screen: "worlds", label: "Explore worlds", icon: "leaf" },
  { screen: "vision", label: "Vision practice", icon: "spark" },
  { screen: "notation", label: "Read the Move", icon: "book" },
  { screen: "daily", label: "Daily adventure", icon: "trail" },
  { screen: "puzzles", label: "Daily Puzzles", icon: "spark" },
  { screen: "league", label: "Play: Mini Chess League", icon: "flag" },
] as const;
const activeLearner = (s: LearningState | null) => s?.profiles.find(p => p.id === s.activeId);

function mastersTurnChanged(previous: Learner, latest: Learner, activityId: string) {
  // A finish and replay can return to the same position but belong to a different attempt.
  const lastAttempt = (p: Learner) => p.history.findLast(e => e.activityId === activityId)?.id;
  return latest.journey.resetId !== previous.journey.resetId || lastAttempt(latest) !== lastAttempt(previous) ||
    (latest.pendingHelp[activityId] ?? "independent") !== (previous.pendingHelp[activityId] ?? "independent");
}

export default function Home() {
  const [state, setState] = useState<LearningState | null>(null);
  const current = useRef<LearningState | null>(null);
  const [screen, setScreen] = useState<Screen>("profiles");
  const [adventurePreview, setAdventurePreview] = useState<{ day: string; refreshed?: true }>();
  const [journeyDeparture, setJourneyDeparture] = useState<JourneyDeparture>();
  const [worldPick, setWorldPick] = useState<{ profileId: string; id: TrailWorldId }>();
  const [worldLobby, setWorldLobby] = useState(false);
  const [evidence, setEvidence] = useState<string | null>(null);
  const [journalEntry, setJournalEntry] = useState<{ profileId: string; eventId: string }>();
  const [practicePick, setPracticePick] = useState<{ profileId: string; conceptId?: string }>();
  const [puzzleDay, setPuzzleDay] = useState<string>();
  const [outing, setOuting] = useState<Outing | null>(null);
  const ongoing = useRef<Outing | null>(null);
  const [visit, setVisit] = useState<string>();
  const [saving, setSaving] = useState(false);
  const [savingSticker, setSavingSticker] = useState(false);
  const [savingOuting, setSavingOuting] = useState(false);
  const busy = useRef(false);
  const pendingPrizeWrite = useRef<Promise<boolean> | null>(null);
  const pendingOutingWrite = useRef<Promise<boolean> | null>(null);
  const savedFocus = useRef<HTMLElement | null>(null);
  const [temporary, setTemporary] = useState(false);
  const [storageError, setStorageError] = useState("");
  const [stickerError, setStickerError] = useState<{ profileId: string; prizeId: string; resetId: string | undefined; message: string }>();
  const [refreshKey, setRefreshKey] = useState(0);
  const focusMain = useRef(false);
  const navigation = useRef(0);
  const gameExit = useRef<ExitGuard>(null);
  const leaguePicks = useRef(new Map<string, ReturnType<typeof leaguePicker>>());
  function depart(next: () => void) {
    if (gameExit.current) gameExit.current(next);
    else next();
  }
  const active = activeLearner(state);
  const pickedWorld = worldPick?.profileId === active?.id ? worldPick?.id : undefined;
  const world = worldDefinitions.find(definition => pickedWorld === definition.id) ?? worldDefinitions[0];
  function selectWorld(id: TrailWorldId) {
    if (active) setWorldPick({ profileId: active.id, id });
  }
  const activeStickerError = active && stickerError?.profileId === active.id && stickerError.resetId === active.journey.resetId &&
    !active.viewedPrizeIds.includes(stickerError.prizeId) ? stickerError.message : undefined;
  const journalEventId = journalEntry?.profileId === active?.id ? journalEntry?.eventId : undefined;
  const initialPracticePick = practicePick?.profileId === active?.id ? practicePick : undefined;
  useEffect(() => {
    let mounted = true;
    async function open() {
      let restored: LearningState;
      try { restored = await loadLearning(); } catch {
        if (!mounted) return;
        restored = emptyState(); setTemporary(true);
      }
      if (!mounted) return;
      current.current = restored; setVisit(crypto.randomUUID()); setState(restored); setScreen(activeLearner(restored) ? "today" : "profiles");
    }
    void open(); return () => { mounted = false; };
  }, []);
  useEffect(() => {
    if (!focusMain.current) return;
    const heading = document.getElementById("page-title");
    const mission = heading?.closest(".mission-activity");
    // A saved Vision round can expose the board before this entry effect runs.
    if (outing?.visionCursor !== undefined && mission?.contains(document.activeElement)) return;
    if (heading && (screen === "journey" || mission)) {
      window.scrollTo(0, 0);
      heading.focus({ preventScroll: true });
    } else heading?.focus();
  }, [screen, outing?.key, outing?.visionCursor, puzzleDay, evidence, journalEventId, refreshKey]);
  useEffect(() => {
    if (saving || !savedFocus.current) return;
    const node = savedFocus.current;
    savedFocus.current = null;
    if (node.isConnected && !node.matches(":disabled") && document.activeElement === document.body) node.focus({ preventScroll: true });
  }, [saving]);
  function show(next: Screen, departure?: JourneyDeparture) {
    if (next === "daily") setAdventurePreview({ day: localDate() });
    navigation.current += 1;
    if (next !== "lesson") { ongoing.current = null; setOuting(null); }
    if (next !== "journal") setJournalEntry(undefined);
    if (next !== "practice") setPracticePick(undefined);
    if (next !== "vision" && next !== "vision-lab" && next !== "notation" && next !== "lesson") setWorldLobby(false);
    setJourneyDeparture(departure);
    focusMain.current = true; setScreen(next);
  }
  async function applyWrite<T extends { state: LearningState }>(write: (state: LearningState) => Promise<T>): Promise<T | false> {
    if (!current.current) return false;
    try {
      const saved = await write(current.current);
      current.current = saved.state; setState(saved.state); setStorageError(""); return saved;
    } catch (error) {
      setStorageError(error instanceof Error ? `Change not saved. ${error.message}` : "Change not saved. This device’s storage may be full or unavailable.");
      return false;
    }
  }
  async function commit<T extends { state: LearningState }>(write: (state: LearningState) => Promise<T>): Promise<T | false> {
    if (!current.current || busy.current) return false;
    busy.current = true;
    savedFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setSaving(true);
    try {
      const pending = pendingOutingWrite.current ?? pendingPrizeWrite.current;
      if (pending) await pending;
      return await applyWrite(write);
    } finally { busy.current = false; setSaving(false); }
  }
  async function persist(change: (s: LearningState) => LearningState, { replaceProfiles = false } = {}) {
    return !!await commit(async s => ({ state: await saveLearning(change(s), { replaceProfiles, temporary }) }));
  }
  async function saveOuting(change: (s: LearningState) => LearningState) {
    if (pendingOutingWrite.current) return pendingOutingWrite.current;
    const sticker = pendingPrizeWrite.current;
    if (!sticker) return persist(change);
    if (busy.current) return false;
    // At the outing limit, Keep going and Done both reset the count. One write serves both without locking navigation.
    setSavingOuting(true);
    const write = sticker.then(async () => !!await applyWrite(async s => ({ state: await saveLearning(change(s)) })));
    pendingOutingWrite.current = write;
    try { return await write; }
    finally { pendingOutingWrite.current = null; setSavingOuting(false); }
  }
  async function acknowledgePrize(profileId: string, prizeId: string, resetId: string | undefined) {
    if (!current.current || temporary || busy.current || pendingPrizeWrite.current || pendingOutingWrite.current) return false;
    setSavingSticker(true);
    const write = savePrizeViewed(current.current, profileId, prizeId, resetId).then(saved => {
      current.current = saved; setState(saved);
      setStickerError(error => error?.profileId === profileId && error.prizeId === prizeId && error.resetId === resetId ? undefined : error);
      return true;
    }, error => {
      setStickerError({ profileId, prizeId, resetId,
        message: error instanceof Error ? error.message : "This device’s storage may be full or unavailable." });
      return false;
    });
    pendingPrizeWrite.current = write;
    try { return await write; }
    finally { pendingPrizeWrite.current = null; setSavingSticker(false); }
  }
  async function readLatest() {
    if (busy.current) return;
    busy.current = true; setSaving(true);
    try {
      const pending = pendingOutingWrite.current ?? pendingPrizeWrite.current;
      if (pending) await pending;
      const saved = await loadLearning(), learner = activeLearner(saved);
      const previous = activeLearner(current.current);
      current.current = saved; setState(saved); setStorageError(""); setTemporary(false);
      const a = ongoing.current;
      if (!learner || previous?.id !== learner.id || (a && (a.profileId !== learner.id || learner.settings.paused ||
        !sameQuestion(a.question, turnQuestion(learner, a.mission.id, a)) ||
        a.question && (learner.journey.resetId !== previous.journey.resetId ||
          !a.puzzle && learner.pendingHelp[a.mission.id] !== previous.pendingHelp[a.mission.id]) ||
        a.mission.kind === "masters" && mastersTurnChanged(previous, learner, a.mission.id) ||
        a.practice && (!isCurrentPracticeTurn(learner.practice, a.practice, a.mission.id) ||
          (learner.pendingHelp[a.mission.id] ?? "independent") !== (previous.pendingHelp[a.mission.id] ?? "independent")) ||
        a.adventureId && (learner.adventure?.id !== a.adventureId || learner.adventure?.missionIds[learner.adventure.cursor] !== a.mission.id) ||
        a.puzzle && (learner.journey.resetId !== a.puzzle.resetId ||
          learner.puzzles?.[a.puzzle.day]?.cursor !== (a.puzzle.replay ? 3 : a.puzzle.position) ||
          learner.puzzles?.[a.puzzle.day]?.steps[a.puzzle.position].activityId !== a.mission.id) ||
        a.journeyPosition !== undefined && (learner.journey.cursor !== a.journeyPosition ||
          learner.journey.resetId !== previous.journey.resetId || learner.journey.run !== previous.journey.run ||
          stopsFor(learner.journey) !== stopsFor(previous.journey)) ||
        a.source === "vision-lab" && learner.journey.resetId !== previous.journey.resetId ||
        a.visionRoundId && (learner.vision.round?.id !== a.visionRoundId || learner.vision.round?.cursor !== a.visionCursor)))) {
        const sameProfile = learner && previous?.id === learner.id;
        show(!learner ? "profiles" : sameProfile && a?.source === "playground" ? "practice" :
          sameProfile && a?.source === "puzzles" ? "puzzles" :
          sameProfile && a?.source === "vision-lab" ? "vision-lab" :
          sameProfile && (a?.source === "vision" || a?.source === "parentVision") ? "vision" : "today");
      } else if (a?.puzzle && !a.puzzle.replay && learner &&
        puzzleHelp(learner, a.mission.id, a.puzzle) !== puzzleHelp(previous, a.mission.id, a.puzzle)) {
        // Reload the same turn with saved help instead of retrying the old draft.
        const refreshed = { ...a, key: crypto.randomUUID(), restoringPuzzleHelp: true };
        ongoing.current = refreshed;
        setOuting(refreshed);
      } else if (screen !== "lesson") setRefreshKey(n => n + 1);
    } catch { setStorageError("Could not read the latest saved progress. Close other Squarelark tabs and try again. Your pending change has not been applied."); }
    finally { busy.current = false; setSaving(false); }
  }
  async function choose(id: string) {
    if (await persist(s => { if (!s.profiles.some(p => p.id === id)) throw new Error("This explorer was removed."); return { ...s, activeId: id }; })) show("today");
  }
  async function create(name: string, avatar: string) {
    if (await persist(s => createProfile(s, name, avatar))) show("today");
  }
  async function openDestination(next: Screen) {
    if (busy.current) return;
    const p = activeLearner(current.current);
    if (next === "puzzles" && p) {
      const today = localDate();
      const existing = savedPuzzleSetFor(p.puzzles, today);
      if (!existing && !p.settings.paused && visit && !await persist(s =>
        ensureDailyPuzzles(s, p.id, today, visit, freshQuestions(p, { today, sessionId: visit })))) return;
      setPuzzleDay(existing?.localDate ?? today);
    }
    if (next === "journal") { setEvidence(null); setJournalEntry(undefined); }
    if (next === "practice") setPracticePick(undefined);
    show(next);
  }
  function openSkillEvidence(eventId: string) {
    const p = activeLearner(current.current);
    if (busy.current || !p?.history.some(event => event.id === eventId && !isParentVision(event.activityId))) return;
    setEvidence(null);
    setJournalEntry({ profileId: p.id, eventId });
    show("journal");
  }
  function openSkillPractice(conceptId?: string) {
    const p = activeLearner(current.current);
    if (!p || p.settings.paused || busy.current) return;
    setPracticePick({ profileId: p.id, conceptId });
    show("practice");
  }
  async function start(m: Mission, source: Source, p: Learner | undefined = activeLearner(current.current), puzzle?: PuzzlePlay,
    worldTrail?: TrailWorldId, selection: "standalone" | "example" | "replay" = "standalone") {
    if (!p || !visit || p.settings.paused || busy.current) return;
    if (source !== "puzzles" && (source === "vision-lab") !== (m.kind === "vision-lab")) return;
    const a = source === "daily" ? p.adventure : null;
    if (source === "daily" && (!a || a.missionIds[a.cursor] !== m.id)) return;
    const practice = source === "playground" ? currentPracticeTurn(p.practice) : undefined;
    if (source === "playground" && practice?.activityId !== m.id) return;
    const journeyPosition = source === "journey" ? p.journey.cursor : undefined;
    const journeyStop = journeyPosition === undefined ? undefined : stopsFor(p.journey)[journeyPosition];
    if (source === "journey" && (!journeyStop || (isVisionJourneyStop(journeyStop)
      ? !isVision(m.id) : journeyStop.id !== m.id))) return;
    const round = source === "vision" || source === "journey" && isVision(m.id) ? p.vision.round : null;
    if ((source === "vision" || source === "journey" && isVision(m.id)) && (!round || visionRoundIds(round.index)[round.cursor] !== m.id)) return;
    if (source === "parentVision" && !isParentVision(m.id)) return;
    const standalone = selection !== "example" && (source === "practice" || source === "worlds" || source === "notation" || source === "vision-lab");
    if (standalone && !turnQuestion(p, m.id, { standalone })) {
      const ticket = navigation.current, profileId = p.id;
      const saved = await commit(async s => {
        const profile = activeLearner(s);
        if (profile?.id !== profileId) throw new Error("This explorer has changed. Reopen the activity.");
        const next = beginStandalone(s, profileId, m.id, freshQuestions(profile, { today: localDate(), sessionId: visit }, selection));
        return { state: activeLearner(next) === profile ? s : await saveLearning(next, { temporary }) };
      });
      if (!saved || ticket !== navigation.current) return;
      p = activeLearner(saved.state);
      if (!p) return;
    }
    const question = turnQuestion(p, m.id, { puzzle, practice, adventureId: a?.id, visionRoundId: round?.id, standalone });
    const next = {
      key: crypto.randomUUID(), profileId: p.id, mission: question ? questionMission(m.id, question) : m,
      question, standalone, source, sessionId: a?.id ?? visit,
      puzzle: puzzle && { ...puzzle, resetId: p.journey.resetId }, worldTrail,
      adventureId: a?.id, visionRoundId: round?.id, visionCursor: round?.cursor, journeyPosition, practice,
      journeyDeparture: journeyPosition === undefined ? undefined : {
        profileId: p.id, run: p.journey.run, resetId: p.journey.resetId, position: journeyPosition, sessionId: visit,
      },
      introduced: round ? round.cursor > 0 : p.introduced.includes(m.kind) &&
        !(a && a.introducedKind === m.kind && (a.roles ? a.roles[a.cursor] === "learn" : a.cursor === 0)),
      title: puzzle ? `Daily Puzzles · Puzzle ${puzzle.position + 1} of 3`
        : round ? `Vision practice · Marker ${round.cursor + 1} of ${visionRoundSize}`
        : source === "parentVision" ? "Parent-called Vision target"
        : source === "vision-lab" ? "Chess Vision Lab"
        : a ? `Daily adventure · Stop ${a.cursor + 1} of ${a.missionIds.length}` :
        practice && p.practice ? `Practice Playground · Activity ${practice.cursor + 1} of ${p.practice.activityIds.length}` : source === "journey"
        ? journeyWorld(journeyStop!, p.journey) : source === "trail"
        ? `The Knight Trail · Stop ${activities.findIndex(item => item.id === m.id) + 1} of ${activities.length}` : worldFor(m),
    };
    ongoing.current = next; setOuting(next); show("lesson");
  }
  function startPuzzle(set: DailyPuzzleSet, replay = false) {
    const position = replay ? 0 : set.cursor;
    if (position === 3 || (replay && set.cursor !== 3)) return;
    start(missionById(set.steps[position].activityId), "puzzles", undefined, { day: set.localDate, position, replay });
  }
  async function startCurrentJourney() {
    let p = activeLearner(current.current);
    if (!p || p.settings.paused || busy.current) return;
    const stop = stopsFor(p.journey)[p.journey.cursor];
    if (!stop) { show("journey"); return; }
    const origin = navigation.current, profileId = p.id;
    const pending = pendingOutingWrite.current;
    if (pending) {
      if (!await pending) return;
    } else if (p.journey.outingProgress >= p.settings.sessionLength &&
      !await saveOuting(s => continueJourney(s, profileId))) return;
    if (navigation.current !== origin) return;
    p = activeLearner(current.current);
    if (!p || p.id !== profileId) return;
    if (isVisionJourneyStop(stop)) {
      if (!p.vision.round || p.vision.round.cursor === visionRoundSize) {
        const sticker = pendingPrizeWrite.current;
        if (sticker) await sticker;
        if (navigation.current !== origin) return;
        if (!await persist(s => beginVision(s, profileId)) || navigation.current !== origin) return;
        p = activeLearner(current.current);
        if (!p?.vision.round) return;
      }
      const id = visionRoundIds(p.vision.round.index)[p.vision.round.cursor];
      if (id) start(missionById(id), "journey", p);
      return;
    }
    start(stop, "journey", p);
  }
  function selectJourneyStop(stop: JourneyStop, index: number) {
    const p = activeLearner(current.current);
    if (!p || p.settings.paused) return;
    if (index === p.journey.cursor) { void startCurrentJourney(); return; }
    if (isVisionJourneyStop(stop)) { show("vision"); return; }
    if (isVision(stop.id)) { show("vision"); return; }
    start(stop, stop.kind === "notation" ? "notation" : "worlds", p, undefined, undefined, "example");
  }
  async function doneForNow(a: Outing) {
    const p = activeLearner(current.current);
    if (!p || p.id !== a.profileId || ongoing.current?.key !== a.key) return;
    const leavingDuringSave = !!(pendingPrizeWrite.current || pendingOutingWrite.current);
    if (leavingDuringSave) show("journey", a.journeyDeparture);
    if (await saveOuting(s => finishJourneyOuting(s, p.id)) && !leavingDuringSave) show("journey", a.journeyDeparture);
  }
  async function replayTheJourney() {
    const p = activeLearner(current.current);
    if (p && !p.settings.paused && await persist(s => replayJourney(s, p.id))) show("journey");
  }
  async function stopJourneyForNow() {
    const p = activeLearner(current.current);
    navigation.current += 1;
    if (p) await saveOuting(s => finishJourneyOuting(s, p.id));
  }
  async function startVision(worldTrail?: TrailWorldId) {
    const p = activeLearner(current.current);
    if (!p || p.settings.paused || busy.current) return;
    const ticket = navigation.current;
    if (!visit || (!p.vision.round || p.vision.round.cursor === visionRoundSize) && !await persist(s =>
      beginVision(s, p.id, freshQuestions(p, { today: localDate(), sessionId: visit })))) return;
    const latest = activeLearner(current.current);
    if (navigation.current === ticket && latest?.id === p.id) resumeVision(latest, worldTrail);
  }
  function resumeVision(p: Learner | undefined, worldTrail?: TrailWorldId) {
    const round = p?.vision.round;
    const next = round && visionRoundIds(round.index)[round.cursor];
    if (next) start(missionById(next), "vision", p, undefined, worldTrail);
    else show(worldTrail ? "worlds" : "vision");
  }
  function openWorldLobby(which: "vision" | "notation") {
    setWorldLobby(true);
    show(which);
  }
  function startWorldActivity(id: TrailWorldId, activity: WorldTrailActivity, p = activeLearner(current.current), replay = false) {
    if (activity.kind === "vision-round") void startVision(id);
    else start(activity.mission, "worlds", p, undefined, id, replay ? "replay" : "standalone");
  }
  function nextWorldActivity(a: Outing, p: Learner) {
    if (!a.worldTrail) return;
    return worldTrailFollowUp(a.worldTrail, a.mission.id) ?? worldTrailFor(a.worldTrail, p).next;
  }
  function returnToWorld(a: Outing) {
    if (a.worldTrail) selectWorld(a.worldTrail);
    show("worlds");
  }
  function leaveLesson(a: Outing, destination: Screen) {
    if (a.worldTrail) returnToWorld(a);
    else show(destination, a.journeyDeparture);
  }
  async function orient(orientation: Orientation) {
    const p = activeLearner(current.current);
    if (p && !p.settings.paused) await persist(s => setVisionOrientation(s, p.id, orientation));
  }
  async function coordinates(shown: boolean) {
    const p = activeLearner(current.current);
    if (p && !p.settings.paused) await persist(s => setVisionCoordinates(s, p.id, shown));
  }
  async function notationStage(stage: NotationStage) {
    const p = activeLearner(current.current);
    if (p && !p.settings.paused) await persist(s => setNotationStage(s, p.id, stage));
  }
  function help(a: Outing, mode: Assistance) {
    if (ongoing.current?.key !== a.key || current.current?.activeId !== a.profileId) return Promise.resolve(false);
    if (a.puzzle?.replay || a.practice?.replay) return Promise.resolve(true);
    return persist(s => retainHelp(s, a.profileId, a.mission.id, mode, a.puzzle ?? a.practice, {
      question: a.question, standalone: a.standalone, adventureId: a.adventureId, visionRoundId: a.visionRoundId,
    }));
  }
  async function record(a: Outing, event: AttemptEvent): Promise<RecordAcceptance> {
    const before = activeLearner(current.current);
    if (ongoing.current?.key !== a.key || before?.id !== a.profileId) return false;
    if (a.puzzle?.replay) return { awards: null };
    const practice = a.practice;
    if (practice?.replay) {
      if (event.outcome === "completed" && !await persist(s => replayPractice(s, a.profileId, practice.id, practice.cursor))) return false;
      return { awards: null };
    }
    const input: RecordInput = {
      ...event, activityId: a.mission.id, sessionId: a.sessionId, adventureId: a.adventureId, visionRoundId: a.visionRoundId,
      practice, question: a.question, standalone: a.standalone,
      ...(a.puzzle ? { puzzle: { day: a.puzzle.day, position: a.puzzle.position }, puzzleResetId: a.puzzle.resetId } : {}),
      visionMode: a.source === "parentVision" ? "parent" : a.source === "vision" ? "round" : undefined,
      ...(a.source === "journey" && a.journeyPosition !== undefined && event.outcome === "completed" &&
        (!isVision(a.mission.id) || a.visionCursor === visionRoundSize - 1) ? { journeyPosition: a.journeyPosition } : {}),
    };
    if (temporary) return await persist(s => recordEvent(s, a.profileId, input)) ? { awards: null } : false;
    const saved = await commit(s => saveEvent(s, a.profileId, input, { earnRecall: true }));
    if (!saved) return false;
    const after = activeLearner(saved.state);
    return { awards: after ? acceptedLessonAwards(before, after, event.id, saved.newAwards) : null };
  }
  function continueOuting(a: Outing) {
    const p = activeLearner(current.current);
    if (!p || p.id !== a.profileId || ongoing.current?.key !== a.key) return;
    if (a.source === "journey") { void startCurrentJourney(); return; }
    if (a.worldTrail) {
      if (a.source === "vision") {
        resumeVision(p, a.worldTrail);
        return;
      }
      const next = nextWorldActivity(a, p);
      if (next) startWorldActivity(a.worldTrail, next, p);
      else returnToWorld(a);
      return;
    }
    if (a.puzzle) {
      const set = p.puzzles?.[a.puzzle.day];
      if (set && a.puzzle.replay && a.puzzle.position < 2) {
        const position = a.puzzle.position === 0 ? 1 : 2;
        start(missionById(set.steps[position].activityId), "puzzles", p, { ...a.puzzle, position });
      } else if (set && !a.puzzle.replay && set.cursor < 3) startPuzzle(set);
      else show("puzzles");
      return;
    }
    if (a.source === "playground") { show("practice"); return; }
    const mission = a.mission;
    if (a.source === "worlds" && mission.kind === "mixed" && mission.stage === "guide") {
      const match = mixedMissions.find(board => board.stage === "match" && board.topic === mission.topic);
      if (!match) throw new Error(`Missing match: ${mission.id}`);
      start(match, "worlds", p);
      return;
    }
    if (a.source === "trail") { const m = activities.find(item => !p.completed[item.id]); if (m) { start(missionById(m.id), "trail", p); return; } }
    if (a.source === "vision") { resumeVision(p); return; }
    if (a.source === "parentVision") { show("vision"); return; }
    if (a.source === "notation" && a.mission.kind === "notation") {
      const topic = a.mission.topic, section = notationCatalog.filter(m => m.topic === topic);
      const next = section[section.findIndex(m => m.id === a.mission.id) + 1];
      if (next) start(next, "notation", p);
      else show("notation");
      return;
    }
    if (a.source === "daily" && p.adventure?.id === a.adventureId) {
      const id = p.adventure?.missionIds[p.adventure.cursor];
      if (id) { start(missionById(id), "daily", p); return; }
    }
    show(a.source === "trail" ? "today" : a.source);
  }
  const lesson = active && screen === "lesson" && outing?.profileId === active.id ? outing : null;
  const replayRef = lesson?.standalone && lesson.question;
  const replayBoard = replayRef ? () => persist(s =>
    beginStandalone(s, lesson.profileId, replayRef.activityId, () => resolvePracticeQuestion(replayRef))) : undefined;
  const initialHelp = lesson && active && !lesson.puzzle?.replay && !lesson.practice?.replay
    ? lesson.puzzle ? puzzleHelp(active, lesson.mission.id, lesson.puzzle)
      : requestedHelp(active, lesson.mission.id, lesson.question, lesson.practice?.id ?? lesson.visionRoundId ?? lesson.adventureId)
    : undefined;
  const compare = lesson?.source === "worlds" && !lesson.worldTrail && lesson.mission.kind === "strategy" && lesson.mission.role === "compare" ? lesson.mission : undefined;
  const strategyNext = compare && strategyMissions.find(board => board.idea === compare.idea && board.role === "apply");
  const worldNext = lesson?.worldTrail && active ? nextWorldActivity(lesson, active) : undefined;
  const worldNextLabel = lesson?.worldTrail ? worldNext ? `Next: ${worldNext.title}` : "Return to trail" : undefined;
  const worldBackLabel = lesson?.worldTrail ? "Back to world trail" : undefined;
  const stopWorldTrail = lesson?.worldTrail ? () => returnToWorld(lesson) : undefined;
  const backToWorldLobby = worldLobby ? <button type="button" className="back-action" onClick={() => show("worlds")}>
    <Icon name="back" size={16} /> Back to world trail
  </button> : null;
  const viewedPuzzle = puzzleDay ? active?.puzzles?.[puzzleDay] : undefined;
  const previewDay = adventurePreview?.day ?? localDate();
  const savedAdventure = active?.adventure;
  const viewedAdventure = savedAdventure && (active.settings.paused ||
    savedAdventure.cursor < savedAdventure.missionIds.length || savedAdventure.localDate === previewDay ||
    active.history.findLast(e => e.sessionId === savedAdventure.id && e.outcome === "completed")?.localDate === previewDay)
    ? savedAdventure : null;
  const journeyNext = active && lesson?.source === "journey" && lesson.journeyPosition !== undefined
    ? stopsFor(active.journey)[lesson.journeyPosition + 1] : undefined;
  const journeyAtEnd = lesson?.source === "journey" && !journeyNext;
  const journeyLengthReached = lesson?.source === "journey" && !!active &&
    active.journey.outingProgress >= active.settings.sessionLength;
  const nextJourneyMarker = lesson?.source === "journey" && lesson.visionCursor !== undefined &&
    lesson.visionCursor < visionRoundSize - 1 ? `Marker ${lesson.visionCursor + 2} of ${visionRoundSize}` : undefined;
  return <><a className="skip" href="#main">Skip to adventure</a>
    <header className="mast"><div className="frame mast-inner" data-lesson={screen === "lesson" || undefined}><div className="wordmark"><span className="brand-mark" aria-hidden="true" />Squarelark</div>
      {active && screen !== "profiles" && <div className="mast-profile">
        {screen !== "lesson" && screen !== "league" && <button className="text-action" disabled={saving}
          aria-current={screen === "profile" ? "page" : undefined} onClick={() => depart(() => show("profile"))}>Profile</button>}
        <PracticeStreak profile={active} />
      </div>}
      <div className="mast-actions">{active && screen !== "profiles" && <button className="switcher" disabled={saving} onClick={() => depart(() => show("profiles"))} aria-label={`Switch profile: ${displayName(active)}`}>
        <Avatar animal={active.avatar} /><span>{displayName(active)}</span><svg width="12" height="9" viewBox="0 0 12 9" aria-hidden="true"><path d="m2 2 4 4 4-4" fill="none" stroke="currentColor" strokeWidth="2" /></svg>
      </button>}
      {screen !== "lesson" && <button className="text-action" disabled={!state || saving} onClick={() => depart(() => show("grownups"))}
        aria-current={screen === "grownups" ? "page" : undefined}><Icon name="device" size={16} /> Grown-ups</button>}</div>
    </div></header>
    <main className="frame main" id="main" data-board-theme={active?.boardTheme ?? "meadow"}>
      {savingSticker && <p className="play-note" role="status">Saving your sticker…{saving || savingOuting ? " Your next action is waiting for it to finish." : ""}</p>}
      {savingOuting && !savingSticker && <p className="play-note" role="status">Saving your place in Adventure…</p>}
      {temporary && <p className="storage-warning" role="status"><strong>Temporary play — not saved.</strong> We couldn’t read this device’s explorers. Any play here will disappear on reload. Existing saved explorers are not being changed.</p>}
      {(storageError || activeStickerError) && <div className="storage-warning" role="alert">
        {storageError && <p>{storageError}</p>}
        {activeStickerError && <p>Sticker change not saved. {activeStickerError} You can open your sticker again in Treasure.</p>}
        <p>Try your action again. If another tab changed your explorers, read the latest progress first.</p>
        <button className="secondary" disabled={saving} onClick={() => depart(() => void readLatest())}>Read latest saved progress</button></div>}
      <fieldset className="save-guard" disabled={saving} aria-label="Adventure" aria-busy={saving}>
        {!state ? <p className="loading" role="status">Opening your field guide…</p> : <>
          {active && screen !== "profiles" && screen !== "lesson" && <nav className="guide-tabs" aria-label="Field guide sections">
            {sections.map(({ screen: target, label, icon, pages }) => <button key={target} onClick={() => depart(() => show(target))}
              aria-current={pages.some(page => page === screen) ? "page" : undefined}><Icon name={icon} size={16} />{label}</button>)}
          </nav>}
          {active?.settings.paused && screen !== "profiles" && <p className="storage-warning" role="status">Play is paused for {active.name}. Your journal and castle are still here. A grown-up can resume play in settings.</p>}
          {lesson && active ? lesson.mission.kind === "vision-lab" ? <VisionLabPlayer
            attemptKey={lesson.key} card={lesson.mission.card} boardMission={lesson.mission}
            paused={active.settings.paused} showCoordinates={active.vision.showCoordinates}
            restoreSavedExample={lesson.restoringPuzzleHelp}
            initialHelp={initialHelp} onHelp={mode => help(lesson, mode)}
            onRecord={event => record(lesson, event)} onNext={() => continueOuting(lesson)}
            onPrizeViewed={(id, resetId) => acknowledgePrize(lesson.profileId, id, resetId)}
            onBack={() => show(lesson.puzzle ? "puzzles" : "vision-lab")}
            backLabel={lesson.puzzle ? "Back to Daily Puzzles" : undefined}
            nextLabel={lesson.puzzle ? lesson.puzzle.position === 2 ? "Finish puzzles" : "Next puzzle" : undefined}
            replayAllowed={!lesson.puzzle} onReplay={replayBoard} />
            : lesson.mission.kind === "notation" ? <NotationPlayer key={lesson.key} mission={lesson.mission}
            initialHelp={initialHelp} onHelp={mode => help(lesson, mode)}
            onBack={() => leaveLesson(lesson, lesson.source === "journey" ? "journey" : lesson.practice ? "practice" : "notation")}
            onRecord={event => record(lesson, event)} onNext={() => continueOuting(lesson)}
            onPrizeViewed={(id, resetId) => acknowledgePrize(lesson.profileId, id, resetId)}
            backLabel={worldBackLabel ?? (lesson.source === "journey" ? "Back to journey" : lesson.practice ? "Back to Practice Playground" : undefined)}
            nextLabel={worldNextLabel}
            practiceLabel={lesson.practice ? lesson.title : undefined}
            journey={lesson.source === "journey" ? {
              nextTitle: journeyNext?.title, nextWorld: journeyNext ? journeyWorld(journeyNext, active.journey) : undefined,
              lengthReached: journeyLengthReached, outingProgress: active.journey.outingProgress,
              outingLength: active.settings.sessionLength, complete: !!journeyAtEnd,
            } : undefined}
            onDoneForNow={() => void doneForNow(lesson)} onReplayJourney={() => void replayTheJourney()} onExplore={() => show("worlds")} />
            : lesson.mission.kind === "opening" ? <OpeningAcademyPlayer key={lesson.key} mission={lesson.mission}
              card={openingCardFor(lesson.mission.id, lesson.mission.history)} trail={lesson.title} replayAllowed={!lesson.practice} onReplay={replayBoard}
              initialHelp={initialHelp} onHelp={mode => help(lesson, mode)}
              onPrizeViewed={(id, resetId) => acknowledgePrize(lesson.profileId, id, resetId)}
              onBack={() => leaveLesson(lesson, lesson.practice ? "practice" : "worlds")}
              backLabel={worldBackLabel ?? (lesson.practice ? "Back to Practice Playground" : "Back to worlds")}
              nextLabel={worldNextLabel}
              onDoneForNow={stopWorldTrail}
              onRecord={event => record(lesson, event)} onNext={() => continueOuting(lesson)} />
            : lesson.mission.kind === "strategy" ? <StrategyPlayer key={lesson.key} mission={lesson.mission} trail={lesson.title}
              initialHelp={initialHelp} onHelp={mode => help(lesson, mode)}
              onPrizeViewed={(id, resetId) => acknowledgePrize(lesson.profileId, id, resetId)}
              onBack={() => leaveLesson(lesson, lesson.practice ? "practice" : "worlds")}
              backLabel={worldBackLabel ?? (lesson.practice ? "Back to Practice Playground" : "Back to worlds")}
              nextLabel={worldNextLabel ?? (strategyNext ? "Try a new board" : undefined)}
              onDoneForNow={stopWorldTrail}
              onRecord={event => record(lesson, event)} onNext={() => {
                if (strategyNext) start(strategyNext, "worlds");
                else continueOuting(lesson);
              }} />
            : lesson.mission.kind === "endgame" || lesson.mission.kind === "masters" ? <EndgamePlayer key={lesson.key} mission={lesson.mission} trail={lesson.title}
              resume={lesson.mission.kind === "masters" && !lesson.practice?.replay ? mastersStart(active.history, lesson.mission.id) : undefined}
              initialHelp={initialHelp} onHelp={mode => help(lesson, mode)}
              onPrizeViewed={(id, resetId) => acknowledgePrize(lesson.profileId, id, resetId)}
              onBack={() => leaveLesson(lesson, lesson.practice ? "practice" : "worlds")}
              backLabel={worldBackLabel ?? (lesson.practice ? "Back to Practice Playground" : "Back to worlds")}
              nextLabel={worldNextLabel}
              onDoneForNow={stopWorldTrail}
              onRecord={event => record(lesson, event)} onNext={() => continueOuting(lesson)} />
            : lesson.mission.kind === "defense" || lesson.mission.kind === "mixed" ? <PositionPlayer key={lesson.key} mission={lesson.mission} trail={lesson.title}
              initialHelp={initialHelp} onHelp={mode => help(lesson, mode)}
              onPrizeViewed={(id, resetId) => acknowledgePrize(lesson.profileId, id, resetId)}
              onBack={() => leaveLesson(lesson, lesson.puzzle ? "puzzles" : lesson.practice ? "practice" : "worlds")}
              backLabel={worldBackLabel ?? (lesson.puzzle ? "Back to Daily Puzzles" : lesson.practice ? "Back to Practice Playground" : "Back to worlds")}
              nextLabel={worldNextLabel ?? (lesson.puzzle ? lesson.puzzle.position === 2 ? "Finish puzzles" : "Next puzzle" :
                lesson.source === "worlds" && lesson.mission.kind === "mixed" && lesson.mission.stage === "guide" ? "Try a new board" : undefined)}
              onDoneForNow={stopWorldTrail}
              onRecord={event => record(lesson, event)} onNext={() => continueOuting(lesson)} />
            : lesson.mission.kind === "treasure" ? <TreasureTradersPlayer key={lesson.key} example={lesson.mission.example}
              initialHelp={initialHelp} onHelp={mode => help(lesson, mode)}
              onPrizeViewed={(id, resetId) => acknowledgePrize(lesson.profileId, id, resetId)}
              onBack={() => leaveLesson(lesson, lesson.practice ? "practice" : "worlds")}
              backLabel={worldBackLabel ?? (lesson.practice ? "Back to Practice Playground" : undefined)}
              nextLabel={worldNextLabel}
              onDoneForNow={stopWorldTrail}
              onRecord={event => record(lesson, event)} onNext={() => continueOuting(lesson)} />
            : <MissionPlayer key={lesson.key} mission={lesson.mission} trail={lesson.title} introduced={lesson.introduced}
            initialHelp={initialHelp} onHelp={mode => help(lesson, mode)}
            nextLabel={worldNextLabel ?? (lesson.puzzle ? lesson.puzzle.position === 2 ? "Finish puzzles" : "Next puzzle" : undefined)}
            back={worldBackLabel ?? (lesson.puzzle ? "Back to Daily Puzzles" : lesson.source === "journey" ? "Back to journey" : lesson.source === "vision" ? "Leave round" : lesson.source === "parentVision" ? "Back to Vision practice" : lesson.source === "daily" ? "Back to daily adventure" : lesson.source === "worlds" ? "Back to worlds" : lesson.practice ? "Back to Practice Playground" : lesson.source === "practice" ? "Back to practice" : "Back to Adventure")}
            journey={nextJourneyMarker ? {
              nextTitle: nextJourneyMarker,
              lengthReached: false, outingProgress: active.journey.outingProgress,
              outingLength: active.settings.sessionLength, complete: false,
              insideStop: true,
            } : lesson.source === "journey" ? {
              currentWorld: journeyWorld(lesson.mission, active.journey),
              nextTitle: journeyNext?.title, nextWorld: journeyNext ? journeyWorld(journeyNext, active.journey) : undefined,
              lengthReached: journeyLengthReached, outingProgress: active.journey.outingProgress,
              outingLength: active.settings.sessionLength, complete: !!journeyAtEnd,
            } : undefined}
            onDoneForNow={() => void doneForNow(lesson)} onReplayJourney={() => void replayTheJourney()} onExplore={() => show("worlds")}
            vision={lesson.source === "parentVision" || lesson.visionCursor !== undefined ? {
              orientation: active.vision.orientation, onOrient: side => void orient(side),
              showCoordinates: active.vision.showCoordinates, onCoordinates: shown => void coordinates(shown),
              last: lesson.source === "parentVision" || lesson.visionCursor === visionRoundSize - 1,
              mode: lesson.source === "parentVision" ? "parent" : "round",
            } : undefined}
            onBack={() => leaveLesson(lesson, lesson.source === "journey" ? "journey" : lesson.source === "trail" ? "today" :
              lesson.source === "parentVision" ? "vision" : lesson.source === "playground" ? "practice" : lesson.source)}
            onRecord={event => record(lesson, event)} onNext={() => continueOuting(lesson)}
            onPrizeViewed={(id, resetId) => acknowledgePrize(lesson.profileId, id, resetId)} />
            : screen === "grownups" ? <><GrownUps key={`${active?.id}-${refreshKey}`} state={state} temporary={temporary} profile={active} onStore={persist} onProfiles={() => show("profiles")}
              clock={visit ? { sessionId: visit, today: localDate() } : undefined} onSkillEvidence={openSkillEvidence} onSkillPractice={openSkillPractice}
              onJournal={() => void openDestination("journal")} onCastle={() => show("castle")} onReplaced={() => { setVisit(crypto.randomUUID()); show("profiles"); }} />
              {!active && <button className="back-action section-gap" onClick={() => show("profiles")}>Back to explorers</button>}</>
            : !active || screen === "profiles" ? <><ProfilePicker state={state} onChoose={choose} onCreate={create} /><Hero /></>
            : screen === "today" ? <Today profile={active} onTrail={a => start(missionById(a.id), "trail")}
              onJourney={() => void startCurrentJourney()} onJourneyMap={() => show("journey")}
              onDoneForNow={() => void stopJourneyForNow()} onDaily={() => show("daily")} />
            : screen === "league" ? <MiniChessLeague key={`${active.id}-${refreshKey}`} paused={active.settings.paused} exitGuard={gameExit}
              pick={number => {
                const key = `${active.id}:${active.journey.resetId ?? ""}`;
                const pick = leaguePicks.current.get(key) ?? leaguePicker();
                leaguePicks.current.set(key, pick);
                return pick(number);
              }}
              knownMovement={visit ? recallWithEvidence(active, { sessionId: visit, today: localDate() }).knownMovement : new Set()}
              onBack={() => show("practice")} />
            : screen === "practice" ? <><div className="lesson-top page-heading"><h1 id="page-title" tabIndex={-1}>Practice</h1>
              <p className="lede">Pick a detour. Your place in Adventure stays the same.</p></div>
              <div className="practice-destinations" role="group" aria-label="Practice destinations">
                {practiceDestinations.map(({ screen: target, label, icon }) => <button className="secondary" key={target}
                  disabled={target === "league" && active.settings.paused}
                  onClick={() => void openDestination(target)}><Icon name={icon} size={17} />{label}</button>)}
              </div>
              {visit && <PracticePlayground key={`${active.id}-${refreshKey}-${initialPracticePick ? initialPracticePick.conceptId ?? "suggested" : ""}`}
                profile={active} clock={{ sessionId: visit, today: localDate() }} initialPick={initialPracticePick}
                onChoose={(ids, exact) => persist(s => beginPractice(s, active.id, ids,
                  exact ? undefined : freshQuestions(active, { today: localDate(), sessionId: visit })))}
                onReplay={setId => persist(s => replayPractice(s, active.id, setId))}
                onResume={() => {
                  const p = activeLearner(current.current), turn = currentPracticeTurn(p?.practice);
                  if (p && turn) start(missionById(turn.activityId), "playground", p);
                }} onAdventure={() => show("today")} />}
              <SidePractice profile={active} sessionId={visit} onStart={m => start(m, "practice")} onVision={() => show("vision")} /></>
            : screen === "journey" ? <JourneyMap profile={active} departure={journeyDeparture} onContinue={() => void startCurrentJourney()}
              onSelect={selectJourneyStop} onReplay={() => void replayTheJourney()} onExplore={() => show("worlds")}
              onDoneForNow={() => void stopJourneyForNow()} />
            : screen === "worlds" ? <Worlds profile={active} world={world.name} onWorld={name => {
              const selected = worldDefinitions.find(definition => definition.name === name);
              if (!selected) throw new Error(`Unknown world: ${name}`);
              selectWorld(selected.id);
            }} onStart={m => start(m, "worlds")}
              trail={<WorldTrail profile={active} worldId={world.id} onWorld={selectWorld} onStart={(activity, replay) => startWorldActivity(world.id, activity, active, replay)}
                onBeginnerJourney={() => show("journey")} onVision={() => openWorldLobby("vision")} onNotation={() => openWorldLobby("notation")} />}
              sessionId={visit} onAdventure={() => show("today")} onVision={() => openWorldLobby("vision")} onNotation={() => openWorldLobby("notation")} />
            : screen === "notation" ? <>{backToWorldLobby}<NotationLobby profile={active} onStage={stage => void notationStage(stage)} onStart={m => start(m, "notation")} /></>
            : screen === "vision" ? <>{backToWorldLobby}<Vision profile={active} onStart={() => void startVision()} onParentTarget={target => start(parentVisionMission(target), "parentVision")}
              onLab={() => show("vision-lab")}
              onOrient={side => void orient(side)} onCoordinates={shown => void coordinates(shown)} onToday={() => show("today")} /></>
            : screen === "vision-lab" ? <VisionLabLobby profile={active} clock={visit ? { sessionId: visit, today: localDate() } : undefined}
              onStart={card => start(missionById(card.id), "vision-lab")} onBack={() => show("vision")} />
            : screen === "daily" ? <Daily profile={active} saved={viewedAdventure}
              plan={!active.settings.paused && !viewedAdventure ? adventurePlanFor(active, previewDay) : undefined}
              refreshed={adventurePreview?.refreshed}
              onWorlds={() => show("worlds")} onBack={() => show("today")} onStart={async () => {
                if (!viewedAdventure) {
                  const day = localDate();
                  if (day !== previewDay) {
                    setAdventurePreview({ day, refreshed: true });
                    return;
                  }
                  if (!await persist(s => ensureAdventure(s, active.id, day,
                    freshQuestions(active, { today: day, sessionId: `outing:${day}:${active.id}` })))) return;
                }
                const p = activeLearner(current.current), a = p?.adventure;
                if (a && a.cursor < a.missionIds.length) start(missionById(a.missionIds[a.cursor]), "daily", p);
              }} />
            : screen === "puzzles" ? <Puzzles set={viewedPuzzle} paused={active.settings.paused}
              onStart={replay => { if (viewedPuzzle) startPuzzle(viewedPuzzle, replay); }}
              onToday={() => void openDestination("puzzles")} onBack={() => show("practice")} />
            : screen === "profile" || screen === "castle" ? <ExplorerRewards key={`${screen}-${active.id}`} screen={screen}
              profile={active} temporary={temporary} stickerWritePending={savingSticker || savingOuting}
              onTheme={boardTheme => void persist(s => updateProfile(s, active.id, p => ({ ...p, boardTheme })))}
              onJournal={() => void openDestination("journal")}
              onPrizeViewed={id => acknowledgePrize(active.id, id, active.journey.resetId)}
              onEvidence={id => { setEvidence(id); show("journal"); }} />
            : screen === "journal" ? <Journal key={`${active.id}-${evidence}-${journalEventId ?? ""}`} profile={active} evidence={evidence}
              eventId={journalEventId} onClear={() => { setEvidence(null); setJournalEntry(undefined); }} onCastle={() => show("castle")} /> : null}
        </>}
      </fieldset>
    </main>
    <footer className="frame footer"><span><span className="brand-mark" aria-hidden="true" /> Squarelark field guide</span><span><Icon name="device" size={14} /> {temporary ? "Temporary play" : "On this device only"}</span></footer>
  </>;
}
