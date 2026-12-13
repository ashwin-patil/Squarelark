"use client";

import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { activities, squares, isDark, canJump, load, save, addProfile, finish, type State } from "../game";

type Activity = (typeof activities)[number];
type Piece = Extract<Activity, { kind: "piece" }>["answer"];
type Profile = State["profiles"][number];
type Assistance = Profile["completed"][string];
type Screen = "profiles" | "today" | "lesson";
type IconName = "bird" | "trail" | "arrow" | "back" | "book" | "sound" | "leaf" | "spark" | "check" | "flag" | "device" | "trophy" | "castle" | "replay";

const avatars = ["owl", "fox", "frog"] as const;
const pieceClues: Record<Piece, string> = {
  king: "Look for a little cross on top of a crown.",
  queen: "Look for a tall crown with several points.",
  rook: "Look for the flat, notched top of a castle tower.",
  bishop: "Look for a pointed hat with a little slit.",
  knight: "Look for a horse’s head and a sweeping mane.",
  pawn: "Look for a small round head on a short base.",
};
const emptyState: State = { version: 1, activeId: null, profiles: [] };
const firstKnight = activities.find((activity) => activity.kind === "knight");
const titleCase = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const displayName = (profile: Profile) => profile.name || `${titleCase(profile.avatar)} explorer`;

function Icon({ name, size = 20 }: { name: IconName; size?: number }) {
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

function PieceArt({ piece }: { piece: Piece }) {
  const shape: Record<Piece, React.ReactNode> = {
    knight: <><path d="m18 40 4-7 7-7-9 3-4-5 6-9 8-6 2-6 5 5 7-3-1 7c9 8 8 18 7 28z" /><path d="m39 12 5 7 1 9M24 24l-3 1" fill="none" /><circle cx="31" cy="16" r="1.4" fill="var(--piece-line, #204635)" stroke="none" /></>,
    pawn: <><circle cx="32" cy="16" r="8" /><path d="M25 25h14l-2 4c1 6 3 9 7 12H20c4-3 6-6 7-12z" /></>,
    king: <><path d="M32 4v13m-5-8h10" fill="none" strokeWidth="4" /><path d="M21 27c-7-8 1-14 8-9l3 2 3-2c7-5 15 1 8 9l-5 5 5 9H21l5-9z" /><path d="M24 29h16" /></>,
    queen: <><path d="m15 17 10 6 7-13 7 13 10-6-7 17H22ZM24 35h16l4 6H20Z" />{[[15, 15], [32, 8], [49, 15]].map(([x, y]) => <circle key={x} cx={x} cy={y} r="2.6" />)}</>,
    rook: <path d="M17 11h7v6h5v-6h6v6h5v-6h7v13l-6 4 2 13H21l2-13-6-4Zm6 14h18" />,
    bishop: <><circle cx="32" cy="7" r="3" /><path d="M31 10c-4 5-12 10-10 18l7 5-6 8h20l-6-8 7-5c2-7-5-13-7-15l-6 9-3-2 6-9z" /><path d="M25 32h14" /></>,
  };
  return <svg viewBox="0 0 64 54" fill="var(--piece-fill, #f8eaca)" stroke="var(--piece-line, #204635)" strokeWidth="2.3" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true" focusable="false">{shape[piece]}<path d="M19 41h26l2 5H17zM17 46h30l3 4H14z" /></svg>;
}

function Avatar({ animal }: { animal: string }) {
  return <svg className={`avatar-art animal-${animal}`} viewBox="0 0 56 56" aria-hidden="true" focusable="false">
    <circle cx="28" cy="28" r="27" fill={animal === "fox" ? "#f3d9b7" : animal === "frog" ? "#d9e7bc" : "#dfdedf"} />
    {animal === "fox" ? <><path fill="#984725" d="m10 11 14 7h8l14-7-3 17 4 4-19 14L9 32l4-4z" /><path fill="#fdf1d5" d="m12 30 9 1 7 7 7-7 9-1-16 13z" /><path fill="#322e28" d="m25 37 3 4 3-4z" /><path d="m17 27 5 1m12 0 5-1" stroke="#382f25" strokeWidth="2.5" strokeLinecap="round" /></>
    : animal === "frog" ? <><circle cx="17" cy="22" r="8" fill="#699058" /><circle cx="39" cy="22" r="8" fill="#699058" /><ellipse cx="28" cy="32" rx="20" ry="12" fill="#699058" />{[18, 38].map(x => <g key={x}><ellipse cx={x} cy="22" rx="4" ry="5" fill="#fff3cb" /><circle cx={x} cy="22" r="2" fill="#244334" /></g>)}<path d="M18 33q10 8 20 0" fill="none" stroke="#284434" strokeWidth="2" strokeLinecap="round" /></>
    : <><path d="m12 12 10 6a20 20 0 0 1 12 0l10-6-1 16c1 11-6 17-15 17s-16-6-15-17z" fill="#67637b" /><path d="M15 25q7-7 13 0 6-7 13 0-1 13-13 13T15 25Z" fill="#fbebcb" />{[21, 35].map(x => <circle key={x} cx={x} cy="28" r="2.6" fill="#273c38" />)}<path d="m25 32 3 5 3-5z" fill="#b56634" /></>}
  </svg>;
}

function Landscape({ decorated = false }: { decorated?: boolean }) {
  const pine = (x: number, y: number, s: number, color: string) => <g key={`${x}-${y}`} transform={`translate(${x} ${y}) scale(${s})`} fill={color}><path d="M0 0-9 19h4l-9 17h8l-10 17h32L6 36h8L5 19h4Z" /><path d="M-2 48h4v11h-4z" /></g>;
  return <svg className="landscape" viewBox="0 0 520 230" preserveAspectRatio="xMaxYMax meet" aria-hidden="true" focusable="false">
    <circle cx="395" cy="55" r="30" fill="#f7c979" /><path fill="none" stroke="#8ba48a" strokeWidth="1.4" d="M359 56h-8m12-21-6-4m24-12-2-7m24 3 2-7m20 18 6-4" />
    <g fill="#e2dbaf"><path d="m201 38 1.5 4.5L207 44l-4.5 1.5L201 50l-1.5-4.5L195 44l4.5-1.5zm-77 35 1 3 3 1-3 1-1 3-1-3-3-1 3-1zm352-55 1 3 3 1-3 1-1 3-1-3-3-1 3-1z" /><circle cx="323" cy="29" r="1.5" /><circle cx="156" cy="28" r="1.6" /><circle cx="229" cy="69" r="1.3" /></g>
    <path d="M85 163q73-43 113-44 76 1 144-36 71-32 178-10v157H50Z" fill="#527a61" />
    <path d="M128 181q70-50 150-55 56-3 125-33 57-22 117-6v143H95Z" fill="#78926b" />
    <g transform="translate(389 58)">
      <path d="M0 16h6v5h5v-5h6v5h5v-5h6v13l-3 4v16H4V33l-4-4z" fill="#dfce99" />
      {decorated && <><path d="M14 16V-8" stroke="#ddc59b" strokeWidth="2" /><path d="M15-8q8-2 14 2l9 1-7 4 4 4q-7 0-12-3-4-2-8 0z" fill="#ffce71" /></>}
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

function Hero({ today, decorated }: { today: boolean; decorated: boolean }) {
  return <section className="hero" aria-labelledby="hero-title">
    <Landscape decorated={decorated} />
    <div className="hero-copy"><span className="hero-overline"><span className="rule" /> The Squarelark field guide</span>
      <h1 id="hero-title" tabIndex={-1}>{today ? "The Knight Trail" : <>Your first chess moves,<br /><em>at your pace.</em></>}</h1>
      <span className="hero-caption"><Icon name="trail" size={16} /> {today ? "Your first chess moves, at your pace." : "Adventure 01 · The Knight Trail"}</span>
    </div>
  </section>;
}

function ProfilePicker({ state, onChoose, onCreate }: { state: State; onChoose: (id: string) => void; onCreate: (name: string, avatar: string) => void }) {
  const [name, setName] = useState("");
  const [avatar, setAvatar] = useState<string>("owl");
  function submit(e: FormEvent) { e.preventDefault(); onCreate(name.trim(), avatar); }
  return <div className="spread">
    <section className="paper">
      <p className="eyebrow"><Icon name="leaf" size={16} /> Trailhead</p>
      <h2>{state.profiles.length ? "Choose your explorer" : "Meet your explorer"}</h2>
      {state.profiles.length > 0 && <div className="profile-buttons">{state.profiles.map(p => <button key={p.id} type="button" className="profile-pick" onClick={() => onChoose(p.id)}><Avatar animal={p.avatar} /><span>{displayName(p)}</span><Icon name="arrow" size={17} /></button>)}</div>}
      <p className="lede">{state.profiles.length ? "Or make a new explorer for a fresh trail." : "Pick a trail buddy. You’ll explore the board together."}</p>
      <form onSubmit={submit} className="profile-form">
        <fieldset><legend>Trail buddy</legend><div className="avatars">{avatars.map(a => <label key={a} className={`avatar-choice ${avatar === a ? "chosen" : ""}`}>
          <input type="radio" name="avatar" value={a} checked={avatar === a} onChange={() => setAvatar(a)} />
          <Avatar animal={a} /><span>{titleCase(a)}</span><span className="avatar-check"><Icon name="check" size={11} /></span>
        </label>)}</div></fieldset>
        <label className="nickname" htmlFor="nickname">Nickname <span>(optional)</span></label>
        <input id="nickname" name="nickname" maxLength={24} placeholder="What should we call you?" autoComplete="off" value={name} onChange={e => setName(e.target.value)} />
        <button type="submit" className="primary" data-testid="create-profile">Create explorer <Icon name="arrow" size={17} /></button>
      </form>
    </section>
    <aside className="field-note"><p className="eyebrow"><Icon name="book" size={17} /> Field notes</p><h2>A peek at the trail</h2><ol className="trail-overview">
      <li><span>01</span><div><strong>Meet a piece</strong><small>Notice its shape.</small></div></li>
      <li><span>02</span><div><strong>Find a square</strong><small>Follow a letter and a number.</small></div></li>
      <li><span>03</span><div><strong>Try a knight jump</strong><small>Hop through six little missions.</small></div></li>
    </ol><p className="note-foot"><Icon name="leaf" size={16} /> No timers. Hints are always welcome.</p></aside>
  </div>;
}

function Today({ profile, onStart }: { profile: Profile; onStart: (activity: Activity) => void }) {
  const next = activities.find(a => !profile.completed[a.id]);
  const count = activities.filter(a => profile.completed[a.id]).length;
  const earned = firstKnight && !!profile.completed[firstKnight.id];
  return <>
    <div className="spread"><section className="paper">
      <p className="eyebrow"><Icon name="flag" size={16} /> Today</p>
      <h2>{next ? next.title : "You’ve explored the whole trail!"}</h2>
      <p className="lede">{next ? `${displayName(profile)}, ${count ? "your next trail stop is ready whenever you are." : "your adventure starts with a single piece."}` : "All eight stops are yours to revisit. Try a favorite again, with or without a hint."}</p>
      <div className="milestones" aria-label={`${count} of ${activities.length} stops completed`}>{activities.map(a => <span key={a.id} className={profile.completed[a.id] ? "filled" : ""} />)}</div>
      <p className="progress-label">{count} of {activities.length} trail stops explored</p>
      <button className="primary" data-testid="continue-adventure" onClick={() => onStart(next ?? activities[0])}>{next ? count ? "Continue adventure" : "Start adventure" : "Replay first stop"} <Icon name="arrow" size={17} /></button>
    </section>
    <aside className={`field-note reward-note ${earned ? "earned" : ""}`}><p className="eyebrow"><Icon name="trophy" size={17} /> Keepsakes</p><div className="crest"><Icon name={earned ? "castle" : "flag"} size={32} /></div>
      <h2>{earned ? "Your first knight trophy" : "A little castle awaits"}</h2><p>{earned ? "Your trophy and golden castle pennant are yours to keep, every time you replay." : "Try your first knight mission to earn a trophy and a golden pennant for your castle."}</p>
    </aside></div>
    <section className="journal paper"><p className="eyebrow"><Icon name="trail" size={16} /> Field guide</p><h2>Your trail</h2><ol>{activities.map((a, i) => <li key={a.id}><span className={`stop-number ${profile.completed[a.id] ? "complete" : ""}`}>{profile.completed[a.id] ? <Icon name="check" size={16} /> : String(i + 1).padStart(2, "0")}</span><strong>{a.title}</strong>
      {profile.completed[a.id] ? <button className="small-action" onClick={() => onStart(a)} aria-label={`Replay ${a.title}`}><Icon name="replay" size={15} /> Replay</button> : <span className="stop-label">{a.id === next?.id ? "Up next" : "Ahead"}</span>}</li>)}</ol></section>
    <details className="summary paper"><summary><Icon name="book" size={18} /> Parent summary</summary><p>For {displayName(profile)} · {count} of {activities.length} stops explored. Hints and demonstrations are part of learning.</p>
      {count > 0 && <ul>{activities.filter(a => profile.completed[a.id]).map(a => <li key={a.id}><strong>{a.title}</strong><span>{{ independent: "Independently", hinted: "With a hint", demonstrated: "With a demonstration" }[profile.completed[a.id]]}</span></li>)}</ul>}
      <p>{earned ? "Earned: first knight trophy and castle pennant." : "No keepsakes yet."}</p>
    </details>
  </>;
}

function Board({ activity, originSelected, demonstrated, done, onSquare }: { activity: Exclude<Activity, { kind: "piece" }>; originSelected: boolean; demonstrated: boolean; done: boolean; onSquare: (square: string) => void }) {
  const knight = activity.kind === "knight";
  const [focusSquare, setFocusSquare] = useState(knight ? activity.from : squares[0]);
  const nodes = useRef(new Map<string, HTMLButtonElement>());
  function moveFocus(e: KeyboardEvent<HTMLButtonElement>, square: string) {
    const index = squares.indexOf(square);
    const row = Math.floor(index / 8), col = index % 8;
    const position: Record<string, number> = { ArrowLeft: row * 8 + Math.max(col - 1, 0), ArrowRight: row * 8 + Math.min(col + 1, 7), ArrowUp: Math.max(row - 1, 0) * 8 + col, ArrowDown: Math.min(row + 1, 7) * 8 + col, Home: row * 8, End: row * 8 + 7 };
    if (!(e.key in position)) return;
    e.preventDefault();
    const next = squares[position[e.key]];
    nodes.current.get(next)?.focus();
  }
  const demoSquares: string[] = [];
  if (knight && demonstrated && !done) {
    const i = squares.indexOf(activity.from), j = squares.indexOf(activity.target);
    const dx = (j % 8) - (i % 8), dy = Math.floor(j / 8) - Math.floor(i / 8);
    const step = Math.abs(dx) === 2 ? Math.sign(dx) : Math.sign(dy) * 8;
    demoSquares.push(squares[i + step], squares[i + 2 * step]);
  }
  return <div className="board-wrap"><div className="board" role="group" aria-label="Chessboard" aria-describedby="board-help">
    {squares.map((s, i) => {
      const destination = s === activity.target;
      const target = destination && (!knight || demonstrated || done);
      const origin = knight && s === activity.from, rider = knight && (done ? destination : origin);
      const pawn = knight && ((destination && !done) || activity.decoys.includes(s));
      const description = [s, rider ? "your knight" : "", pawn ? "pawn" : "", target ? "highlighted goal" : "", origin && originSelected && !done ? "selected" : ""].filter(Boolean).join(", ");
      return <button type="button" key={s} ref={node => { if (node) nodes.current.set(s, node); else nodes.current.delete(s); }} data-square={s} data-testid={`square-${s}`}
        aria-label={description} aria-disabled={done || undefined} tabIndex={focusSquare === s ? 0 : -1}
        className={`square ${isDark(s) ? "dark" : "light"} ${target ? "target" : ""} ${pawn ? "pawn" : ""} ${origin && originSelected && !done ? "selected" : ""}`}
        onFocus={() => setFocusSquare(s)} onKeyDown={e => moveFocus(e, s)} onClick={() => { if (!done) onSquare(s); }}>
        {i % 8 === 0 && <span className="rank" aria-hidden="true">{s[1]}</span>}{i >= 56 && <span className="file" aria-hidden="true">{s[0]}</span>}
        {rider ? <PieceArt piece="knight" /> : pawn ? <PieceArt piece="pawn" /> : target ? <span className="square-star"><Icon name="spark" size={28} /></span> : null}
        {demoSquares.includes(s) && <span className="demo-dot" />}
      </button>;
    })}
  </div><p id="board-help" className="board-help">Tap a square, or use arrow keys and Enter.</p></div>;
}

function Listen({ text }: { text: string }) {
  const [notice, setNotice] = useState("");
  useEffect(() => {
    return () => { if ("speechSynthesis" in window) window.speechSynthesis.cancel(); };
  }, [text]);
  function speak() {
    if (!("speechSynthesis" in window) || !("SpeechSynthesisUtterance" in window)) {
      setNotice("Audio isn’t available here. You can read the words on this page."); return;
    }
    try {
      window.speechSynthesis.cancel();
      const voice = window.speechSynthesis.getVoices().find(v => v.localService && v.lang.startsWith("en"));
      if (!voice) { setNotice("No local English voice is available. You can read the words on this page."); return; }
      const speech = new SpeechSynthesisUtterance(text);
      speech.voice = voice; speech.lang = voice.lang; speech.rate = .9;
      speech.onerror = event => { if (event.error !== "interrupted" && event.error !== "canceled") setNotice("Audio couldn’t play. You can read the words on this page."); };
      setNotice(""); window.speechSynthesis.speak(speech);
    } catch { setNotice("Audio couldn’t play. You can read the words on this page."); }
  }
  return <div className="listen"><button type="button" className="text-action" onClick={speak}><Icon name="sound" size={17} /> Listen</button>{notice && <span role="status">{notice}</span>}</div>;
}

function Lesson({ activity, onFinish, onNext, onToday, earnedNow }: { activity: Activity; onFinish: (assistance: Assistance) => Promise<boolean>; onNext: () => void; onToday: () => void; earnedNow: boolean }) {
  const [help, setHelp] = useState<0 | 1 | 2>(0);
  const [selected, setSelected] = useState(false);
  const [message, setMessage] = useState("");
  const [done, setDone] = useState(false);
  const alreadyDone = useRef(false);
  const success = useRef<HTMLHeadingElement>(null);
  const play = useRef<HTMLDivElement>(null);
  useEffect(() => { if (done) success.current?.focus(); }, [done]);
  useEffect(() => {
    if (help === 2) play.current?.querySelector<HTMLButtonElement>('.piece-choice.indicated, .square[tabindex="0"]')?.focus();
  }, [help]);
  const introduction = activity.kind === "piece" ? `Meet the ${activity.answer}. ${pieceClues[activity.answer]}`
    : activity.kind === "coordinate" ? `Every square has an address. Find the letter ${activity.target[0]} along the bottom, then the number ${activity.target[1]} up the side. The star shows where they meet.`
    : `The knight jumps in an L: two squares in one direction, then one to the side. It can hop over pieces. To capture a pawn, land on its square.`;
  const demonstration = activity.kind === "piece" ? `This is the ${activity.answer}. Choose the outlined piece to try it yourself.`
    : activity.kind === "coordinate" ? `Follow the ${activity.target[0]} column to row ${activity.target[1]}. Tap the star on ${activity.target}.`
    : `The dots trace the L. Tap the knight on ${activity.from}, then the marked pawn on ${activity.target}.`;
  async function complete() {
    if (alreadyDone.current) return;
    alreadyDone.current = true;
    if (await onFinish(help === 2 ? "demonstrated" : help === 1 ? "hinted" : "independent")) setDone(true);
    else alreadyDone.current = false;
  }
  function chooseSquare(s: string) {
    if (alreadyDone.current || activity.kind === "piece") return;
    if (activity.kind === "coordinate") {
      if (s === activity.target) complete(); else setMessage("Have another look. Follow the letter and number to the square with the star.");
    } else if (s === activity.from) {
      setSelected(true); setMessage(`Knight selected on ${s}. Now choose a pawn you can capture.`);
    } else if (!selected) setMessage(`Start with your knight. It’s the horse on ${activity.from}.`);
    else if (s !== activity.target || !canJump(activity.from, s)) setMessage("Your knight can try again. Look for an L that lands on a pawn.");
    else complete();
  }
  function hint() { setHelp(help === 0 ? 1 : 2); setMessage(""); }
  return <section className="activity">
    <button className="back-action" onClick={onToday}><Icon name="back" size={16} /> Back to Today</button>
    <div className="lesson-top"><p className="eyebrow"><Icon name="trail" size={16} /> The Knight Trail <i /> Stop {String(activities.indexOf(activity) + 1).padStart(2, "0")} of {String(activities.length).padStart(2, "0")}</p><h1 tabIndex={-1} id="lesson-title">{activity.title}</h1></div>
    <div className="lesson-layout">
      <div className="lesson-guide paper">
        <p className="eyebrow"><Icon name="book" size={16} /> Field guide</p><h2>{activity.kind === "piece" ? "Meet the piece" : activity.kind === "coordinate" ? "Read the board" : "Make an L"}</h2>
        {activity.kind === "piece" && <div className="guide-piece"><PieceArt piece={activity.answer} /></div>}
        {activity.kind === "knight" && <svg className="jump-sketch" viewBox="0 0 132 64" aria-hidden="true" focusable="false"><path d="M12 4h106v54H12z" fill="#dde7ce" /><path fill="#9eb798" d="M12 4h26v27H12zm52 0h27v27H64zM38 31h26v27H38zm53 0h27v27H91z" /><path fill="none" stroke="#77541c" strokeWidth="4" strokeDasharray="3 5" d="M26 44h52V18" /><circle cx="26" cy="44" r="5" fill="#184e3d" /><path fill="#184e3d" d="m78 9 6 9h-12z" /></svg>}
        <p>{introduction}</p><p className="instruction">{activity.instruction}</p>
        <Listen text={[introduction, activity.instruction, help === 2 ? demonstration : help === 1 ? activity.hint : ""].filter(Boolean).join(" ")} />
      </div>
      <div ref={play} className="play paper"><p className="eyebrow"><Icon name="leaf" size={16} /> Your turn</p>
        <h2>{activity.kind === "piece" ? "Choose a piece" : activity.kind === "coordinate" ? `Find ${activity.target}` : "Guide your knight"}</h2>
        {activity.kind === "piece" ? <div className="pieces" role="group" aria-label="Piece choices">{activity.choices.map(p => <button key={p} data-piece={p} className={`piece-choice ${(help === 2 || done) && p === activity.answer ? "indicated" : ""}`} aria-disabled={done || undefined} onClick={() => { if (!alreadyDone.current) { if (p === activity.answer) complete(); else setMessage(`That's the ${p}. Let's look for the ${activity.answer} together.`); } }}><PieceArt piece={p} /><span>{titleCase(p)}</span></button>)}</div>
        : <Board activity={activity} originSelected={selected} demonstrated={help === 2} done={done} onSquare={chooseSquare} />}
        <div className="feedback" aria-live="polite" aria-atomic="true">{!done && <>{help > 0 && <p className="hint-message"><Icon name="spark" size={17} /><span><strong>{help === 1 ? "A little hint: " : "Let’s look together: "}</strong>{help === 1 ? activity.hint : demonstration}</span></p>}{message && <p>{message}</p>}</>}</div>
        {!done && help < 2 && <button className="secondary" onClick={hint}><Icon name="spark" size={17} /> {help === 0 ? "Get a hint" : "Show me"}</button>}
        {done && <div className="success"><p className="eyebrow"><Icon name={earnedNow ? "trophy" : "check"} size={16} /> Stop complete</p><h3 ref={success} tabIndex={-1}>{earnedNow ? "Your first knight trophy!" : "Nicely explored!"}</h3>
          <p>{earnedNow ? "You’ve earned a trophy and a golden pennant for your castle." : "Stay a moment, or see what’s next on your trail."}</p><button className="primary" onClick={onNext}>Continue <Icon name="arrow" size={16} /></button></div>}
      </div>
    </div>
  </section>;
}

export default function Home() {
  const [state, setState] = useState<State | null>(null);
  const current = useRef<State | null>(null);
  const canSave = useRef(true);
  const pendingWrite = useRef(false);
  const [saving, setSaving] = useState(false);
  const [storageNotice, setStorageNotice] = useState("");
  const [screen, setScreen] = useState<Screen>("profiles");
  const [activity, setActivity] = useState<Activity>(activities[0]);
  const [earnedNow, setEarnedNow] = useState(false);
  const [visit, setVisit] = useState(0);
  const focusMain = useRef(false);
  const active = state?.profiles.find(p => p.id === state.activeId);
  useEffect(() => {
    let mounted = true;
    async function restore() {
      let restored: State;
      try { restored = await load(); } catch {
        if (!mounted) return;
        restored = emptyState; canSave.current = false;
        setStorageNotice("We couldn’t read this device’s saved explorers. You can play for now without saving. Reload to try again.");
      }
      if (!mounted) return;
      current.current = restored; setState(restored);
      setScreen(restored.profiles.some(p => p.id === restored.activeId) ? "today" : "profiles");
    }
    void restore();
    return () => { mounted = false; };
  }, []);
  useEffect(() => {
    if (focusMain.current) document.getElementById(screen === "lesson" ? "lesson-title" : "hero-title")?.focus();
  }, [screen, visit]);
  function show(next: Screen) { focusMain.current = true; setScreen(next); }
  async function store(next: State) {
    if (pendingWrite.current) return false;
    pendingWrite.current = true; setSaving(true);
    try {
      if (canSave.current) { await save(next); setStorageNotice(""); }
    } catch { setStorageNotice("This device couldn’t save your changes. You can keep playing, but this progress may be lost when you leave."); }
    finally { current.current = next; setState(next); pendingWrite.current = false; setSaving(false); }
    return true;
  }
  async function choose(id: string) {
    const latest = current.current;
    if (!latest || !latest.profiles.some(p => p.id === id)) return;
    if (await store({ ...latest, activeId: id })) show("today");
  }
  async function create(name: string, avatar: string) {
    if (!current.current) return;
    const next = addProfile(current.current, name, avatar);
    if (await store(next)) show("today");
  }
  function start(next: Activity) { setActivity(next); setEarnedNow(false); setVisit(n => n + 1); show("lesson"); }
  async function finishLesson(assistance: Assistance) {
    const latest = current.current;
    if (!latest || !active || latest.activeId !== active.id) return false;
    const previous = latest.profiles.find(p => p.id === active.id);
    const stored = await store(finish(latest, active.id, activity.id, assistance));
    if (stored) setEarnedNow(activity.id === firstKnight?.id && !previous?.completed[activity.id]);
    return stored;
  }
  function continueTrail() {
    const latest = current.current?.profiles.find(p => p.id === active?.id);
    const next = latest && activities.find(a => !latest.completed[a.id]);
    if (next) start(next); else show("today");
  }
  const inLesson = active && screen === "lesson";
  return <><a className="skip" href="#main">Skip to adventure</a>
    <header className="mast"><div className="frame mast-inner"><div className="wordmark"><span className="brand-mark"><Icon name="bird" size={31} /></span>Squarelark</div>
      {active && screen !== "profiles" ? <button className="switcher" disabled={saving} onClick={() => show("profiles")} aria-label={`Switch profile: ${displayName(active)}`}><Avatar animal={active.avatar} /><span>{displayName(active)}</span><svg width="12" height="9" viewBox="0 0 12 9" aria-hidden="true"><path d="m2 2 4 4 4-4" fill="none" stroke="currentColor" strokeWidth="2" /></svg></button>
      : <span className="local-label"><span className="status-dot" /> Local play</span>}</div></header>
    <main className="frame main" id="main">
      {storageNotice && <p className="storage-warning" role="alert">{storageNotice}</p>}
      <fieldset className="save-guard" disabled={saving} aria-label="Adventure" aria-busy={saving}>
      {!state ? <p className="loading" role="status">Opening your field guide…</p> : inLesson ? <Lesson key={`${active.id}-${activity.id}-${visit}`} activity={activity} earnedNow={earnedNow} onFinish={finishLesson} onNext={continueTrail} onToday={() => show("today")} />
      : <><Hero today={screen === "today"} decorated={!!(active && firstKnight && active.completed[firstKnight.id])} />{screen === "today" && active ? <Today profile={active} onStart={start} /> : <ProfilePicker state={state} onChoose={choose} onCreate={create} />}</>}
      </fieldset>
    </main>
    <footer className="frame footer"><span><Icon name="bird" size={17} /> Squarelark field guide</span><span><Icon name="device" size={14} /> On this device only</span></footer>
  </>;
}
