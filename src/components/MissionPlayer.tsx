import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import {
  actions, challengeTopics, correctMovementTrace, exactTargets, initialPosition, isGuided, lessons, movementDemonstration, movementPaths, movementRules, pieceNames, play, solution, targetSquares, worldFor,
  type Action, type Mission, type Position,
} from "../engine";
import { boardSquares, isDark, squares, type Orientation } from "../game";
import type { Assistance, RecordInput } from "../learning";
import { CoordinateLabelsToggle, Icon, Listen, OrientationPicker, PieceArt, pieceClues, titleCase } from "./FieldGuide";

export type PlayerCallbacks = {
  initialHelp?: Assistance;
  onHelp: (mode: Assistance) => Promise<boolean>;
  onRecord: (events: AttemptEvent[]) => Promise<boolean>;
  onNext: () => void;
  onBack: () => void;
};
export type JourneyCelebration = {
  nextTitle?: string; nextWorld?: string; lengthReached: boolean; outingProgress: number; outingLength: number; complete: boolean;
};
type Props = PlayerCallbacks & {
  mission: Exclude<Mission, { kind: "notation" }>;
  trail: string;
  back: string;
  firstTrophy: boolean;
  introduced: boolean;
  journey?: JourneyCelebration;
  onDoneForNow?: () => void;
  onReplayJourney?: () => void;
  onExplore?: () => void;
  vision?: { orientation: Orientation; onOrient: (orientation: Orientation) => void; showCoordinates: boolean; onCoordinates: (shown: boolean) => void; last: boolean; mode: "round" | "parent" };
};
export type AttemptEvent = Pick<RecordInput, "id" | "assistance" | "outcome" | "now" | "visionMode">;
type Move = Extract<Action, { from: string }>;

export function Board({ mission, position, selected, marked, demo, done, onSquare, orientation, marker, clue, showCoordinates = true, selectionPuzzle, drawing, patterns = [], answerPaths = [] }: {
  mission: Mission; position: Position; selected: string[]; marked: string[];
  demo?: Action; done: boolean; onSquare: (square: string) => void;
  orientation?: Orientation; marker?: string; clue?: string; showCoordinates?: boolean; selectionPuzzle: boolean;
  drawing?: { onChange: (path: string[]) => void; onCancel: () => void };
  patterns?: string[][]; answerPaths?: string[][];
}) {
  const order = boardSquares(orientation ?? "white");
  const [focusSquare, setFocusSquare] = useState(orientation ? "" : position.actor || (mission.kind === "coordinate" ? mission.region[0] : squares[0]));
  const nodes = useRef(new Map<string, HTMLButtonElement>());
  const arrowId = useId();
  const gesture = useRef<{ id: number; x: number; y: number; clientX: number; clientY: number; path: string[]; moved: boolean } | null>(null);
  const suppressClick = useRef(false);
  function cancelDrawing() {
    if (!gesture.current) return;
    gesture.current = null; suppressClick.current = true; drawing?.onCancel();
  }
  function beginDrawing(e: PointerEvent<HTMLDivElement>) {
    suppressClick.current = false;
    if (!drawing || done || !e.isPrimary || e.button !== 0 || !(e.target instanceof Element)) return;
    const square = e.target.closest<HTMLButtonElement>("[data-square]")?.dataset.square;
    if (square !== position.actor) return;
    e.preventDefault();
    nodes.current.get(square)?.focus({ preventScroll: true });
    const board = e.currentTarget, rect = board.getBoundingClientRect();
    gesture.current = {
      id: e.pointerId, x: (e.clientX - rect.left - board.clientLeft) / board.clientWidth * 8,
      y: (e.clientY - rect.top - board.clientTop) / board.clientHeight * 8,
      clientX: e.clientX, clientY: e.clientY, path: [square], moved: false,
    };
    drawing.onChange([square]);
    e.currentTarget.setPointerCapture(e.pointerId);
  }
  function draw(e: PointerEvent<HTMLDivElement>) {
    const active = gesture.current;
    if (!active || active.id !== e.pointerId || !drawing || done) return;
    const distance = Math.hypot(e.clientX - active.clientX, e.clientY - active.clientY);
    if (distance === 0 || !active.moved && distance <= 4) return;
    const board = e.currentTarget, rect = board.getBoundingClientRect();
    const left = rect.left + board.clientLeft, top = rect.top + board.clientTop;
    const cellWidth = board.clientWidth / 8, cellHeight = board.clientHeight / 8;
    if (e.clientX < left || e.clientY < top || e.clientX >= left + board.clientWidth || e.clientY >= top + board.clientHeight) {
      cancelDrawing(); board.releasePointerCapture(e.pointerId); return;
    }
    active.moved = true;
    const endX = (e.clientX - left) / cellWidth, endY = (e.clientY - top) / cellHeight;
    // Sample in board space: scrolling or status-text reflow must not shift the preceding point.
    const steps = Math.max(1, Math.ceil(Math.hypot(endX - active.x, endY - active.y) * 4));
    for (let i = 1; i <= steps; i++) {
      const x = active.x + (endX - active.x) * i / steps;
      const y = active.y + (endY - active.y) * i / steps;
      if (Math.abs(x % 1 - .5) > .35 || Math.abs(y % 1 - .5) > .35) continue;
      const square = order[Math.floor(y) * 8 + Math.floor(x)];
      if (square === active.path.at(-1)) continue;
      if (square === active.path.at(-2)) active.path.pop();
      else active.path.push(square);
    }
    active.x = endX; active.y = endY; active.clientX = e.clientX; active.clientY = e.clientY;
    drawing.onChange([...active.path]);
  }
  function finishDrawing(e: PointerEvent<HTMLDivElement>) {
    if (gesture.current?.id !== e.pointerId) return;
    draw(e);
    suppressClick.current = true;
    gesture.current = null;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
  }
  const points = (path: string[]) => path.map(square => {
    const index = order.indexOf(square);
    return `${(index % 8 + .5) * 100},${(Math.floor(index / 8) + .5) * 100}`;
  }).join(" ");
  function moveFocus(e: KeyboardEvent<HTMLButtonElement>, square: string) {
    const i = order.indexOf(square), row = Math.floor(i / 8), col = i % 8;
    const next: Record<string, number> = {
      ArrowLeft: row * 8 + Math.max(col - 1, 0), ArrowRight: row * 8 + Math.min(col + 1, 7),
      ArrowUp: Math.max(row - 1, 0) * 8 + col, ArrowDown: Math.min(row + 1, 7) * 8 + col,
      Home: row * 8, End: row * 8 + 7,
    };
    if (Object.hasOwn(next, e.key)) { e.preventDefault(); nodes.current.get(order[next[e.key]])?.focus(); }
  }
  const dots: string[] = [];
  if ((mission.kind === "knight" || mission.kind === "fork") && demo && "from" in demo) {
    const i = squares.indexOf(demo.from), j = squares.indexOf(demo.to);
    const dx = (j % 8) - (i % 8), dy = Math.floor(j / 8) - Math.floor(i / 8);
    const step = Math.abs(dx) === 2 ? Math.sign(dx) : Math.sign(dy) * 8;
    dots.push(squares[i + step], squares[i + 2 * step]);
  }
  return <div className="board-wrap"><div className={`board${drawing ? " trace-board" : ""}`} role="group" aria-label={orientation ? `Chessboard, ${titleCase(orientation)}-facing` : "Chessboard"} aria-describedby="board-help"
    onPointerDown={beginDrawing} onPointerMove={draw} onPointerUp={finishDrawing} onPointerCancel={cancelDrawing} onLostPointerCapture={cancelDrawing}>
    {order.map((s, i) => {
      const piece = position.pieces.find(p => p.square === s);
      const outside = mission.kind === "coordinate" && !mission.region.includes(s);
      const target = marked.includes(s), chosen = selected.includes(s);
      const fileClue = showCoordinates && i >= 56 && clue?.[0] === s[0], rankClue = showCoordinates && i % 8 === 0 && clue?.[1] === s[1];
      const label = [s, isDark(s) ? "dark square" : "light square", piece && `${piece.color} ${piece.type}`,
        outside && "outside the patch", target && "highlighted goal", chosen && "selected",
        fileClue && "highlighted file label", rankClue && "highlighted rank label", marker === s && "marker placed",
        drawing && chosen && `ribbon step ${selected.indexOf(s)}`].filter(Boolean).join(", ");
      return <button type="button" key={s} ref={node => { if (node) nodes.current.set(s, node); else nodes.current.delete(s); }}
        data-testid={`square-${s}`} data-square={s} aria-label={label} aria-disabled={done || outside || undefined}
        aria-pressed={selectionPuzzle && !outside ? chosen : undefined} tabIndex={(focusSquare || order[0]) === s ? 0 : -1}
        className={`square ${isDark(s) ? "dark" : "light"} ${chosen ? "selected" : ""} ${target ? "target" : ""} ${piece?.color === "black" ? "black-piece" : ""} ${outside ? "outside" : ""}`}
        onFocus={() => setFocusSquare(s)} onKeyDown={e => moveFocus(e, s)} onClick={e => {
          if (e.detail && suppressClick.current) { suppressClick.current = false; return; }
          if (!done && !outside) onSquare(s);
        }}>
        {showCoordinates && i % 8 === 0 && <span className={`rank${rankClue ? " axis-clue" : ""}`} aria-hidden="true">{s[1]}</span>}
        {showCoordinates && i >= 56 && <span className={`file${fileClue ? " axis-clue" : ""}`} aria-hidden="true">{s[0]}</span>}
        {marker === s ? <span className="placed-marker"><Icon name="check" size={21} /></span>
          : piece ? <PieceArt piece={piece.type} /> : target ? <span className="square-star"><Icon name="spark" size={24} /></span> : null}
        {dots.includes(s) && <span className="demo-dot" />}
        {chosen && selectionPuzzle && <span className="square-check"><Icon name="check" size={12} /></span>}
        {drawing && chosen && selected.indexOf(s) > 0 && <span className="trace-step" aria-hidden="true">{selected.indexOf(s)}</span>}
      </button>;
    })}
    {(patterns.length > 0 || drawing || answerPaths.length > 0) && <svg className="movement-arrows" viewBox="0 0 800 800" preserveAspectRatio="none" aria-hidden="true">
      <defs>{[["pattern", "#285d46"], ["answer", "#705017"], ["drawn", "#173c70"]].map(([name, color]) =>
        <marker key={name} id={`${arrowId}-${name}`} markerUnits="userSpaceOnUse" markerWidth="24" markerHeight="24" refX="22" refY="12" orient="auto">
          <path d="M0 0 24 12 0 24Z" fill={color} />
        </marker>)}</defs>
      {patterns.map((path, i) => <polyline key={`pattern-${i}`} data-testid="pattern-arrow" className="pattern-arrow" points={points(path)} markerEnd={`url(#${arrowId}-pattern)`} />)}
      {answerPaths.map((path, i) => <polyline key={`answer-${i}`} data-testid="answer-arrow" className="answer-arrow" points={points(path)} markerEnd={`url(#${arrowId}-answer)`} />)}
      {drawing && selected.length > 1 && <polyline data-testid="drawn-path" className="drawn-path" points={points(selected)} markerEnd={`url(#${arrowId}-drawn)`} />}
    </svg>}
  </div>{mission.kind !== "coordinate" && mission.kind !== "movement" && <p className="board-help" id="board-help">Tap a square, or use arrow keys and Enter.</p>}</div>;
}

function PieceChoices({ mission, demonstrated, locked, onPick }: {
  mission: Extract<Mission, { kind: "piece" }>; demonstrated: boolean; locked: boolean; onPick: (piece: string) => void;
}) {
  const n = pieceNames.indexOf(mission.answer);
  const group = pieceNames.filter((_, i) => [n, (n + 2) % 6, (n + 3) % 6].includes(i));
  const choices = [...group, group[2], group[0], group[1]];
  return <div className="pieces" role="group" aria-label="Piece choices">
    {choices.map((type, i) => {
      const black = i >= 3;
      return <button key={`${type}-${black}`} type="button" disabled={locked} aria-label={black ? `Black ${type}` : titleCase(type)} title={`${black ? "Black" : "White"} ${type}`}
        className={`piece-choice ${black ? "black-piece" : ""} ${demonstrated && type === mission.answer ? "indicated" : ""}`} onClick={() => onPick(type)}>
        <PieceArt piece={type} /><span>{titleCase(type)}</span>
      </button>;
    })}
  </div>;
}

const headings = { piece: "Meet the piece", movement: "Learn the movement", coordinate: "Read the board", knight: "Make an L", rook: "Follow a straight path", bishop: "Find a diagonal", danger: "Look for attacks", fork: "Plan two threats", pawn: "Race to the far bank", interaction: "Play the interaction", tactic: "Explore a tactic" };
const objectives = { piece: "Choose a piece", movement: "Follow a movement pattern", coordinate: "Explore the squares", knight: "Guide your knight", rook: "Guide your rook", bishop: "Guide your bishop", danger: "Mark the pieces in danger", fork: "Find a knight fork", pawn: "Guide your pawns", interaction: "Make the idea happen", tactic: "Make the idea happen" };

export default function MissionPlayer({ mission: m, trail, back, firstTrophy, introduced, initialHelp, onHelp, onRecord, onNext, onBack, vision,
  journey, onDoneForNow, onReplayJourney, onExplore }: Props) {
  const [position, setPosition] = useState(() => initialPosition(m));
  const [selected, setSelected] = useState<string[]>([]);
  const [help, setHelp] = useState<0 | 1 | 2>(initialHelp === "demonstrated" ? 2 : initialHelp === "hinted" ? 1 : 0);
  const [message, setMessage] = useState("");
  const [done, setDone] = useState(false);
  const [pending, setPending] = useState<{ events: AttemptEvent[]; accept: () => void } | null>(null);
  const busy = useRef(false);
  const success = useRef<HTMLHeadingElement>(null);
  const swipeStart = useRef<{ x: number; y: number } | null>(null);
  const open = position.result === "playing" && !done && !pending;
  const options = useMemo(() => actions(m, position), [m, position]);
  const demonstrationPlan = useMemo(() => {
    if (help !== 2 || position.result !== "playing") return { step: undefined, error: "" };
    try { return { step: solution(m, position)?.[0], error: "" }; } catch (error) {
      return { step: undefined, error: `The demonstration could not be calculated. ${error instanceof Error ? error.message : "Try restarting the board."}` };
    }
  }, [m, position, help]);
  const demo = demonstrationPlan.step;
  const compact = m.kind === "coordinate" || m.kind === "movement";
  const tracing = m.kind === "movement" && m.objective === "trace";
  const revealMovement = m.kind === "movement" && (m.guided || help === 2);
  const multi = m.kind === "danger" || m.kind === "movement" && m.objective === "destinations" || (m.kind === "coordinate" && !vision && (!m.guided || m.objective !== "square"));
  const targets = targetSquares(m);
  const marked = m.kind === "movement" ? m.choices : m.kind === "coordinate" && (m.guided || help === 2) || help === 2 && multi ? targets
    : demo && "to" in demo ? [demo.to] : [];
  if ("capture" in m && !m.capture) marked.push(...position.remaining);
  const introduction = m.kind === "movement" && m.guided ? movementRules[m.piece] : m.kind === "piece" ? `${m.introduction} ${pieceClues[m.answer]}`
    : m.kind === "coordinate" && m.guided && m.objective === "square" ? `Find the letter ${m.value[0]} along the bottom, then the number ${m.value[1]} up the side. The star shows where they meet.`
    : m.introduction;
  const demonstration = m.kind === "movement" ? m.objective === "trace"
    ? `Follow ${movementPaths(m, m.choices[0])[0].join(", ")}. Then check your path.`
    : `The movement arrows lead to ${targets.join(", ")}. Mark these stars, then check.`
    : m.kind === "piece" ? `Both outlined shapes are the ${m.answer}. Choose either one.`
    : m.kind === "coordinate" || m.kind === "danger" ? `Look for ${targets.join(", ")}.${multi ? " Select those squares, then check." : " Tap the star."}`
    : demo ? "pass" in demo ? "There is no legal move. Choose Pass turn." : `Select the ${position.pieces.find(p => p.square === demo.from)?.type} on ${demo.from}, then the marked square ${demo.to}.`
    : demonstrationPlan.error || "There is no winning route from here. Restart the board and we’ll look together.";
  const challengeName = m.kind === "interaction" || m.kind === "tactic"
    ? challengeTopics[m.kind].find(topic => topic.id === m.topic)?.name : undefined;
  const showIntroduction = !introduced || m.kind === "movement" || m.kind === "interaction" || m.kind === "tactic" || (m.kind === "coordinate" && m.guided);
  useEffect(() => { if (done) success.current?.focus(); }, [done]);
  function startSwipe(e: PointerEvent<HTMLDivElement>) {
    if (!journey || e.pointerType !== "touch" || !e.isPrimary || !(e.target instanceof Element) ||
      e.target.closest("button,a,input,select,textarea,[role=button]")) return;
    swipeStart.current = { x: e.clientX, y: e.clientY };
  }
  function finishSwipe(e: PointerEvent<HTMLDivElement>) {
    const start = swipeStart.current;
    swipeStart.current = null;
    if (!start || e.pointerType !== "touch" || journey?.complete || !journey?.nextTitle ||
      !(e.target instanceof Element) || e.target.closest("button,a,input,select,textarea,[role=button]")) return;
    const dx = e.clientX - start.x, dy = e.clientY - start.y;
    if (dx < -64 && Math.abs(dy) < 52) onNext();
  }

  async function submit(action: NonNullable<typeof pending>) {
    if (busy.current) return;
    busy.current = true;
    try {
      if (await onRecord(action.events)) { setPending(null); action.accept(); }
      else setPending(action);
    } finally { busy.current = false; }
  }
  function record(won: boolean, accept: () => void) {
    if (!open || busy.current) return;
    const assistance: Assistance = isGuided(m) || help === 2 ? "demonstrated" : help === 1 ? "hinted" : "independent";
    const event = (outcome: AttemptEvent["outcome"]): AttemptEvent => ({ id: crypto.randomUUID(), now: new Date(), outcome, assistance,
      ...(vision ? { visionMode: vision.mode } : {}) });
    void submit({ events: won ? [event("practice"), event("completed")] : [event("practice")], accept: () => { accept(); if (won) setDone(true); } });
  }
  function check(answers: string[]) {
    const won = exactTargets(m, answers);
    record(won, () => {
      setMessage(won ? "" : vision ? `That was ${answers[0]}. Try again, or look for the file and rank.` : "Have another look. You can change your selection and try again.");
    });
  }
  function move(a: Action) {
    const next = play(m, position, a);
    let reply = "";
    if (m.kind === "pawn" && next.moves === position.moves + 2) {
      const from = position.pieces.find(p => p.color === "black" && !next.pieces.some(n => n.square === p.square && n.color === "black")
        && ("pass" in a || a.to !== p.square));
      const to = next.pieces.find(p => p.color === "black" && !position.pieces.some(n => n.square === p.square && n.color === "black"));
      reply = from && to ? ` Black moved ${from.square} to ${to.square}.` : " Black passed.";
    }
    record(next.result === "won", () => {
      setPosition(next); setSelected([]);
      setMessage(("pass" in a ? "You passed." : `You moved ${a.from} to ${a.to}.`) + reply);
    });
  }
  function chooseSquare(s: string) {
    if (!open || busy.current) return;
    if (m.kind === "movement") {
      if (tracing) {
        if (s === m.from) { setSelected([s]); setMessage(""); return; }
        if (!selected.length) { setMessage(`Start with your ${m.piece} on ${m.from}.`); return; }
        setSelected(path => s === path.at(-1) ? path : s === path.at(-2) ? path.slice(0, -1) : [...path, s]);
        setMessage(""); return;
      }
      if (!m.choices.includes(s)) { setMessage("Choose the starred squares you can reach in one move."); return; }
    }
    if (m.kind === "coordinate" && !multi) return check([s]);
    if (multi) {
      if (m.kind === "danger" && !position.pieces.some(p => p.color === "white" && p.square === s)) {
        setMessage("Mark white pieces you think are attacked. No pieces move in this mission."); return;
      }
      setSelected(list => list.includes(s) ? list.filter(v => v !== s) : [...list, s]); setMessage(""); return;
    }
    const piece = position.pieces.find(p => p.square === s);
    if (piece?.color === "white" && (m.kind === "pawn" || position.actor === s)) {
      setSelected([s]); setMessage(`${titleCase(piece.type)} selected on ${s}. Choose a destination.`); return;
    }
    const action = options.find((a): a is Move => "from" in a && a.from === selected[0] && a.to === s);
    if (action) move(action);
    else setMessage(selected.length ? "That move doesn’t quite fit. Try another square or ask for a hint." : "First select your white piece, then choose its destination.");
  }
  function restart() { setPosition(initialPosition(m)); setSelected([]); setMessage("A fresh board. Try another path."); }
  function checkPath() {
    if (m.kind !== "movement") return;
    const won = correctMovementTrace(m, selected);
    record(won, () => {
      setMessage(won ? "" : "That ribbon does not fit this piece's move yet. Start at the piece and follow each square, or ask for help.");
      if (won) setPosition(p => ({ ...p, pieces: p.pieces.map(piece => ({ ...piece, square: m.choices[0] })) }));
    });
  }
  async function askForHelp() {
    if (!open || busy.current || help === 2) return;
    busy.current = true;
    try {
      if (await onHelp(help === 0 ? "hinted" : "demonstrated")) { setHelp(help === 0 ? 1 : 2); setMessage(""); }
    } finally { busy.current = false; }
  }
  const controls = !pending && !done && <div className="actions-row">{open && help < 2 && !(m.kind === "movement" && m.guided) && <button className="secondary" onClick={() => void askForHelp()}><Icon name="spark" size={17} /> {help === 0 ? "Get a hint" : "Show me"}</button>}
    {!vision && <button className="text-action" onClick={restart}><Icon name="replay" size={16} /> Restart board</button>}</div>;
  const hint = !done && help > 0 && position.result === "playing" && <p className="hint-message"><Icon name="spark" size={17} /><span><strong>{help === 1 ? "A little hint: " : "Let’s look together: "}</strong>{help === 1 ? m.hint : demonstration}</span></p>;
  return <section className={`activity${compact ? " board-activity" : ""}`}>
    <button className="back-action" onClick={onBack}><Icon name="back" size={16} /> {back}</button>
    <div className="lesson-top"><p className="eyebrow"><Icon name="trail" size={16} /> {trail}</p><h1 tabIndex={-1} id="page-title">{m.title}</h1></div>
    <div className="lesson-layout"><div className="lesson-guide paper">
      <p className="eyebrow"><Icon name="book" size={16} /> Field guide</p><h2>{vision ? "Place a marker" : headings[m.kind]}</h2>
      {m.kind === "piece" && <div className="guide-piece"><PieceArt piece={m.answer} /></div>}
      {m.kind === "knight" && <svg className="jump-sketch" viewBox="0 0 132 64" aria-hidden="true"><path d="M12 4h106v54H12z" fill="#dde7ce" /><path fill="#9eb798" d="M12 4h26v27H12zm52 0h27v27H64zM38 31h26v27H38zm53 0h27v27H91z" /><path fill="none" stroke="#77541c" strokeWidth="4" strokeDasharray="3 5" d="M26 44h52V18" /><circle cx="26" cy="44" r="5" fill="#184e3d" /><path fill="#184e3d" d="m78 9 6 9h-12z" /></svg>}
      {showIntroduction && <p>{introduction}</p>}
      <p className="instruction">{m.instruction}</p>
      {m.kind === "movement" && <p className="board-instructions" id="board-help">{tracing
        ? "Draw from the piece through each square, or tap each square of the path. Arrow keys and Enter work too."
        : "Tap the reachable stars, or use arrow keys and Enter."}</p>}
      {m.kind === "movement" && m.piece === "king" && <p className="play-note">Empty-board pattern only. King safety comes later.</p>}
      {m.kind === "coordinate" && <p className="board-instructions" id="board-help">
        {m.region.length < 64 && "Play in the clear patch. "}Tap a square, or use arrow keys and Enter.
      </p>}
      {vision ? <><OrientationPicker orientation={vision.orientation} onChange={vision.onOrient} disabled={!open} />
        <CoordinateLabelsToggle shown={vision.showCoordinates} onChange={vision.onCoordinates} disabled={!open} /></>
        : <details className="rule-book"><summary>{showIntroduction ? "How this works" : "Revisit the introduction"}</summary><p>{!showIntroduction && introduction !== lessons[m.kind] && <>{introduction} </>}{m.kind === "movement" ? movementRules[m.piece] : lessons[m.kind]}</p></details>}
      <Listen text={[showIntroduction && introduction, m.instruction, help === 2 ? demonstration : help === 1 ? m.hint : ""].filter(Boolean).join(" ")} />
      {compact && <>{controls}<div className="feedback" aria-live="polite" aria-atomic="true">{hint}</div></>}
    </div><div className="play paper"><p className="eyebrow"><Icon name="leaf" size={16} /> Your turn</p>
      <h2>{m.kind === "coordinate" && m.objective === "square" && vision?.mode === "parent" ? "Find the called square"
        : m.kind === "coordinate" && m.objective === "square" && (m.guided || vision) ? `Find ${m.value}` : challengeName ?? objectives[m.kind]}</h2>
      {m.kind === "piece" ? <><p className="play-note">Both colors have the same shapes. Choose either {m.answer}.</p>
        <PieceChoices mission={m} locked={!open} demonstrated={help === 2 || done} onPick={p => record(p === m.answer, () => setMessage(`That’s the ${p}. Let’s look for the ${m.answer} together.`))} /></> :
        <Board mission={m} position={position} selected={selected} marked={marked} demo={demo} done={!open} onSquare={chooseSquare}
            selectionPuzzle={multi} orientation={vision?.orientation} showCoordinates={vision?.showCoordinates} marker={vision && done ? targets[0] : undefined}
            clue={vision && help === 1 && m.kind === "coordinate" ? m.value : undefined}
            patterns={revealMovement && m.kind === "movement" ? movementDemonstration(m) : undefined}
            answerPaths={revealMovement && m.kind === "movement" ? targets.map(to => movementPaths(m, to)[0]) : undefined}
            drawing={tracing ? {
              onChange: path => { setSelected(path); setMessage(""); },
              onCancel: () => { setSelected([]); setMessage("Drawing cancelled. Start again at the piece, or tap the squares."); },
            } : undefined} />}
      {tracing && !done && <div className="selection-bar"><span aria-live="polite">{selected.length ? `Ribbon: ${selected.join(" → ")}` : "Start at the piece"}</span>
        <button className="primary" disabled={!open || selected.length < 2} onClick={checkPath}>Check path</button>
        <button className="text-action" disabled={!open} onClick={() => { setSelected([]); setMessage("Path cleared. Try another ribbon."); }}>Clear path</button></div>}
      {multi && !done && <div className="selection-bar"><span aria-live="polite">{selected.length ? `Marked: ${selected.join(", ")}` : "Nothing marked yet"}</span><button className="primary" disabled={!selected.length || !open} onClick={() => check(selected)}>Check selection</button></div>}
      {options.some(a => "pass" in a) && <button className="secondary" disabled={!open} onClick={() => move({ pass: true })}>Pass turn</button>}
      {"maxMoves" in m && !done && <p className="play-note">Moves: {position.moves} of {m.maxMoves} · {position.remaining.length} {position.remaining.length === 1 ? "goal" : "goals"} left</p>}
      <div className="feedback" aria-live="polite" aria-atomic="true">{!done && <>{message && <p>{message}</p>}
        {!compact && hint}
        {position.result === "lost" && <p>{m.kind === "pawn" ? "Black reached the far bank first."
          : m.kind === "interaction" || m.kind === "tactic" ? `That move is legal, but it doesn’t make the ${challengeName?.toLowerCase()} yet.`
            : "The goal is still waiting."} This counts as practice. Restart to try a new path.</p>}
        {position.result === "draw" && <p>This race is a draw. Your practice counts. Restart to try a different path.</p>}</>}</div>
      {pending ? <div className="retry-note" role="alert"><p>Your last action hasn’t been saved. Your board is waiting here.</p><button className="secondary" onClick={() => void submit(pending)}>Retry saving this action</button></div>
        : !compact && controls}
      {done && <div className="success" data-journey={journey ? "true" : undefined} onPointerDown={startSwipe} onPointerUp={finishSwipe} onPointerCancel={() => { swipeStart.current = null; }}>
        <p className="eyebrow"><Icon name={firstTrophy ? "trophy" : "check"} size={16} /> Stop complete</p>
        <h3 ref={success} tabIndex={-1}>{vision ? `Marker placed on ${targets[0]}!` : firstTrophy ? "Your first knight trophy!" : "Nicely explored!"}</h3>
        <p>{vision ? "Leave whenever you’re ready. Your markers count as practice." : firstTrophy ? "You’ve earned a trophy and a golden pennant for your castle." : "Stay a moment, or see what’s next on your trail."}</p>
        {journey ? journey.complete
          ? <><p className="journey-crossing">You’ve completed the recommended adventure. Your progress and rewards are saved.</p>
            <div className="actions-row"><button className="primary" onClick={onReplayJourney}><Icon name="replay" size={16} /> Replay adventure</button>
              <button className="secondary" onClick={onExplore}>Explore worlds <Icon name="arrow" size={16} /></button></div></>
          : <><p className="journey-crossing">{journey.nextWorld && journey.nextWorld !== worldFor(m.kind)
            ? `The path now winds into ${journey.nextWorld}.` : `Next on your journey: ${journey.nextTitle}.`}</p>
            {journey.nextWorld && journey.nextWorld !== worldFor(m.kind) && <p>Next activity: {journey.nextTitle}.</p>}
            {journey.lengthReached && <p>Your {journey.outingLength}-stop outing is complete. You can stop here or deliberately continue.</p>}
            <div className="actions-row"><button className="primary" onClick={onNext}>{journey.lengthReached ? "Keep going" : `Next: ${journey.nextTitle}`} <Icon name="arrow" size={16} /></button>
              <button className="text-action" onClick={onDoneForNow}>Done for now</button></div>
            <p className="play-note">You can also swipe left here to go next. The Next button works with keyboard and touch.</p></>
          : <button className="primary" onClick={onNext}>{vision ? vision.mode === "parent" ? "Back to Vision practice" : vision.last ? "Finish round" : "Next marker" : "Continue"} <Icon name="arrow" size={16} /></button>}</div>}
    </div></div>
  </section>;
}
