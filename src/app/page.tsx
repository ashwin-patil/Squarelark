"use client";

import { useEffect, useRef, useState } from "react";
import { activities } from "../game";
import { missionById, worldFor, type Mission } from "../engine";
import {
  createProfile, emptyState, ensureAdventure, loadLearning, localDate, recordEvent, retainHelp, saveLearning,
  type Learner, type LearningState,
} from "../learning";
import { Avatar, Hero, Icon, ProfilePicker, Today, displayName, firstKnight } from "../components/FieldGuide";
import { Castle, Daily, Journal, Worlds } from "../components/ExplorerPages";
import GrownUps from "../components/GrownUps";
import MissionPlayer, { type AttemptEvent } from "../components/MissionPlayer";

type Screen = "profiles" | "today" | "daily" | "worlds" | "castle" | "journal" | "grownups" | "lesson";
type Source = "today" | "worlds" | "daily";
type Outing = {
  key: string; profileId: string; mission: Mission; source: Source; sessionId: string;
  adventureId?: string; title: string; firstTrophy: boolean; introduced: boolean;
};
const labels = { today: "Today", daily: "Daily adventure", worlds: "Explore worlds", castle: "Treasure room", journal: "Practice journal", grownups: "Grown-ups" } as const;
const tabIcons = { today: "flag", daily: "trail", worlds: "leaf", castle: "castle", journal: "book", grownups: "device" } as const;
const destinations = Object.keys(labels) as (keyof typeof labels)[];
const activeLearner = (s: LearningState | null) => s?.profiles.find(p => p.id === s.activeId);

export default function Home() {
  const [state, setState] = useState<LearningState | null>(null);
  const current = useRef<LearningState | null>(null);
  const [screen, setScreen] = useState<Screen>("profiles");
  const [world, setWorld] = useState(worldFor("piece"));
  const [evidence, setEvidence] = useState<string | null>(null);
  const [outing, setOuting] = useState<Outing | null>(null);
  const ongoing = useRef<Outing | null>(null);
  const sessions = useRef(new Map<string, string>());
  const [saving, setSaving] = useState(false);
  const busy = useRef(false);
  const savedFocus = useRef<HTMLElement | null>(null);
  const [temporary, setTemporary] = useState(false);
  const [storageError, setStorageError] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);
  const focusMain = useRef(false);
  const active = activeLearner(state);
  useEffect(() => {
    let mounted = true;
    async function open() {
      let restored: LearningState;
      try { restored = await loadLearning(); } catch {
        if (!mounted) return;
        restored = emptyState(); setTemporary(true);
      }
      if (!mounted) return;
      current.current = restored; setState(restored); setScreen(activeLearner(restored) ? "today" : "profiles");
    }
    void open(); return () => { mounted = false; };
  }, []);
  useEffect(() => {
    if (focusMain.current) (document.getElementById("page-title") ?? document.getElementById("hero-title"))?.focus();
  }, [screen, outing?.key, evidence, refreshKey]);
  useEffect(() => {
    if (saving || !savedFocus.current) return;
    const node = savedFocus.current;
    savedFocus.current = null;
    if (node.isConnected && !node.matches(":disabled") && document.activeElement === document.body) node.focus({ preventScroll: true });
  }, [saving]);
  function show(next: Screen) {
    if (next !== "lesson") { ongoing.current = null; setOuting(null); }
    focusMain.current = true; setScreen(next);
  }
  async function persist(change: (s: LearningState) => LearningState) {
    if (!current.current || busy.current) return false;
    savedFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    busy.current = true; setSaving(true);
    try {
      const next = change(current.current);
      const saved = temporary ? { ...next, revision: next.revision + 1 } : await saveLearning(next);
      current.current = saved; setState(saved); setStorageError(""); return true;
    } catch (error) {
      setStorageError(error instanceof Error ? `Change not saved. ${error.message}` : "Change not saved. This device’s storage may be full or unavailable.");
      return false;
    } finally { busy.current = false; setSaving(false); }
  }
  async function readLatest() {
    if (busy.current) return;
    busy.current = true; setSaving(true);
    try {
      const saved = await loadLearning(), learner = activeLearner(saved);
      const previousId = current.current?.activeId;
      current.current = saved; setState(saved); setStorageError(""); setTemporary(false);
      const a = ongoing.current;
      if (!learner || previousId !== learner.id || (a && (a.profileId !== learner.id || learner.settings.paused ||
        a.adventureId && (learner.adventure?.id !== a.adventureId || learner.adventure?.missionIds[learner.adventure.cursor] !== a.mission.id)))) {
        show(learner ? "today" : "profiles");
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
  async function openTab(next: keyof typeof labels) {
    if (busy.current) return;
    const p = activeLearner(current.current);
    if (next === "daily" && p && !p.settings.paused) {
      const a = p.adventure, today = localDate();
      const finishedEarlier = a && a.cursor === a.missionIds.length && a.localDate !== today &&
        p.history.findLast(e => e.sessionId === a.id && e.outcome === "completed")?.localDate !== today;
      if ((!a || finishedEarlier) && !await persist(s => ensureAdventure(s, p.id))) return;
    }
    if (next === "journal") setEvidence(null);
    show(next);
  }
  function start(m: Mission, source: Source, p: Learner | undefined = activeLearner(current.current)) {
    if (!p || p.settings.paused || busy.current) return;
    const a = source === "daily" ? p.adventure : null;
    if (source === "daily" && (!a || a.missionIds[a.cursor] !== m.id)) return;
    if (!sessions.current.has(p.id)) sessions.current.set(p.id, crypto.randomUUID());
    const next = {
      key: crypto.randomUUID(), profileId: p.id, mission: m, source, sessionId: a?.id ?? sessions.current.get(p.id)!,
      adventureId: a?.id, firstTrophy: m.id === firstKnight?.id && !p.completed[m.id],
      introduced: p.introduced.includes(m.kind) && !(a && a.cursor === 0 && a.introducedKind === m.kind),
      title: a ? `Daily adventure · Stop ${a.cursor + 1} of ${a.missionIds.length}` : source === "today"
        ? `The Knight Trail · Stop ${activities.findIndex(item => item.id === m.id) + 1} of ${activities.length}` : worldFor(m.kind),
    };
    ongoing.current = next; setOuting(next); show("lesson");
  }
  async function record(a: Outing, events: AttemptEvent[]) {
    if (ongoing.current?.key !== a.key || current.current?.activeId !== a.profileId) return false;
    return persist(s => events.reduce((s, event) => recordEvent(s, a.profileId, {
      ...event, activityId: a.mission.id, sessionId: a.sessionId, adventureId: a.adventureId,
    }), s));
  }
  function continueOuting(a: Outing) {
    const p = activeLearner(current.current);
    if (!p || p.id !== a.profileId || ongoing.current?.key !== a.key) return;
    if (a.source === "today") { const m = activities.find(item => !p.completed[item.id]); if (m) { start(missionById(m.id), "today", p); return; } }
    if (a.source === "daily" && p.adventure?.id === a.adventureId) {
      const id = p.adventure?.missionIds[p.adventure.cursor];
      if (id) { start(missionById(id), "daily", p); return; }
    }
    show(a.source);
  }
  const lesson = active && screen === "lesson" && outing?.profileId === active.id ? outing : null;
  return <><a className="skip" href="#main">Skip to adventure</a>
    <header className="mast"><div className="frame mast-inner"><div className="wordmark"><span className="brand-mark"><Icon name="bird" size={31} /></span>Squarelark</div>
      {active && screen !== "profiles" ? <button className="switcher" disabled={saving} onClick={() => show("profiles")} aria-label={`Switch profile: ${displayName(active)}`}>
        <Avatar animal={active.avatar} /><span>{displayName(active)}</span><svg width="12" height="9" viewBox="0 0 12 9" aria-hidden="true"><path d="m2 2 4 4 4-4" fill="none" stroke="currentColor" strokeWidth="2" /></svg>
      </button> : <span className="local-label"><span className="status-dot" /> Local play</span>}</div></header>
    <main className="frame main" id="main">
      {temporary && <p className="storage-warning" role="status"><strong>Temporary play — not saved.</strong> We couldn’t read this device’s explorers. Any play here will disappear on reload. Existing saved explorers are not being changed.</p>}
      {storageError && <div className="storage-warning" role="alert"><p>{storageError}</p><p>Try your action again. If another tab changed your explorers, read the latest progress first.</p>
        <button className="secondary" disabled={saving} onClick={() => void readLatest()}>Read latest saved progress</button></div>}
      <fieldset className="save-guard" disabled={saving} aria-label="Adventure" aria-busy={saving}>
        {!state ? <p className="loading" role="status">Opening your field guide…</p> : <>
          {active && screen !== "profiles" && screen !== "lesson" && <nav className="guide-tabs" aria-label="Field guide sections">
            {destinations.map(s => <button key={s} onClick={() => void openTab(s)} aria-current={screen === s ? "page" : undefined}><Icon name={tabIcons[s]} size={16} />{labels[s]}</button>)}
          </nav>}
          {active?.settings.paused && screen !== "profiles" && <p className="storage-warning" role="status">Play is paused for {active.name}. Your journal and castle are still here. A grown-up can resume play in settings.</p>}
          {lesson && active ? <MissionPlayer key={lesson.key} mission={lesson.mission} trail={lesson.title} introduced={lesson.introduced} firstTrophy={lesson.firstTrophy}
            initialHelp={active.pendingHelp[lesson.mission.id]} onHelp={mode => {
              if (ongoing.current?.key !== lesson.key || current.current?.activeId !== lesson.profileId) return Promise.resolve(false);
              return persist(s => retainHelp(s, lesson.profileId, lesson.mission.id, mode));
            }}
            back={lesson.source === "today" ? "Back to Today" : lesson.source === "daily" ? "Back to daily adventure" : "Back to worlds"}
            onBack={() => show(lesson.source)} onRecord={events => record(lesson, events)} onNext={() => continueOuting(lesson)} />
            : screen === "grownups" ? <><GrownUps key={`${active?.id}-${refreshKey}`} state={state} temporary={temporary} profile={active} onStore={persist} onProfiles={() => show("profiles")}
              onJournal={() => void openTab("journal")} onCastle={() => show("castle")} onReplaced={() => { sessions.current.clear(); show("profiles"); }} />
              {!active && <button className="back-action section-gap" onClick={() => show("profiles")}>Back to explorers</button>}</>
            : !active || screen === "profiles" ? <><Hero today={false} decorated={false} /><ProfilePicker state={state} onChoose={choose} onCreate={create} />
              <button className="text-action section-gap" onClick={() => show("grownups")}><Icon name="device" size={16} /> Grown-ups: settings and restore</button></>
            : screen === "today" ? <><Hero today decorated={!!(firstKnight && active.completed[firstKnight.id])} /><Today profile={active} onStart={a => start(missionById(a.id), "today")} /></>
            : screen === "worlds" ? <Worlds profile={active} world={world} onWorld={setWorld} onStart={m => start(m, "worlds")} />
            : screen === "daily" ? <Daily profile={active} onWorlds={() => show("worlds")} onStart={() => {
              const a = active.adventure; if (a && a.cursor < a.missionIds.length) start(missionById(a.missionIds[a.cursor]), "daily");
            }} />
            : screen === "castle" ? <Castle profile={active} onEvidence={id => { setEvidence(id); show("journal"); }} />
            : screen === "journal" ? <Journal key={`${active.id}-${evidence}`} profile={active} evidence={evidence} onClear={() => setEvidence(null)} onCastle={() => show("castle")} /> : null}
        </>}
      </fieldset>
    </main>
    <footer className="frame footer"><span><Icon name="bird" size={17} /> Squarelark field guide</span><span><Icon name="device" size={14} /> {temporary ? "Temporary play" : "On this device only"}</span></footer>
  </>;
}
