import { useState, useLayoutEffect, type FormEvent } from "react";
import { activities, orientations, type Orientation } from "../game";
import type { Piece as BoardPiece, Mission } from "../engine";
import { foundationTopics, recommend } from "../curriculum";
import { classicStops, destinationFor, isVisionJourneyStop, stopsFor, journeyWorld } from "../journey";
import type { Learner as Profile, LearningState as State } from "../learning";

type Piece = BoardPiece["type"];
type Activity = (typeof activities)[number];

type IconName = "bird" | "trail" | "arrow" | "back" | "book" | "sound" | "leaf" | "spark" | "check" | "flag" | "device" | "trophy" | "castle" | "replay";

const avatars = ["owl", "fox", "frog"] as const;

export const pieceClues: Record<Piece, string> = {
  king: "Look for a little cross on top of a crown.",
  queen: "Look for a tall crown with several points.",
  rook: "Look for the flat, notched top of a castle tower.",
  bishop: "Look for a pointed hat with a little slit.",
  knight: "Look for a horse’s head and a sweeping mane.",
  pawn: "Look for a small round head on a short base.",
};

export const firstKnight = activities.find((activity) => activity.kind === "knight");

export const titleCase = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export const displayName = (profile: Profile) => profile.name || `${titleCase(profile.avatar)} explorer`;

export function Icon({ name, size = 20 }: { name: IconName; size?: number }) {
  const paths: Record<Exclude<IconName, "bird">, React.ReactNode> = {
    trail: <><circle cx="5" cy="18" r="2" /><circle cx="19" cy="5" r="2" /><path d="M7 18h6a3 3 0 0 0 0-6h-2a3.5 3.5 0 0 1 0-7h6" /></>,
    arrow: <path d="M4 12h15m-6-6 6 6-6 6" />,
    back: <path d="M20 12H5m6-6-6 6 6 6" />,
    book: <><path d="M3 5q5-2 9 1 4-3 9-1v14q-5-2-9 1-4-3-9-1zM12 6v14" /></>,
    sound: <><path d="M3 9h4l5-4v14l-5-4H3zM16 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14" /></>,
    leaf: <><path d="M20 3C10 2 3 6 5 14c2 6 15 6 15-11ZM4 21l11-12" /></>,
    spark: <><path d="m12 3 2.5 6.5L21 12l-6.5 2.5L12 21l-2.5-6.5L3 12l6.5-2.5Z" /></>,
    check: <path d="m5 12 4 4L19 6" />,
    flag: <path d="M5 21V4q4-3 8 0t7 0v9q-3 3-7 0t-8 0" />,
    device: <><rect x="3" y="4" width="18" height="14" rx="2" /><path d="M9 21h6m-3-3v3" /></>,
    trophy: <><path d="M7 4h10v4q0 7-5 7T7 8zM7 6H3q0 6 5 6m9-6h4q0 6-5 6m-4 3v4m-4 2h8l-1-2H9z" /></>,
    castle: <><path d="M3 10V4h3v3h3V4h3v6l-1 2v8H4v-8zm10 0V4h3v3h2V4h3v6l-1 2v8h-7" /></>,
    replay: <><path d="M4 5v5h5M4 10a8 8 0 1 1 1 7" /></>,
  };
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
    {name === "bird" ? <><path fill="currentColor" stroke="none" d="m2 12 5.2.5C9.8 10.1 11.6 6.2 14.4 5c2.4-1.1 5-.1 5.6 2.2l2.2.8-2.5 1.4c-.5 4.5-3.8 8.3-8.8 8.3-3.5 0-6.5-2-8.9-5.7Z" /><path d="m11 17-1 3m5-4v3" /><path d="M10 13.5c2 .2 4-.8 5-2.6" stroke="var(--bird-ink, #1d4739)" strokeWidth="1.2" /><circle cx="17.4" cy="7.5" r=".65" fill="var(--bird-ink, #1d4739)" stroke="none" /></> : paths[name]}
  </svg>;
}

export function PieceArt({ piece }: { piece: Piece }) {
  const shape: Record<Piece, React.ReactNode> = {
    knight: <><path d="m18 40 4-7 7-7-9 3-4-5 6-9 8-6 2-6 5 5 7-3-1 7c9 8 8 18 7 28z" /><path d="m39 12 5 7 1 9M24 24l-3 1" fill="none" /><circle cx="31" cy="16" r="1.4" fill="var(--piece-line, #204635)" stroke="none" /></>,
    pawn: <><circle cx="32" cy="16" r="8" /><path d="M25 25h14l-2 4c1 6 3 9 7 12H20c4-3 6-6 7-12z" /></>,
    king: <><path d="M32 4v13m-5-8h10" fill="none" strokeWidth="4" /><path d="M21 27c-7-8 1-14 8-9l3 2 3-2c7-5 15 1 8 9l-5 5 5 9H21l5-9z" /><path d="M24 29h16" /></>,
    queen: <><path d="m15 17 10 6 7-13 7 13 10-6-7 17H22ZM24 35h16l4 6H20Z" />{[[15, 15], [32, 8], [49, 15]].map(([x, y]) => <circle key={x} cx={x} cy={y} r="2.6" />)}</>,
    rook: <path d="M17 11h7v6h5v-6h6v6h5v-6h7v13l-6 4 2 13H21l2-13-6-4Zm6 14h18" />,
    bishop: <><circle cx="32" cy="7" r="3" /><path d="M31 10c-4 5-12 10-10 18l7 5-6 8h20l-6-8 7-5c2-7-5-13-7-15l-6 9-3-2 6-9z" /><path d="M25 32h14" /></>,
  };
  return <svg viewBox="9 2 46 50" fill="var(--piece-fill, #f8eaca)" stroke="var(--piece-line, #204635)" strokeWidth="2.3" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true" focusable="false">{shape[piece]}<path d="M19 41h26l2 5H17zM17 46h30l3 4H14z" /></svg>;
}

export function MeadowScene({ badge, mood = "calm" }: { badge?: string; mood?: "calm" | "celebrate" | "error" }) {
  return <div className={`meadow-scene meadow-${mood}`} aria-hidden="true">
    <svg viewBox="0 0 260 112" preserveAspectRatio="xMidYMax slice" focusable="false">
      <defs>
        <linearGradient id="sl-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#EBF5E5" />
          <stop offset="100%" stopColor="#FAF5DF" />
        </linearGradient>
      </defs>
      <rect width="260" height="112" fill="url(#sl-sky)" />
      <circle cx="212" cy="30" r="19" fill="#FFCB61" opacity="0.92" />
      <circle cx="212" cy="30" r="27" fill="#FFCB61" opacity="0.2" />
      <path d="M0 84 Q 58 60 126 76 T 260 66 L 260 112 L 0 112 Z" fill="#C4DBBD" />
      <path d="M0 94 Q 78 76 154 90 T 260 82 L 260 112 L 0 112 Z" fill="#79A68A" />
      <path d="M108 112 C 122 98, 146 94, 174 84 C 194 78, 212 80, 224 72 C 216 84, 198 88, 176 96 C 154 104, 142 108, 134 112 Z" fill="#EFF0CD" opacity="0.9" />
      <g transform="translate(26, 44)" fill="#2D6A57">
        <path d="M12 0 L24 24 L0 24 Z" />
        <path d="M12 12 L26 36 L-2 36 Z" fill="#204B40" />
        <rect x="10" y="35" width="4" height="8" fill="#5A4528" />
      </g>
      <g transform="translate(52, 54) scale(0.75)" fill="#2D6A57">
        <path d="M12 0 L24 24 L0 24 Z" />
        <path d="M12 12 L26 36 L-2 36 Z" fill="#204B40" />
        <rect x="10" y="35" width="4" height="8" fill="#5A4528" />
      </g>
      <g className="meadow-lark" transform="translate(106, 26)">
        <ellipse cx="26" cy="56" rx="16" ry="4" fill="#163F38" opacity="0.18" />
        <path d="M22 46 L20 55 M29 46 L31 55" stroke="#8C5D1A" strokeWidth="2.2" strokeLinecap="round" />
        <path d="M6 34 C 12 22, 26 12, 38 14 C 46 15, 50 22, 46 31 C 42 42, 26 49, 12 46 C 4 44, 1 39, 6 34 Z" fill="#204B40" />
        <path d="M15 36 C 21 26, 33 20, 42 23 C 44 33, 35 43, 21 44 Z" fill="#79A68A" />
        <path d="M18 33 C 25 29, 32 28, 37 26" stroke="#EFF0CD" strokeWidth="1.8" strokeLinecap="round" fill="none" />
        <path d="M46 19 L55 21 L46 25 Z" fill="#E89D24" />
        <circle cx="40" cy="19" r="2.2" fill="#FFFDF5" />
        <circle cx="40.6" cy="19" r="1.1" fill="#163F38" />
        <path d="M35 14 L38 7 L41 13" fill="#204B40" />
      </g>
    </svg>
    {badge && <span className="meadow-badge">{badge}</span>}
  </div>;
}

export function Avatar({ animal }: { animal: string }) {
  return <svg className={`avatar-art animal-${animal}`} viewBox="0 0 56 56" aria-hidden="true" focusable="false">
    <circle cx="28" cy="28" r="27" fill={animal === "fox" ? "#f3d9b7" : animal === "frog" ? "#d9e7bc" : "#dfdedf"} />
    {animal === "fox" ? <><path fill="#984725" d="m10 11 14 7h8l14-7-3 17 4 4-19 14L9 32l4-4z" /><path fill="#fdf1d5" d="m12 30 9 1 7 7 7-7 9-1-16 13z" /><path fill="#322e28" d="m25 37 3 4 3-4z" /><path d="m17 27 5 1m12 0 5-1" stroke="#382f25" strokeWidth="2.5" strokeLinecap="round" /></>
    : animal === "frog" ? <><circle cx="17" cy="22" r="8" fill="#699058" /><circle cx="39" cy="22" r="8" fill="#699058" /><ellipse cx="28" cy="32" rx="20" ry="12" fill="#699058" />{[18, 38].map(x => <g key={x}><ellipse cx={x} cy="22" rx="4" ry="5" fill="#fff3cb" /><circle cx={x} cy="22" r="2" fill="#244334" /></g>)}<path d="M18 33q10 8 20 0" fill="none" stroke="#284434" strokeWidth="2" strokeLinecap="round" /></>
    : <><path d="m12 12 10 6a20 20 0 0 1 12 0l10-6-1 16c1 11-6 17-15 17s-16-6-15-17z" fill="#67637b" /><path d="M15 25q7-7 13 0 6-7 13 0-1 13-13 13T15 25Z" fill="#fbebcb" />{[21, 35].map(x => <circle key={x} cx={x} cy="28" r="2.6" fill="#273c38" />)}<path d="m25 32 3 5 3-5z" fill="#b56634" /></>}
  </svg>;
}

function Landscape() {
  const pine = (x: number, y: number, s: number, color: string) => <g key={`${x}-${y}`} transform={`translate(${x} ${y}) scale(${s})`} fill={color}><path d="M0 0-9 19h4l-9 17h8l-10 17h32L6 36h8L5 19h4Z" /><path d="M-2 48h4v11h-4z" /></g>;
  return <svg className="landscape" viewBox="0 0 520 230" preserveAspectRatio="xMaxYMax meet" aria-hidden="true" focusable="false">
    <circle cx="395" cy="55" r="30" fill="#f7c979" /><path fill="none" stroke="#8ba48a" strokeWidth="1.4" d="M359 56h-8m12-21-6-4m24-12-2-7m24 3 2-7m20 18 6-4" />
    <g fill="#e2dbaf"><path d="m201 38 1.5 4.5L207 44l-4.5 1.5L201 50l-1.5-4.5L195 44l4.5-1.5zm-77 35 1 3 3 1-3 1-1 3-1-3-3-1 3-1zm352-55 1 3 3 1-3 1-1 3-1-3-3-1 3-1z" /><circle cx="323" cy="29" r="1.5" /><circle cx="156" cy="28" r="1.6" /><circle cx="229" cy="69" r="1.3" /></g>
    <path d="M85 163q73-43 113-44 76 1 144-36 71-32 178-10v157H50Z" fill="#527a61" />
    <path d="M128 181q70-50 150-55 56-3 125-33 57-22 117-6v143H95Z" fill="#78926b" />
    <g transform="translate(389 58)">
      <path d="M0 16h6v5h5v-5h6v5h5v-5h6v13l-3 4v16H4V33l-4-4z" fill="#dfce99" />
      <path d="M11 49v-7q3-6 7 0v7" fill="#5c765d" />
    </g>
    {pine(333, 83, .4, "#3b6654")}{pine(351, 78, .54, "#416a55")}{pine(490, 65, .64, "#365d4d")}{pine(506, 69, .46, "#3d654f")}{pine(443, 99, .42, "#4a755b")}
    <path d="M105 199q105-55 197-53 77 5 133-21 45-18 85-16v121H83Z" fill="#a5ad77" />
    <path d="M74 230q90-66 180-70 73-3 117 8 47 12 149-4v66z" fill="#688767" />
    <path d="M206 230q22-23 84-37 34-8 73-15 71-15 42-26-13-5-30-10-33-10-9-18 13-5 29-8-25 7-29 12-4 6 26 12 48 10 40 22-9 13-53 25-74 19-91 43Z" fill="#e0ca99" />
    <g fill="none" stroke="#638665" strokeWidth="1.5" strokeLinecap="round"><path d="m301 143 7-2m3 0 4-1m142-10 6-2m-5 21 9-2m-312 38 7-3m8-1 3-1m310-35 7-2" /></g>
    {pine(101, 151, .91, "#315d4c")}{pine(126, 158, .58, "#487157")}
    <g transform="translate(158 79) rotate(-5 54 68)">
      <path d="M14 111q28-12 64-5l22 10q-37 17-95 6z" fill="#42654f" />
      <path d="m23 94 8-17 20-21-21 8-12-9 13-23 17-12 6-15 8 12 12-6-1 16q23 20 18 64l-12 11z" fill="#b6a983" stroke="#254b3b" strokeWidth="3" strokeLinejoin="round" />
      <path d="m20 90 8-17 20-21-23 8-12-9 15-25 18-12 5-13 8 12 12-6-2 16q22 21 18 64l-12 10z" fill="#f9e9c2" stroke="#254b3b" strokeWidth="3" strokeLinejoin="round" />
      <path d="M62 23q15 15 14 38m-9-28q6 10 6 19M45 52q12-4 14-13m-36 9 5-3" fill="none" stroke="#6b775c" strokeWidth="2.6" strokeLinecap="round" /><circle cx="46" cy="29" r="2.8" fill="#254b3b" /><path d="m20 88 64-1 4 10-73 1zm-4 11 71-2 8 10-86 2z" fill="#e8d7ad" stroke="#254b3b" strokeWidth="3" strokeLinejoin="round" />
    </g>
    {pine(470, 157, 1.5, "#335b47")}{pine(511, 139, 1.7, "#294f40")}
    <path d="M0 230q90-38 159-17 27 6 39 17zm347 0q83-32 173-20v20z" fill="#345d49" />
  </svg>;
}

export function Hero() {
  return <section className="hero" aria-labelledby="hero-title">
    <Landscape />
    <div className="hero-copy"><span className="hero-overline"><span className="rule" /> The Squarelark field guide</span>
      <h2 id="hero-title">Your first chess moves,<br /><em>at your pace.</em></h2>
      <span className="hero-caption"><Icon name="trail" size={16} /> Start in Chess Playground, or pick any trail.</span>
    </div>
  </section>;
}

export function ProfilePicker({ state, onChoose, onCreate }: { state: State; onChoose: (id: string) => void; onCreate: (name: string, avatar: string) => void }) {
  const [name, setName] = useState("");
  const [avatar, setAvatar] = useState<string>("owl");
  function submit(e: FormEvent) { e.preventDefault(); onCreate(name.trim(), avatar); }
  return <div className="spread explorer-picker">
    <section className="paper">
      <h1 id="page-title" tabIndex={-1}>{state.profiles.length ? "Choose your explorer" : "Pick a buddy"}</h1>
      {state.profiles.length > 0 && <div className="profile-buttons">{state.profiles.map(p => <button key={p.id} type="button" className="profile-pick" onClick={() => onChoose(p.id)}><Avatar animal={p.avatar} /><span>{displayName(p)}</span><Icon name="arrow" size={17} /></button>)}</div>}
      <p className="lede">{state.profiles.length ? "Or make a new explorer for a fresh trail." : "Pick a trail buddy. You’ll explore the board together."}</p>
      <form onSubmit={submit} className="profile-form">
        <fieldset><legend>Trail buddy</legend><div className="avatars">{avatars.map(a => <label key={a} className={`avatar-choice ${avatar === a ? "chosen" : ""}`}>
          <input type="radio" name="avatar" value={a} checked={avatar === a} onChange={() => setAvatar(a)} />
          <Avatar animal={a} /><span>{titleCase(a)}</span><span className="avatar-check"><Icon name="check" size={11} /></span>
        </label>)}</div></fieldset>
        <label className="nickname" htmlFor="nickname">Nickname <span>(optional)</span></label>
        <input id="nickname" name="nickname" maxLength={24} placeholder="What should we call you?" autoComplete="off" value={name} onChange={e => setName(e.target.value)} />
        <button type="submit" className="primary" data-testid="create-profile">Choose buddy <Icon name="arrow" size={17} /></button>
      </form>
    </section>
    <aside className="field-note"><p className="eyebrow"><Icon name="book" size={17} /> Field notes</p><h2>How new explorers start</h2><ol className="trail-overview">
      <li><span>01</span><div><strong>Find the pawn and move it</strong><small>Follow the arrow, then try on your own.</small></div></li>
      <li><span>02</span><div><strong>Explore the board</strong><small>Follow lanterns through rows and columns.</small></div></li>
      <li><span>03</span><div><strong>Meet more pieces</strong><small>Try their moves before Vision practice.</small></div></li>
    </ol><p className="note-foot"><Icon name="leaf" size={16} /> No timers. Hints are always welcome.</p></aside>
  </div>;
}

export function Today({ profile, onTrail, onJourney, onJourneyMap, onDoneForNow, onDaily }: {
  profile: Profile; onTrail: (activity: Activity) => void; onJourney: () => void;
  onJourneyMap: () => void; onDoneForNow: () => void; onDaily: () => void;
}) {
  const route = stopsFor(profile.journey);
  const journeyStop = route[profile.journey.cursor];
  const journeyComplete = !journeyStop;
  const atOutingLimit = !journeyComplete && profile.journey.outingProgress >= profile.settings.sessionLength;
  return <><section className="paper journey-entry">
    <p className="buddy-greeting"><Avatar animal={profile.avatar} /> Your {profile.avatar} buddy</p>
    <h1 id="page-title" tabIndex={-1}>Your next stop</h1>
    <h2>{journeyComplete ? "Adventure complete!" : journeyStop.title}</h2>
    <div className={`actions-row${atOutingLimit ? " outing-limit-actions" : ""}`}>
      {!journeyComplete && <button className="primary" disabled={profile.settings.paused} data-testid="continue-journey"
        aria-describedby={atOutingLimit ? "adventure-outing-note" : undefined} onClick={onJourney}>
        {atOutingLimit ? "Continue anyway" : profile.journey.cursor === 0 ? "Play" : "Continue"} <Icon name="arrow" size={17} />
      </button>}
      {atOutingLimit && <button className="text-action" onClick={onDoneForNow}>Done for now</button>}
      <button className={journeyComplete ? "primary" : "secondary"} onClick={onJourneyMap}>Journey map <Icon name="trail" size={16} /></button>
    </div>
    {atOutingLimit && <p className="journey-length-note" role="status" id="adventure-outing-note">That’s your grown-up’s outing length of {profile.settings.sessionLength} stops. You can stop here or deliberately continue.</p>}
    <p className="active-explorer">Playing as <strong>{displayName(profile)}</strong></p>
    <p className="lede">{journeyComplete ? "Replay the route or choose a detour in Practice." :
      `${route === classicStops ? "Classic journey" : destinationFor(journeyStop).level} · ${journeyWorld(journeyStop, profile.journey)}`}</p>
  </section>
  <section className="paper section-gap" aria-label="Optional daily adventure">
    <h2>A little of each</h2><p className="lede">Want a short outing instead? Take it one stop at a time.</p>
    <button className="secondary" onClick={onDaily}>See daily adventure <Icon name="trail" size={16} /></button>
  </section>
  <details className="summary paper"><summary><Icon name="trail" size={17} /> The Knight Trail</summary>
    <KnightTrail profile={profile} onStart={onTrail} />
  </details></>;
}

export function SidePractice({ profile, sessionId, onStart, onVision }: {
  profile: Profile; sessionId?: string; onStart: (mission: Mission) => void;
  onVision: () => void;
}) {
  const recommended = recommend(profile, sessionId);
  const title = recommended.kind === "vision" ? "Find a square in Vision practice" : recommended.mission.title;
  const titleFor = { foundation: "Board Explorer", review: "Back to the board", explore: "Meet the pieces and try their moves", vision: "Vision practice" };
  const all = foundationTopics.flatMap(topic => topic.activities);
  const explored = all.filter(id => profile.completed[id]).length;
  const journeyStop = stopsFor(profile.journey)[profile.journey.cursor];
  const sameStop = Boolean(
    journeyStop && (
      (isVisionJourneyStop(journeyStop) && recommended.kind === "vision") ||
      (!isVisionJourneyStop(journeyStop) && recommended.kind !== "vision" && journeyStop.id === recommended.mission.id)
    )
  );
  const practiceLabel = recommended.kind === "vision" ? "Open Vision practice" : recommended.kind === "review" ? "Revisit the board" : "Practice this activity";
  const openRecommended = () => recommended.kind === "vision" ? onVision() : onStart(recommended.mission);
  const pathAside = <aside className="field-note"><p className="eyebrow"><Icon name="leaf" size={16} /> Play anytime</p><h2>Board clues</h2>
    <ol className="trail-overview">{foundationTopics.map((topic, index) => <li key={topic.title}><span>{index + 1}</span><div><strong>{topic.title}</strong>
      <small>{topic.activities.filter(id => profile.completed[id]).length} of {topic.activities.length} explored</small></div></li>)}
      <li><span><Icon name="flag" size={15} /></span><div><strong>Vision practice</strong><small>Find squares from both sides.</small></div></li></ol>
    <p className="note-foot">{explored} of {all.length} board activities explored. No stops are locked.</p>
  </aside>;
  return <div className="spread">
    {sameStop ? <section className="paper"><h2>Choose what to practice</h2><p className="lede">Practice here without moving your place in Adventure.</p></section>
      : <section className="paper">
        <p className="eyebrow"><Icon name="trail" size={16} /> Side practice · {titleFor[recommended.kind]}</p>
        <h2>{title}</h2>
        <p className="lede">{recommended.kind === "foundation" ? "Get to know the board in Chess Playground. Then use what you found in Vision practice."
          : recommended.kind === "review" ? "Try a different board puzzle to remember what you learned."
          : recommended.kind === "explore" ? "Try something new. We’ll come back to the board along the way."
          : "Place four markers, one at a time. Try either side of the board."}</p>
        <div className="actions-row"><button className="primary" disabled={profile.settings.paused} data-testid="continue-adventure" onClick={openRecommended}>
          {practiceLabel} <Icon name="arrow" size={17} />
        </button></div>
      </section>}
    {pathAside}
  </div>;
}

function KnightTrail({ profile, onStart }: { profile: Profile; onStart: (activity: Activity) => void }) {
  const next = activities.find(a => !profile.completed[a.id]);
  const count = activities.filter(a => profile.completed[a.id]).length;
  const earned = firstKnight && !!profile.completed[firstKnight.id];
  return <>
    <div className="spread"><section className="paper">
      <p className="eyebrow"><Icon name="flag" size={16} /> Adventure</p>
      <h2>{next ? next.title : "You’ve explored the whole trail!"}</h2>
      <p className="lede">{next ? `${displayName(profile)}, ${count ? "your next trail stop is ready whenever you are." : "your adventure starts with a single piece."}` : "All eight stops are yours to revisit. Try a favorite again, with or without a hint."}</p>
      <div className="milestones" aria-label={`${count} of ${activities.length} stops completed`}>{activities.map(a => <span key={a.id} className={profile.completed[a.id] ? "filled" : ""} />)}</div>
      <p className="progress-label">{count} of {activities.length} trail stops explored</p>
      <button className="primary" disabled={profile.settings.paused} data-testid="continue-knight-trail" onClick={() => onStart(next ?? activities[0])}>{next ? count ? "Continue Knight Trail" : "Start Knight Trail" : "Replay first stop"} <Icon name="arrow" size={17} /></button>
    </section>
    <aside className={`field-note reward-note ${earned ? "earned" : ""}`}><p className="eyebrow"><Icon name="trophy" size={17} /> Keepsakes</p><div className="crest"><Icon name={earned ? "castle" : "flag"} size={32} /></div>
      <h2>{earned ? "Your first knight trophy" : "A little castle awaits"}</h2><p>{earned ? "Your trophy and golden castle pennant are yours to keep, every time you replay." : "Try your first knight mission to earn a trophy and a golden pennant for your castle."}</p>
    </aside></div>
    <section className="journal paper"><p className="eyebrow"><Icon name="trail" size={16} /> Field guide</p><h2>Your trail</h2><ol>{activities.map((a, i) => <li key={a.id}><span className={`stop-number ${profile.completed[a.id] ? "complete" : ""}`}>{profile.completed[a.id] ? <Icon name="check" size={16} /> : String(i + 1).padStart(2, "0")}</span><strong>{a.title}</strong>
      {profile.completed[a.id] ? <button className="small-action" disabled={profile.settings.paused} onClick={() => onStart(a)} aria-label={`Replay ${a.title}`}><Icon name="replay" size={15} /> Replay</button> : <span className="stop-label">{a.id === next?.id ? "Up next" : "Ahead"}</span>}</li>)}</ol></section>
    <details className="summary paper"><summary><Icon name="book" size={18} /> Parent summary</summary><p>For {displayName(profile)} · {count} of {activities.length} stops explored. Hints and demonstrations are part of learning.</p>
      {count > 0 && <ul>{activities.filter(a => profile.completed[a.id]).map(a => <li key={a.id}><strong>{a.title}</strong><span>{{ independent: "Independently", hinted: "With a hint", demonstrated: "With a demonstration" }[profile.completed[a.id]]}</span></li>)}</ul>}
      <p>{earned ? "Earned: first knight trophy and castle pennant." : "No keepsakes yet."}</p>
    </details>
  </>;
}

export function OrientationPicker({ orientation, onChange, disabled }: {
  orientation: Orientation; onChange: (orientation: Orientation) => void; disabled?: boolean;
}) {
  return <div className="actions-row orientation-picker" role="group" aria-label="Board orientation">
    {orientations.map(side => <button key={side} type="button" className="secondary" disabled={disabled}
      aria-pressed={orientation === side} onClick={() => { if (orientation !== side) onChange(side); }}>
      {orientation === side && <Icon name="check" size={15} />} {titleCase(side)}-facing
    </button>)}
  </div>;
}

export function CoordinateLabelsToggle({ shown, onChange, disabled }: {
  shown: boolean; onChange: (shown: boolean) => void; disabled?: boolean;
}) {
  return <button type="button" className="text-action" aria-pressed={shown} disabled={disabled}
    onClick={() => onChange(!shown)}>File and rank labels: {shown ? "on" : "off"}</button>;
}

export function Listen({ text, interruptKey }: { text: string; interruptKey?: number }) {
  const [notice, setNotice] = useState("");
  const [active, setActive] = useState<{ speech: SpeechSynthesisUtterance; text: string; interruptKey: number } | null>(null);
  const playing = active !== null && active.text === text && active.interruptKey === interruptKey;
  // Cancel the old cue during commit, before Listen can start the new one.
  useLayoutEffect(() => {
    return () => { if ("speechSynthesis" in window) window.speechSynthesis.cancel(); };
  }, [text, interruptKey]);
  function speak() {
    if (!("speechSynthesis" in window) || !("SpeechSynthesisUtterance" in window)) {
      setNotice("Audio isn’t available here. You can read the words on this page."); return;
    }
    try {
      window.speechSynthesis.cancel();
      if (playing) {
        setActive(null);
        return;
      }
      const voice = window.speechSynthesis.getVoices().find(v => v.localService && v.lang.startsWith("en"));
      if (!voice) { setNotice("No local English voice is available. You can read the words on this page."); return; }
      const speech = new SpeechSynthesisUtterance(text);
      speech.voice = voice; speech.lang = voice.lang; speech.rate = .9;
      const finish = () => setActive(current => current?.speech === speech ? null : current);
      if (interruptKey !== undefined) {
        setActive({ speech, text, interruptKey });
        speech.onend = finish;
      }
      speech.onerror = event => {
        if (interruptKey !== undefined) finish();
        if (event.error !== "interrupted" && event.error !== "canceled") setNotice("Audio couldn’t play. You can read the words on this page.");
      };
      setNotice(""); window.speechSynthesis.speak(speech);
    } catch {
      if (interruptKey !== undefined) setActive(null);
      setNotice("Audio couldn’t play. You can read the words on this page.");
    }
  }
  return <div className="listen"><button type="button" className="text-action" onClick={speak}><Icon name="sound" size={17} /> {playing ? "Stop audio" : "Listen"}</button>{notice && <span role="status">{notice}</span>}</div>;
}
