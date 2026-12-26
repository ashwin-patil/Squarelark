import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import { endgameConcept } from "../endgame";
import { advancedAdvice } from "../advanced";
import { mastersStart, mastersTopic } from "../masters";
import { strategyIdeas, strategyIdeaNames } from "../strategy";
import { badgeCriteria, challengeTopics, isFluency, missionById, skillName, skills, towerTrails, visionRoundSize, worldDefinitions, type Kind, type Mission } from "../engine";
import { questionFor, questionMission } from "../practiceInstances";
import { foundationTopics, pieceTopics } from "../curriculum";
import { boardSquares, isDark, squares, type Orientation } from "../game";
import { boardThemes, localDate, milestoneRules, practice, starsFor, type AdventurePlan, type BoardTheme, type Learner, type LearningEvent, type OutingRole } from "../learning";
import { celebrationsFor, currentStreakFor } from "../celebrations";
import { stopsFor } from "../journey";
import { castleProgress } from "../rewardProgress";
import { rankProgressFor } from "../stars";
import type { DailyPuzzleSet } from "../dailyPuzzles";
import { openingCardFor, openingTopic, openingTopicNames } from "../openingAcademy";
import { Avatar, CoordinateLabelsToggle, displayName, firstKnight, Icon, OrientationPicker, PieceArt, titleCase } from "./FieldGuide";
import { DailySticker } from "./DailySticker";
import rewardStyles from "./Rewards.module.css";
export { JourneyMap } from "./journey-map/JourneyMap";

export const kindNames: Record<Kind, string> = {
  masters: "Choose a puzzle",
  strategy: "Compare plans",
  mixed: "Mixed puzzles",
  endgame: "Endgame Playground",
  defense: "Defense and king safety",
  opening: "Opening activities",
  notation: "Read the Move",
  treasure: "Piece values and exchanges",
  "vision-lab": "Chess Vision Lab",
  piece: "Meet the Pieces", movement: "Piece movement patterns", coordinate: "Board Explorer", knight: "Hungry Knight", rook: "Rook Treasure Hunt",
  bishop: "Bishop Maze", danger: "Danger Detective", fork: "Double Trouble", pawn: "Pawn Race",
  interaction: "Attack, defense and exchange games", tactic: "Tactics and king safety",
};
export function PageTitle({ eyebrow, title, children }: { eyebrow: string; title: string; children?: React.ReactNode }) {
  return <div className="lesson-top page-heading"><p className="eyebrow"><Icon name="book" size={16} /> {eyebrow}</p>
    <h1 id="page-title" tabIndex={-1}>{title}</h1>{children && <div className="lede">{children}</div>}</div>;
}

function focusVisionActivities(heading: HTMLHeadingElement | null) {
  heading?.focus({ preventScroll: true });
  heading?.scrollIntoView({ block: "start" });
}

export function Worlds({ profile, world, onWorld, onStart, onVision, onNotation, sessionId, onAdventure, trail }: {
  profile: Learner; world: string; onWorld: (world: string) => void; onStart: (m: Mission) => void;
  onVision: () => void; onNotation: () => void; sessionId?: string; onAdventure: () => void; trail?: React.ReactNode;
}) {
  const [stretch, setStretch] = useState(false);
  const [declined, setDeclined] = useState(false);
  const warmUps = useRef<HTMLButtonElement>(null);
  const worldHeading = useRef<HTMLHeadingElement>(null);
  const focusGuided = useRef(false);
  const focusVision = useRef(false);
  useEffect(() => {
    if (focusVision.current) {
      focusVision.current = false;
      focusVisionActivities(worldHeading.current);
    } else if (focusGuided.current) {
      worldHeading.current?.focus();
      focusGuided.current = false;
    }
  }, [world]);
  const selectedWorld = worldDefinitions.find(definition => definition.name === world);
  if (!selectedWorld) throw new Error(`Unknown world: ${world}`);
  const missions = selectedWorld.activities;
  const fluencyBoards = missions.filter(isFluency);
  const mysteries = fluencyBoards.filter(m => m.task.kind === "identify");
  const worldId = selectedWorld.id;
  const groups = [...new Set(missions.map(m => m.kind))];
  const endgames = missions.filter(m => m.kind === "endgame");
  const puzzles = missions.filter(m => m.kind === "masters");
  const suspended = puzzles.filter(m => m.replies && mastersStart(profile.history, m.id));
  const advice = puzzles.length && sessionId ? advancedAdvice(profile, { today: localDate(), sessionId }) : [];
  const suggestion = puzzles.find(m => m.stretch && !profile.pendingHelp[m.id] &&
    !profile.history.some(event => event.activityId === m.id) &&
    advice.some(a => a.topic === mastersTopic(m) && a.ready &&
      a.rows.some(row => row.independent && row.event.activityId === m.source)));
  function atlasHeading(kind: Kind) {
    if (kind === "mixed") return worldId === "patterns" ? "Spot the pattern" : "Mixed puzzles";
    if (kind === "defense") return worldId === "guardian" ? "Protect a piece" : "Escape check and castle";
    if (kind === "tactic" && !missions.some(m => m.kind === kind && m.topic === "king-safety")) return "Tactics";
    if (kind !== "interaction") return kindNames[kind];
    const topics = challengeTopics.interaction.filter(topic => missions.some(m => m.kind === kind && m.topic === topic.id));
    return topics.length === 1 ? `${topics[0].name} games` : topics.map(topic => topic.name).join(" · ");
  }
  function links(missions: Mission[]) {
    return <div className="mission-grid">{missions.map(m => <button className="mission-link" disabled={profile.settings.paused} key={m.id} onClick={() => onStart(m)}>
      <strong>{m.title}</strong><span>{profile.completed[m.id] ? <><Icon name="replay" size={14} /> Revisit</> : <><Icon name="arrow" size={14} /> Explore</>}</span>
    </button>)}</div>;
  }
  return <><PageTitle eyebrow="The field atlas" title="Explore the worlds">Pick any trail. You don’t have to finish one world to visit another.</PageTitle>
    <div className={trail ? "world-trail-layout" : undefined}>
      {trail}
      <div>{trail && <h2>Browse the activity catalog</h2>}
        <div className="world-grid" role="group" aria-label="Worlds">{worldDefinitions.map(definition => <button key={definition.id} type="button" className="world-card" aria-pressed={world === definition.name} onClick={() => {
          if (trail && definition.id === "vision") {
            if (world === definition.name) {
              focusVisionActivities(worldHeading.current);
              return;
            }
            focusVision.current = true;
          }
          onWorld(definition.name);
        }}>
          <span className="world-emblem"><PieceArt piece={definition.art} /></span><span className="world-card-copy"><small>{definition.level}</small><strong>{definition.name}</strong></span>
          {world === definition.name && <Icon name="check" size={16} />}</button>)}</div>
      </div>
    </div>
    <section className="paper section-gap" aria-label={`Activities in ${world}`}><p className="eyebrow"><Icon name="flag" size={16} /> {selectedWorld.level}</p>
      <h2 ref={worldHeading} tabIndex={-1}>{selectedWorld.name}</h2>
      {selectedWorld.id === "vision" && <>
        <div className="atlas-section"><h3>Vision practice</h3><p className="lede">Put those board clues together. Play a short round from either side.</p>
          <div className="actions-row"><button className="secondary" onClick={onVision}>Open Vision practice <Icon name="arrow" size={16} /></button></div>
        </div>
        <div className="atlas-section"><h3>Read the Move</h3><p className="lede">Optional: try reading a move or a game record. All four stages are open.</p>
          <button className="secondary" onClick={onNotation}>Open Read the Move <Icon name="arrow" size={16} /></button></div>
      </>}
      {groups.filter(kind => kind !== "movement" && kind !== "notation").map(kind => <div key={kind} className="atlas-section"><h3>{atlasHeading(kind)}</h3>
        {kind === "masters" ? <>
          <p className="lede">Take your time. Try one move or follow a reply. Hints are always welcome.</p>
          <div className="actions-row">{suspended.map(m =>
            <button className="primary" key={m.id} disabled={profile.settings.paused} onClick={() => onStart(m)}>Resume {m.title}</button>)}</div>
          {suggestion && !declined ? <>
            <p>You tried an idea on a new board. Try a stretch puzzle: {suggestion.title}.</p>
            <div className="actions-row">
              <button className="primary" disabled={profile.settings.paused} onClick={() => onStart(suggestion)}>Try {suggestion.title}</button>
              <button className="secondary" onClick={() => {
                setDeclined(true); setStretch(false); warmUps.current?.focus();
              }}>Not now</button>
            </div>
          </> : <p>Try a warm-up or pick a bigger puzzle whenever you like.</p>}
          <div role="group" aria-label="Puzzle difficulty" className="actions-row">
            <button ref={warmUps} className={stretch ? "secondary" : "primary"} aria-pressed={!stretch} onClick={() => setStretch(false)}>Warm-ups</button>
            <button className={stretch ? "primary" : "secondary"} aria-pressed={stretch} onClick={() => setStretch(true)}>Stretch puzzles</button>
            <button className="secondary" onClick={() => {
              focusGuided.current = true; onWorld("Pattern Academy");
            }}>See guided patterns</button>
            <button className="secondary" onClick={onAdventure}>Back to Adventure</button>
          </div>
          <h4>{stretch ? "Stretch puzzles" : "Warm-ups"}</h4>
          {links(puzzles.filter(m => !!m.stretch === stretch && !suspended.includes(m)))}
        </> : kind === "endgame" ? <>
          <p className="lede">Start with a king and a pawn. Each pair shows one way, then lets you try a different board.</p>
          {[...new Set(endgames.map(endgameConcept))].map(topic => <section key={topic} className="piece-topic">
            <h4>{skillName(`endgame-${topic}`)}{(topic === "opposition" || topic === "rook-mate") && " (optional)"}</h4>
            {links(endgames.filter(m => endgameConcept(m) === topic))}
          </section>)}
        </> : kind === "strategy" ? <>
          <p className="lede">Look at two plans and one possible reply. Then try the idea on another board.</p>
          {strategyIdeas.filter(idea => missions.some(m => m.kind === "strategy" && m.idea === idea)).map(idea => <section key={idea} className="piece-topic">
            <h4>{strategyIdeaNames[idea]}</h4>
            {links(missions.filter(m => m.kind === "strategy" && m.idea === idea))}
          </section>)}
        </> : kind === "coordinate" ? foundationTopics.map(topic => <section key={topic.title} className="board-topic"><h4>{topic.title}</h4>
          {links(topic.activities.map(missionById))}</section>)
        : kind === "piece" ? pieceTopics.filter(topic => missions.includes(topic.activities[0])).map(({ piece, activities }) => {
          const next = activities.find(m => !profile.completed[m.id]);
          const count = activities.filter(m => m.kind === "movement" && profile.completed[m.id]).length;
          const fluency = fluencyBoards.filter(m => m.piece === piece && m.task.kind !== "identify");
          return <Fragment key={piece}>
            <section className="piece-topic"><h4>{titleCase(piece)}</h4>
              <p>{count} of 4 movement games explored. Meet the shape, follow an arrow, then try your own paths and star choices.</p>
              {next && <button className="secondary" disabled={profile.settings.paused} onClick={() => onStart(next)}>
                {activities.some(m => profile.completed[m.id]) ? "Continue" : "Start"} {titleCase(piece)} <Icon name="arrow" size={16} /></button>}
              {links(activities)}
            </section>
            {!!fluency.length && <section className="piece-topic"><h4>{titleCase(piece)} movement fluency</h4>
              <p>Copy a path, choose without arrows, then try these moves on a crowded board. Play any board in any order.</p>
              {links(fluency)}
            </section>}
          </Fragment>;
        }) : kind === "opening" ? Object.entries(openingTopicNames).map(([topic, title]) =>
          <section key={topic} className="piece-topic"><h4>{title}</h4>
            {links(missions.filter(m => m.kind === "opening" && openingTopic(openingCardFor(m.id)) === topic))}
          </section>)
        : kind === "interaction" || kind === "tactic" ? challengeTopics[kind].map(topic => {
          const activities = missions.filter((mission): mission is Extract<Mission, { kind: "interaction" | "tactic" }> =>
            mission.kind === kind && mission.topic === topic.id);
          if (!activities.length) return null;
          const count = activities.filter(mission => profile.completed[mission.id]).length;
          return <section key={topic.id} className="piece-topic"><h4>{topic.name}</h4>
            <p>{topic.hint} {count} of {activities.length} games explored.</p>{links(activities)}</section>;
        }) : links(missions.filter(mission => mission.kind === kind))}
      </div>)}
      {!!mysteries.length && <section className="atlas-section piece-topic" aria-labelledby="world-mystery-footprints">
        <h3 id="world-mystery-footprints">Mystery Footprints</h3>
        <p>Look at the marked squares. Choose the piece or pieces that fit the clues.</p>
        {links(mysteries)}
      </section>}
    </section></>;
}

export function Vision({ profile, onStart, onParentTarget, onOrient, onCoordinates, onToday, onLab }: {
  profile: Learner; onStart: () => void; onParentTarget: (target: string) => void; onOrient: (orientation: Orientation) => void; onToday: () => void;
  onCoordinates: (shown: boolean) => void; onLab: () => void;
}) {
  const { orientation, round } = profile.vision;
  const complete = round?.cursor === visionRoundSize;
  const [target, setTarget] = useState("a4");
  return <><PageTitle eyebrow="Vision Valley · Play anytime" title="Vision practice">
    Read or listen to a letter and number. Tap where they meet to place a marker. You’re finding a square, not making a chess move.
  </PageTitle><div className="spread">
    <section className="paper"><h2>{complete ? "Round complete!" : round ? "Your round is waiting" : "Find four squares"}</h2>
      <p className="lede">{round ? `${round.cursor} of ${visionRoundSize} markers placed.` : "Try at your own pace. Leave anytime and pick up where you stopped."}</p>
      <OrientationPicker orientation={orientation} onChange={onOrient} disabled={profile.settings.paused} />
      <CoordinateLabelsToggle shown={profile.vision.showCoordinates} onChange={onCoordinates} disabled={profile.settings.paused} />
      <div className="actions-row"><button className="primary" disabled={profile.settings.paused} onClick={onStart}>
        {complete ? "Play another round" : round ? "Resume round" : "Start round"} <Icon name="arrow" size={16} /></button>
        <button className="text-action" onClick={onToday}>{complete ? "Done for now" : "Back to Adventure"}</button></div>
    </section>
    <aside className="field-note"><h2>Same square, new view</h2><p>Turn the board to see it from the other side. The letters and numbers turn with it, but a4 is still a4.</p>
      <p className="lede">A grown-up can call out the square, too. You can play without sound.</p></aside>
  </div><section className="paper section-gap">
    <h2>Look, remember, and spot patterns</h2>
    <p>Try small chess boards, with time to look and no timer.</p>
    <button className="secondary" type="button" onClick={onLab}>Chess Vision Lab <Icon name="arrow" size={16} /></button>
  </section><div className="spread section-gap">
    <section className="paper"><h2>Grown-up chooses a square</h2>
      <p className="lede">Choose a target before handing over. The learner will see the coordinate prompt, but the board won’t reveal its answer.</p>
      <label className="vision-target-picker">Target coordinate<select value={target} disabled={profile.settings.paused} onChange={event => setTarget(event.target.value)}>
        {squares.map(square => <option key={square} value={square}>{square}</option>)}
      </select></label>
      <div className="actions-row"><button className="primary" disabled={profile.settings.paused} onClick={() => onParentTarget(target)}>Hand over the board <Icon name="arrow" size={16} /></button></div>
      <p className="play-note">This practice is saved for {profile.name}. The target is not shown in the journal until after placement.</p>
    </section>
    <FreeVisionBoard showCoordinates={profile.vision.showCoordinates} onCoordinates={onCoordinates} paused={profile.settings.paused} />
  </div></>;
}

function FreeVisionBoard({ showCoordinates, onCoordinates, paused }: {
  showCoordinates: boolean; onCoordinates: (shown: boolean) => void; paused: boolean;
}) {
  const [orientation, setOrientation] = useState<Orientation>("white");
  const [marker, setMarker] = useState<string | null>(null);
  return <details className="paper free-board-panel"><summary>Explore the board</summary><h2>Free board</h2>
    <p className="lede">Place or move a marker anywhere. Free-board play is just for exploring; it doesn’t change saved practice or mastery.</p>
    <OrientationPicker orientation={orientation} onChange={setOrientation} />
    <CoordinateLabelsToggle shown={showCoordinates} onChange={onCoordinates} disabled={paused} />
    <div className="board free-board" role="group" aria-label={`${titleCase(orientation)}-facing free board`}>
      {boardSquares(orientation).map((square, index) => <button key={square} type="button" className={`square ${isDark(square) ? "dark" : "light"}`}
        aria-label={`${square}, ${isDark(square) ? "dark" : "light"} square${marker === square ? ", marker placed" : ""}`}
        aria-pressed={marker === square} onClick={() => setMarker(square)}>
        {showCoordinates && index % 8 === 0 && <span className="rank" aria-hidden="true">{square[1]}</span>}
        {showCoordinates && index >= 56 && <span className="file" aria-hidden="true">{square[0]}</span>}
        {marker === square && <span className="placed-marker" aria-hidden="true"><Icon name="spark" size={21} /></span>}
      </button>)}
    </div>
    <p className="play-note" aria-live="polite">{marker ? `Marker on ${marker}.` : "Choose any square to place a marker."}</p>
    <div className="actions-row"><button className="text-action" disabled={!marker} onClick={() => setMarker(null)}>Clear marker</button></div>
  </details>;
}

const outingLabels: Record<OutingRole, string> = {
  "warm-up": "Warm-up", guided: "Guided review", revisit: "Try again", learn: "Learn",
  practice: "Board practice", puzzle: "Puzzle",
};

export function Daily({ profile, saved, plan, refreshed, onStart, onWorlds, onBack }: {
  profile: Learner; saved: Learner["adventure"]; plan?: AdventurePlan;
  refreshed?: boolean;
  onStart: () => void; onWorlds: () => void; onBack: () => void;
}) {
  const a = saved ?? plan;
  const cursor = saved?.cursor ?? 0;
  const complete = !!a && cursor === a.missionIds.length;
  const title = (id: string) => questionMission(id, questionFor(saved, id)).title;
  return <><PageTitle eyebrow="A little of each" title="Daily adventure">An optional short outing for {profile.name}. Try one stop, or a few, at your own pace.</PageTitle>
    {refreshed && <p role="status">A new day started. Here are today’s stops. Start when you’re ready.</p>}
    {!a ? <div className="paper"><h2>No outing started yet</h2><p className="lede">Resume play in grown-up settings to open this explorer’s adventure.</p></div> :
      <div className="spread"><section className="paper"><p className="eyebrow"><Icon name={complete ? "flag" : "trail"} size={16} /> {complete ? "At the trailhead" : "Your route"}</p>
        <h2>{complete ? "Adventure complete!" : title(a.missionIds[cursor])}</h2>
        <p className="lede">{complete ? "That’s the last stop. Your adventure is tucked into your journal. Rest here, or explore a favorite world for fun." : `Stop ${cursor + 1} of ${a.missionIds.length}. No timer. Leave anytime and your next stop will be waiting.`}</p>
        <div className="milestones" aria-hidden="true">{a.missionIds.map((id, i) => <span key={`${id}-${i}`} className={cursor > i ? "filled" : ""} />)}</div>
        <p className="progress-label">{cursor} of {a.missionIds.length} stops explored{saved && ` · Started ${saved.localDate}`}</p>
        {complete ? <button className="primary" onClick={onWorlds}>Explore for fun <Icon name="arrow" size={16} /></button> :
          <button className="primary" disabled={profile.settings.paused} onClick={onStart}>{cursor ? "Resume daily adventure" : "Start daily adventure"} <Icon name="arrow" size={16} /></button>}
      </section><aside className="field-note"><p className="eyebrow"><Icon name="book" size={16} /> Outing map</p><h2>Your stops</h2>
        <ol className="trail-overview">{a.missionIds.map((id, i) => <li key={`${id}-${i}`} aria-current={i === cursor ? "step" : undefined}><span>{i < cursor ? <Icon name="check" size={16} /> : i + 1}</span><div><strong>{title(id)}</strong>
          <small>{a.roles && `${outingLabels[a.roles[i]]} · `}{i < cursor ? "Explored" : i === cursor ? "Up next" : "Ahead"}</small></div></li>)}</ol>
      </aside></div>}
    <button className="back-action section-gap" onClick={onBack}>{complete ? "Back to Adventure" : "Not now"}</button></>;
}

function useLocalDay() {
  const [today, setToday] = useState(localDate);
  useEffect(() => {
    const refresh = () => setToday(localDate());
    const interval = window.setInterval(refresh, 1000);
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, []);
  return today;
}

export function Puzzles({ set, paused, onStart, onToday, onBack }: {
  set: DailyPuzzleSet | undefined; paused: boolean;
  onStart: (replay: boolean) => void; onToday: () => void; onBack: () => void;
}) {
  const today = useLocalDay();
  const complete = set?.cursor === 3;
  const labels = { starter: "Board practice", "warm-up": "Warm-up", detective: "Detective revisit",
    transfer: "Try it on a new board", reinforcement: "Guided warm-up", "try-again": "Try a different board" };
  return <><PageTitle eyebrow="Three little challenges" title="Daily Puzzles">
    A quick board break, separate from Daily adventure. Leave anytime and pick up where you stopped.
  </PageTitle>{set ? <div className="spread">
    <section className="paper">
      <h2>{complete ? "Puzzles complete!" : "Your puzzle set"}</h2>
      <p className="progress-label">{set.cursor} of 3 solved · Set date <time dateTime={set.localDate}>{set.localDate}</time></p>
      <p className="lede">{complete ? "Replay these boards for fun. Replays do not change your saved progress." :
        set.localDate !== today ? "This is your saved set from another day. Finish it at your own pace." :
        "Try one puzzle at a time. Hints are there if you want them."}</p>
      <div className="actions-row">
        <button className="primary" disabled={paused} onClick={() => onStart(complete)}>
          {complete ? "Replay puzzles" : set.cursor ? "Resume puzzles" : "Start puzzles"} <Icon name="arrow" size={16} />
        </button>
        {complete && set.localDate !== today &&
          <button className="secondary" disabled={paused} onClick={onToday}>Open today’s puzzle set</button>}
      </div>
    </section>
    <aside className="field-note"><h2>Three boards</h2><ol className="trail-overview" role="list">
      {set.steps.map(({ activityId, purpose }, i) => <li key={activityId} aria-current={i === set.cursor ? "step" : undefined}>
        <span>{i < set.cursor ? <Icon name="check" size={16} /> : i + 1}</span>
        <div><strong>{labels[purpose]}</strong><small>{questionMission(activityId, questionFor(set, activityId)).title}</small>
          <small>{i < set.cursor ? "Solved" : i === set.cursor ? "Up next" : "Ahead"}</small></div>
      </li>)}
    </ol></aside>
  </div> : <div className="paper">{paused
    ? <p>Resume play in grown-up settings to open this explorer’s puzzles.</p>
    : <button className="primary" onClick={onToday}>Open today’s puzzle set</button>}</div>}
  <button className="back-action section-gap" onClick={onBack}>Back to practice</button></>;
}

function CastleArt({ towers, pennant, lights }: { towers: number; pennant: boolean; lights: number }) {
  const positions = [[160, 28], [78, 55], [242, 55], [119, 68], [37, 76], [283, 76]];
  return <svg className="castle-picture" viewBox="0 0 360 150" role="img" aria-label={`Your castle with ${towers} trail ${towers === 1 ? "tower" : "towers"}, ${lights} lit badge windows${pennant ? " and a golden pennant" : ""}`}>
    <circle cx="280" cy="38" r="20" fill="#eed19a" /><path d="M0 104Q75 57 150 88T360 71v79H0Z" fill="#acbd99" /><path d="M0 127q98-47 203-21 73 12 157-3v47H0Z" fill="#7fa388" />
    <path d="m105 133 1-52 8 1V72h10v10h12V72h10v10h12V72h10v10h12V72h10v10h12V72h10v10h12V72h10v10h13v51z" fill="#e1ce9f" stroke="#416650" strokeWidth="2" />
    {positions.slice(0, towers).map(([x, y], i) =>
      <g key={x} transform={`translate(${x} ${y})`}><path d={`M0 0h8v6h6V0h8v6h6V0h8v18l-4 5v${111-y}H4V23l-4-5z`} fill={i ? "#e1ce9f" : "#f1e4be"} stroke="#416650" strokeWidth="2" /><path d="M14 37v-5q4-8 8 0v5z" fill="#63846b" /></g>
    )}
    {pennant && <g><path d="M178 30V6" stroke="#365846" strokeWidth="2" /><path d="M179 6q12-3 23 2l-5 5 5 4q-12-5-23-1z" fill="#e8aa41" stroke="#8e642a" /></g>}
    {Array.from({ length: 10 }, (_, i) => <rect key={i} x={112 + i * 13} y="104" width="6" height="9" rx="3" fill={i < lights ? "#ffd46e" : "#718973"} stroke="#5d775f" />)}
    <path d="M166 135v-13q11-20 23 0v13zm-42 15q14-12 42-16h23q-21 8-24 16z" fill="#b3976a" />
  </svg>;
}
type RewardProps = {
  profile: Learner; temporary: boolean; stickerWritePending: boolean;
  onEvidence: (id: string) => void; onPrizeViewed: (id: string) => Promise<boolean>;
};

export function PracticeStreak({ profile }: { profile: Learner }) {
  const today = useLocalDay();
  const days = useMemo(() => currentStreakFor(profile, today), [profile, today]);
  return <span className="practice-streak">
    <span className="sr-only">Current practice </span>Streak: {days}<span className="sr-only"> {days === 1 ? "day" : "days"}</span>
  </span>;
}

function BoardThemes({ theme, onTheme }: { theme: BoardTheme; onTheme: (theme: BoardTheme) => void }) {
  return <section className="paper section-gap" aria-labelledby="theme-heading">
    <h2 id="theme-heading">Board theme</h2>
    <div className={rewardStyles.themes}>{boardThemes.map(name =>
      <button key={name} type="button" className="secondary" aria-pressed={theme === name}
        onClick={() => { if (theme !== name) onTheme(name); }}>
        <span className={rewardStyles.preview} data-board-theme={name} aria-hidden="true">
          <span><PieceArt piece="pawn" /></span><span className="black-piece"><PieceArt piece="knight" /></span>
          <span /><span />
        </span>
        {titleCase(name)}{theme === name && <Icon name="check" size={16} />}
      </button>,
    )}</div>
    <button type="button" className="text-action" disabled={theme === "meadow"} onClick={() => onTheme("meadow")}>
      Restore default (Meadow)
    </button>
  </section>;
}

export function ExplorerRewards({ screen, onTheme, onJournal, ...props }: RewardProps & {
  screen: "profile" | "castle"; onTheme: (theme: BoardTheme) => void; onJournal: () => void;
}) {
  const { profile, temporary } = props;
  const route = stopsFor(profile.journey);
  const { towers, worlds } = castleProgress(profile);
  const { bestStreak, dailyPrizes } = celebrationsFor(profile);
  const pennant = !!firstKnight && !!profile.completed[firstKnight.id];
  const stars = <StarProgress profile={profile} temporary={temporary} bestStreak={bestStreak} />;
  const stickers = <StickerBook {...props} dailyPrizes={dailyPrizes} />;
  if (screen === "profile") return <div className={rewardStyles.profile}>
    <PageTitle eyebrow="Explorer profile" title={displayName(profile)}>
      <span className="buddy-greeting"><Avatar animal={profile.avatar} /> Your {profile.avatar} buddy</span>
    </PageTitle>
    <div className="spread">
      {stars}
      <section className="field-note">
        <p className="eyebrow"><Icon name="trail" size={16} /> Adventure</p><h2>Your Journey</h2>
        <p>{profile.journey.cursor} of {route.length} stops explored on this trip</p>
        <progress className={rewardStyles.journey} value={profile.journey.cursor} max={route.length} aria-label="Journey stops explored" />
        <p>{route[profile.journey.cursor] ? `Next: ${route[profile.journey.cursor].title}` : "You explored the whole route!"}</p>
      </section>
    </div>
    <BoardThemes theme={profile.boardTheme ?? "meadow"} onTheme={onTheme} />
    {stickers}
    <TrophyShelf pennant={pennant} />
    <WorldProgress worlds={worlds} />
    <Badges {...props} />
  </div>;
  return <><PageTitle eyebrow="The treasure room" title="Your castle">A place for keepsakes, earned skills, and the paths you’ve explored.</PageTitle>
    <div className="actions-row"><button className="secondary" onClick={onJournal}><Icon name="book" size={17} /> Practice journal</button></div>
    <section className="castle-banner field-note"><div><p className="eyebrow"><Icon name="castle" size={16} /> {profile.name}’s keep</p>
      <h2>{towers.length ? "Look what you’ve built" : "A little castle awaits"}</h2><p className="lede">Towers count six classic trails, not worlds: board and notation, pieces, routes, pawn races, interactions and tactics. Each earned skill lights a window.</p>
      <p className="play-note">{towers.length} of {towerTrails.length} trail towers · {profile.badges.length} of {skills.length} badge windows{pennant && " · Knight Trail pennant"}</p></div>
      <CastleArt towers={towers.length} pennant={pennant} lights={profile.badges.length} /></section>
    <TrophyShelf pennant={pennant} />
    <div className="section-gap">{stars}</div>
    <WorldProgress worlds={worlds} />
    {stickers}
    <Badges {...props} />
  </>;
}

function TrophyShelf({ pennant }: { pennant: boolean }) {
  return <section className="paper section-gap"><p className="eyebrow"><Icon name="trophy" size={16} /> Keepsakes</p><h2>Trophy shelf</h2>
      {pennant ? <ul className={rewardStyles.shelf}><li className={rewardStyles.trophy}>
        <span className={rewardStyles.trophyArt}><Icon name="trophy" size={30} /></span>
        <div><strong>First knight trophy</strong><p>From your first Hungry Knight solve. It flies a golden pennant on your castle.</p></div>
      </li></ul> : <p>Your first Hungry Knight trophy will have a place here.</p>}
    </section>;
}

function StarProgress({ profile, temporary, bestStreak }: Pick<RewardProps, "profile" | "temporary"> & { bestStreak: number }) {
  const today = useLocalDay();
  const { daily, lifetime, rank } = starsFor(profile, today);
  const rankProgress = rankProgressFor(lifetime);
  const streak = currentStreakFor(profile, today);
  return <section className="paper"><p className="eyebrow"><Icon name="spark" size={16} /> Participation</p><h2>Lark Stars and rank</h2>
      <p className="lede"><strong>{rank}</strong> · {lifetime} total Lark Stars · {daily} today</p>
      {rankProgress.next && <div className={rewardStyles.rank}>
        <p>Next rank: <strong>{rankProgress.next.rank}</strong> at {rankProgress.next.minimum} Lark Stars.</p>
        <progress value={lifetime - rankProgress.floor} max={rankProgress.next.minimum - rankProgress.floor}
          aria-label={`Progress to ${rankProgress.next.rank}`} />
      </div>}
      <p>Lark Stars don’t unlock worlds or measure mastery.</p>
      <p><strong>Current streak:</strong> {streak} practice {streak === 1 ? "day" : "days"} in a row.</p>
      <p><strong>Personal best:</strong> {bestStreak ? `${bestStreak} practice ${bestStreak === 1 ? "day" : "days"} in a row` : "No practice days yet"}.
        {temporary ? " This best is only for this visit." : " Your best stays yours after a break."}</p>
    </section>;
}

function WorldProgress({ worlds }: Pick<ReturnType<typeof castleProgress>, "worlds">) {
  return <section className="paper section-gap"><p className="eyebrow"><Icon name="flag" size={16} /> Places explored</p><h2>World progress</h2>
      <p className="lede">Each world counts its own activities once. These are separate from the six trail towers.</p>
      <ul className={rewardStyles.worlds}>{worlds.map(world => <li className={rewardStyles.world} key={world.id}>
        <strong>{world.name}</strong><small>{world.explored} of {world.total} activities explored</small>
        <progress value={world.explored} max={world.total} aria-label={`${world.name} activities explored`} />
      </li>)}</ul>
    </section>;
}

function StickerBook({ profile, temporary, stickerWritePending, onPrizeViewed, dailyPrizes }:
  RewardProps & Pick<ReturnType<typeof celebrationsFor>, "dailyPrizes">) {
  const viewed = new Set(profile.viewedPrizeIds);
  return <section className="paper section-gap"><p className="eyebrow"><Icon name="book" size={16} /> Daily finds</p><h2>Sticker book</h2>
      {temporary ? <p>Stickers are only collected in saved play.</p> : <>
        <p className="lede">Your first solve of a day adds a sticker, with or without help. There’s no hurry to look.</p>
        {stickerWritePending && <p className="play-note">You can close another sticker when saving finishes.</p>}
        {dailyPrizes.length ? <ul className={rewardStyles.stickers}>{dailyPrizes.toReversed().map(prize =>
          <li key={`${profile.journey.resetId ?? ""}:${prize.id}`}><DailySticker prize={prize} viewed={viewed.has(prize.id)}
            waitingToSave={stickerWritePending} onViewed={() => onPrizeViewed(prize.id)} /></li>,
        )}</ul> : <p>No stickers collected yet.</p>}
      </>}
    </section>;
}

function Badges({ profile, temporary, onEvidence }: RewardProps) {
  return <><section className="paper section-gap"><p className="eyebrow"><Icon name="spark" size={16} /> Skills</p><h2>Mastery badges</h2>
      <p className="lede">Earn each badge by solving three different activities for its skill independently, across at least two sessions. Hints and demonstrations still count as practice.</p>
      <ul className="badge-grid">{skills.map(s => { const badge = profile.badges.find(b => b.id === s.id); return <li key={s.id} className={badge ? "badge earned" : "badge"}>
        <div className="crest"><Icon name={badge ? "trophy" : "spark"} size={21} /></div><div><strong>{s.name}</strong><small>{badge ? "Earned" : "Still exploring"}</small><p>{badgeCriteria(s.id)}</p>
          {badge && <button className="text-action" onClick={() => onEvidence(s.id)}>See evidence for {s.name} <Icon name="arrow" size={14} /></button>}</div></li>; })}</ul>
    </section><section className="paper section-gap"><p className="eyebrow"><Icon name="leaf" size={16} /> Participation</p><h2>Practice keepsakes</h2>
      <p className="lede">These celebrate showing up, not mastery.
        {temporary ? " Temporary keepsakes are not saved." : " They stay yours after a break."}</p>
      <ul className="keepsakes">{milestoneRules.map(m => <li key={m.id}><Icon name={profile.milestones.includes(m.id) ? "check" : "leaf"} size={16} /> {m.label} <small>{profile.milestones.includes(m.id) ? "Earned" : "Not yet"}</small></li>)}</ul>
    </section></>;
}

const englishDate = (date: Date, options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en", { timeZone: "UTC", ...options }).format(date);
function eventTime(e: LearningEvent) {
  const wallTime = new Date(Date.parse(e.timestamp) - e.timezoneOffset * 60_000);
  const minutes = Math.abs(e.timezoneOffset);
  return `${englishDate(wallTime, { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" })} (UTC${e.timezoneOffset > 0 ? "−" : "+"}${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")})`;
}
const modes = { independent: "Independent", hinted: "With a hint", demonstrated: "With a demonstration" };
export function Journal({ profile, evidence, eventId, onClear, onCastle }: {
  profile: Learner; evidence: string | null; eventId?: string; onClear: () => void; onCastle: () => void;
}) {
  const totals = practice(profile);
  const [month, setMonth] = useState(() => localDate().slice(0, 7));
  const [day, setDay] = useState("");
  const [limit, setLimit] = useState(20);
  const first = new Date(`${month}-01T12:00:00Z`);
  const monthLabel = englishDate(first, { month: "long", year: "numeric" });
  const offset = (first.getUTCDay() + 6) % 7;
  const last = new Date(first); last.setUTCMonth(last.getUTCMonth() + 1, 0);
  const badge = profile.badges.find(b => b.id === evidence), name = skills.find(s => s.id === evidence)?.name;
  const entries = profile.history.filter(e => eventId ? e.id === eventId : badge ? badge.evidence.includes(e.id) : !day || e.localDate === day).toReversed();
  const sessions = new Map([...new Set(profile.history.map(e => e.sessionId))].map((id, i) => [id, i + 1]));
  function changeMonth(n: number) { const next = new Date(first); next.setUTCMonth(next.getUTCMonth() + n); setMonth(next.toISOString().slice(0, 7)); setDay(""); setLimit(20); }
  return <><PageTitle eyebrow="The field journal" title={eventId ? "Skill journal entry" : badge ? `${name} evidence` : "Practice journal"}>
    {eventId ? `The selected entry from ${profile.name}’s learning history.` : badge ? "The independent activities and sessions behind this badge." : `A record of ${profile.name}’s adventures. Practice days and weeks add up, even with breaks.`}</PageTitle>
    {!badge && !eventId && <section className="calendar-layout paper"><div><p className="eyebrow"><Icon name="leaf" size={16} /> Always yours</p>
      <h2>Your practice calendar</h2><div className="practice-totals"><span><strong>{totals.days}</strong> practice {totals.days === 1 ? "day" : "days"}</span><span><strong>{totals.weeks}</strong> practice {totals.weeks === 1 ? "week" : "weeks"}</span></div>
      <p className="lede">A dot marks a practice day. Choose a day to read its entries. Weeks run Monday to Sunday.</p></div>
      <div className="calendar"><div className="calendar-toolbar"><button aria-label="Previous month" onClick={() => changeMonth(-1)}><Icon name="back" size={16} /></button><strong aria-live="polite">{monthLabel}</strong><button aria-label="Next month" onClick={() => changeMonth(1)}><Icon name="arrow" size={16} /></button></div>
        <div className="calendar-grid" role="group" aria-label={monthLabel}>{["M", "T", "W", "T", "F", "S", "S"].map((s, i) => <span aria-hidden="true" key={`w${i}`}>{s}</span>)}
          {Array.from({ length: offset }, (_, i) => <i key={`pad${i}`} />)}
          {Array.from({ length: last.getUTCDate() }, (_, i) => {
            const date = `${month}-${String(i + 1).padStart(2, "0")}`, active = totals.dates.includes(date);
            return <button key={date} aria-pressed={day === date} aria-label={`${date}${active ? ", practice day" : ", no practice"}`} onClick={() => { setDay(day === date ? "" : date); setLimit(20); }}>
              {i + 1}{active && <i aria-hidden="true" />}</button>;
          })}</div></div></section>}
    <section className="paper section-gap"><p className="eyebrow"><Icon name="book" size={16} /> Learning history</p><h2>{eventId ? "Selected entry" : badge ? "Qualifying entries" : day ? `Entries for ${day}` : "All entries"}</h2>
      {eventId && <button className="text-action" onClick={onClear}>Show all history</button>}
      {badge && <div className="actions-row"><button className="text-action" onClick={onCastle}>Back to badges</button><button className="text-action" onClick={onClear}>Show all history</button></div>}
      {day && !badge && <button className="text-action" onClick={() => { setDay(""); setLimit(20); }}>Show all dates</button>}
      {!entries.length ? <p className="lede">{eventId ? "This entry is no longer available for this explorer." : day ? "No practice recorded on this date." : "Your first submitted answer or legal move will appear here. Earlier keepsakes without dates don’t create journal entries."}</p> :
        <ol className="history-list">{entries.slice(0, limit).map(e => <li key={e.id}>
          <div className="history-stamp"><Icon name={e.outcome === "completed" ? "flag" : "leaf"} size={16} /><span>{e.outcome === "completed" ? "Completed" : "Practice"}</span></div>
          <div><strong>{e.title}</strong><p>{modes[e.assistance]} · Session {sessions.get(e.sessionId)}</p>
            <p>Skills: {e.skills.map(skillName).join(", ")}{e.vision && ` · ${titleCase(e.vision.orientation)}-facing`}</p>
            <small><time dateTime={e.timestamp}>{eventTime(e)}</time> · Digital activity v{e.contentVersion}</small></div>
        </li>)}</ol>}
      {entries.length > limit && <button className="secondary" onClick={() => setLimit(n => n + 20)}>Show more entries</button>}
    </section></>;
}
