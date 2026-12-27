"use client";

import { useEffect, useId, useRef, useState } from "react";
import type { Mission, Position } from "../engine";
import { boardSquares, isDark } from "../game";
import { pieceNames, type Piece } from "../movementGeometry";
import type { Learner } from "../learning";
import { boardAnswer, type BoardAnswer } from "../moveFeedback";
import { visionLabRecommendation } from "../recall";
import type { LessonRewards } from "../rewardProgress";
import { visionLab, type VisionCard } from "../visionLab";
import { beginVisionLab, evaluateVisionLab, strongerVisionHelp, visionLabTransition, visionLabView, type VisionLabState } from "../visionLabPlay";
import { AnswerMark, Board } from "./board/Board";
import { LessonSaveRetry } from "./ChildLesson";
import { Listen, PieceArt, titleCase } from "./FieldGuide";
import type { AttemptEvent, PlayerCallbacks } from "./MissionPlayer";
import { lessonAwardLabels, narrateMoveResult, RewardUpdates } from "./MoveFeedback";
import styles from "./VisionLab.module.css";

const families = {
  rebuild: ["Camera Owl", "Look, hide, and put the pieces back."],
  change: ["Find the change", "Spot what moved or went missing."],
  pattern: ["Pattern Twins", "Find the same shape on another board."],
  ghost: ["Ghost Moves", "Picture where a piece can go."],
  defender: ["Missing defender", "Place a friend to guard a piece."],
  safe: ["Safe square", "Look for threats before you move."],
} as const;

export function VisionLabLobby({ profile, clock, onStart, onBack }: {
  profile: Learner; clock?: Parameters<typeof visionLabRecommendation>[1];
  onStart: (card: VisionCard) => void; onBack: () => void;
}) {
  const { completed, settings: { paused } } = profile;
  const recommendation = !paused && clock ? visionLabRecommendation(profile, clock) : undefined;
  const suggested = visionLab.find(card => card.id === recommendation?.activityId);
  return <section className={styles.lobby} aria-label="Chess Vision Lab">
    <button className="text-action" type="button" onClick={onBack}>Back to Vision practice</button>
    <h1 id="page-title" tabIndex={-1}>Chess Vision Lab</h1>
    <p>Look closely, try a board, and stop whenever you like. There is no timer.</p>
    {paused
      ? <p role="status">Play is paused. A grown-up can turn it back on.</p>
      : suggested && <button className="primary" type="button" onClick={() => onStart(suggested)}>
        {recommendation?.kind === "revisit" ? "Revisit" : "Try next"}: {suggested.title}
      </button>}
    {Object.entries(families).map(([kind, [name, description]]) => <section key={kind} className="paper">
      <h2>{name}</h2>
      <p>{description}</p>
      <div className={styles.cards}>{visionLab.filter(card => card.kind === kind).map(card =>
        <button key={card.id} className="mission-link" type="button" disabled={paused} onClick={() => onStart(card)}>
          <strong>{card.title}</strong><span>{completed[card.id] ? "Revisit" : card.stage === "transfer" ? "Try a new board" : "Try board"}</span>
        </button>)}</div>
    </section>)}
  </section>;
}

type LabView = ReturnType<typeof visionLabView>;
function PatternBoard({ pieces, orientation }: { pieces: readonly Piece[]; orientation: VisionCard["orientation"] }) {
  const bySquare = new Map(pieces.map(piece => [piece.square, piece]));
  return <span className={styles.miniBoard} aria-hidden="true">
    {boardSquares(orientation).map(square => {
      const piece = bySquare.get(square);
      return <span key={square} className={`${isDark(square) ? styles.dark : styles.light}${piece?.color === "black" ? ` ${styles.black}` : ""}`}>
        {piece && <PieceArt piece={piece.type} />}
      </span>;
    })}
  </span>;
}

const placements = (pieces: readonly Piece[]) => pieces.map(p => `${p.color} ${p.type} on ${p.square}`).join("; ");

export function VisionLabBoard({ card, boardMission, view, locked, showCoordinates, onSquare, onPattern, answer }: {
  card: VisionCard; boardMission: Mission; view: LabView; locked: boolean; showCoordinates?: boolean;
  answer?: BoardAnswer;
  onSquare: (square: string) => void; onPattern?: (id: "a" | "b" | "c") => void;
}) {
  const patternId = useId();
  if (view.phase === "ready") return null;
  if (card.kind === "pattern") return <div className={styles.patterns}>
    <div className={styles.reference}>
      <h3>Look at this pattern</h3>
      <PatternBoard pieces={view.board} orientation={card.orientation} />
      <span className={styles.patternDescription}>{placements(view.board)}</span>
    </div>
    <div className={styles.choices} role="group" aria-label="Pattern choices">
      {card.choices.map(({ id, board }) => {
        const label = id.toUpperCase();
        return <button key={id} type="button" className={styles.patternChoice} aria-label={`Choose pattern ${label}`}
          aria-describedby={`${patternId}-${id}`} aria-pressed={view.pattern === id} disabled={locked}
          onClick={() => onPattern?.(id)}>
          <span>Pattern {label}{view.shownPatterns.includes(id) ? " (twin)" : ""}</span>
          <PatternBoard pieces={board} orientation={card.orientation} />
          <span id={`${patternId}-${id}`} className={styles.patternDescription}>{placements(board)}</span>
        </button>;
      })}
    </div>
  </div>;

  const actor = "actor" in card ? card.actor : card.kind === "defender" ? card.target : "";
  const side = view.board.find(piece => piece.square === actor)?.color ?? card.orientation;
  const position: Position = { pieces: view.board, actor, remaining: [], moves: 0, passes: 0, turn: side, result: "playing" };
  return <>
    <Board key={view.phase === "observe" || view.phase === "show" ? view.phase : "play"}
      mission={boardMission} position={position} orientation={card.orientation} selected={view.selected}
      marked={view.marked} selectionPuzzle={view.phase !== "observe"} done={locked} onSquare={onSquare}
      showCoordinates={showCoordinates} answer={answer} />
    <p id="board-help" className="board-help">
      {view.phase === "observe" ? "Look at the pieces. Use arrow keys to explore the board." : "Tap a square, or use arrow keys and Enter."}
    </p>
  </>;
}

const copyFor = (card: VisionCard, phase: LabView["phase"]) => {
  if (phase === "ready") return ["Ready to look?", "Open the board when you're ready."];
  if (phase === "observe") return [
    "Take a good look",
    card.kind === "change" ? "Look at the pieces before you change the board." : "Look where the pieces are. Hide them when you're ready.",
  ];
  if (phase === "show") return ["Look together", "Study the example, then go back to try it."];
  if (phase === "complete") return ["Nicely explored!", "You solved this Vision Lab board."];
  if (card.kind === "rebuild") return ["Rebuild the board", "Pick a piece below, then choose its square."];
  if (card.kind === "change") return ["Spot the change", card.instruction];
  return ["Your turn", card.instruction];
};

export function visionLabCues(card: VisionCard, state: VisionLabState, view: LabView) {
  const [label, instruction] = copyFor(card, state.phase);
  const orientation = `${titleCase(card.orientation)}-facing board. ${titleCase(card.orientation)} pieces start at the bottom.`;
  const focus = card.kind === "defender" ? `Place a ${card.missing.color} ${card.missing.type} to guard the piece on ${card.target}.`
    : card.kind === "ghost" || card.kind === "safe" ? `Move the piece on ${card.actor}.` : "";
  const hint = state.phase === "answer" && state.help === "hinted" ? card.hint : "";
  const shown = state.phase !== "show" ? ""
    : card.kind === "rebuild" ? placements(view.board)
      : card.kind === "pattern" ? `Twin: Pattern ${view.shownPatterns.join(", ").toUpperCase()}.`
        : `Try ${view.shownSquares.join(" or ")}.`;
  const narration = [instruction, orientation, focus, hint && `Hint: ${hint}`, shown].filter(Boolean).join(" ");
  return { label, instruction, orientation, focus, hint, shown, narration };
}

type PlayerProps = PlayerCallbacks & {
  card: VisionCard; boardMission: Mission; attemptKey: string; paused: boolean;
  showCoordinates?: boolean; backLabel?: string; nextLabel?: string; replayAllowed?: boolean; restoreSavedExample?: boolean;
  onReplay?: () => Promise<boolean>;
};
type PieceChoice = Omit<Piece, "square"> | "erase";

export function VisionLabPlayer(props: PlayerProps) {
  return props.paused ? <section className="paper">
    <h1>{props.card.title}</h1>
    <p role="status">Play is paused. A grown-up can turn it back on.</p>
    <button className="text-action" type="button" onClick={props.onBack}>{props.backLabel ?? "Back to Vision Lab"}</button>
  </section> : <VisionLabRound key={JSON.stringify([props.attemptKey, props.card.id])} {...props} />;
}

function VisionLabRound({ card, boardMission, initialHelp = "independent", onHelp, onRecord, onPrizeViewed, onNext, onBack,
  showCoordinates, backLabel = "Back to Vision Lab", nextLabel = "Continue", replayAllowed = true, onReplay, restoreSavedExample }: PlayerProps) {
  const [state, setState] = useState<VisionLabState>(() => {
    const initial = beginVisionLab(card, initialHelp);
    return restoreSavedExample && initialHelp === "demonstrated" ? { ...initial, phase: "show" } : initial;
  });
  const savedHelp = strongerVisionHelp(state.help, initialHelp);
  if (savedHelp !== state.help) setState({ ...state, help: savedHelp });
  const [piece, setPiece] = useState<PieceChoice>();
  const [pending, setPending] = useState<AttemptEvent | null>(null);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");
  const [answer, setAnswer] = useState<BoardAnswer>();
  const [awards, setAwards] = useState<LessonRewards | null>(null);
  const busy = useRef(false), heading = useRef<HTMLHeadingElement>(null);
  const player = useRef<HTMLElement>(null);
  const view = visionLabView(card, state);
  const { label, instruction, orientation, focus, hint, shown, narration } = visionLabCues(card, state, view);
  const open = state.phase === "answer" && !saving && !pending;
  const awardLabels = lessonAwardLabels(awards);
  const listenText = state.phase === "complete"
    ? narrateMoveResult({ text: `${label} ${instruction}` }, awards)
    : narration;

  useEffect(() => { heading.current?.focus(); }, [state.phase]);

  function apply(input: Parameters<typeof visionLabTransition>[2]) {
    if (busy.current || pending) return;
    setAnswer(undefined);
    setNotice("");
    setState(current => visionLabTransition(card, current, input));
  }

  async function help(mode: "hinted" | "demonstrated") {
    if (!open || busy.current) return;
    setAnswer(undefined);
    busy.current = true;
    setSaving(true);
    setNotice("");
    try {
      if (await onHelp(mode)) setState(current => visionLabTransition(card, current, { type: "acknowledged-help", mode }));
      else setNotice("Help was not saved. Try again.");
    } finally {
      busy.current = false;
      setSaving(false);
    }
  }

  async function submit(event: AttemptEvent) {
    if (busy.current) return;
    setAnswer(undefined);
    busy.current = true;
    setSaving(true);
    setNotice("");
    try {
      const accepted = await onRecord(event);
      if (!accepted) {
        setPending(event);
      } else {
        setPending(null);
        setAnswer(boardAnswer(event.outcome, card.kind === "rebuild" ? view.board.map(p => p.square) : view.selected[0]));
        if (event.outcome === "completed") {
          setAwards(accepted.awards);
          setState(current => visionLabTransition(card, current, { type: "completed" }));
        } else setNotice("Not quite. Look again and try a different answer.");
      }
    } finally {
      busy.current = false;
      setSaving(false);
    }
  }

  function check() {
    if (!open) return;
    const result = evaluateVisionLab(card, state, initialHelp);
    if (result) void submit({ id: crypto.randomUUID(), now: new Date(), ...result });
  }

  function choosePiece(selection: PieceChoice, keyboard: boolean) {
    setPiece(selection);
    if (keyboard) player.current?.querySelector<HTMLButtonElement>('[data-square][tabindex="0"]')?.focus();
  }

  return <section ref={player} className={styles.player} aria-label="Vision Lab activity">
    <button type="button" className="text-action" disabled={saving} onClick={onBack}>{backLabel}</button>
    <h1>{card.title}</h1>
    <h2 ref={heading} tabIndex={-1}>{label}</h2>
    <p>{instruction}</p>
    <p className={styles.orientation}>{orientation}</p>
    {focus && <p>{focus}</p>}
    <VisionLabBoard card={card} boardMission={boardMission} view={view} locked={!open} showCoordinates={showCoordinates} answer={answer}
      onSquare={square => { if (open) apply({ type: "square", square, piece }); }}
      onPattern={id => { if (open) apply({ type: "pattern", id }); }} />
    {card.kind === "rebuild" && state.phase === "answer" && <div className={styles.palette}>
      {(["white", "black"] as const).map(color => <div key={color} role="group" aria-label={`${titleCase(color)} pieces`}>
        <p>{titleCase(color)} pieces</p>
        <div className={styles.pieces}>{pieceNames.map(type =>
          <button type="button" className={color === "black" ? styles.black : undefined} key={type}
            aria-label={`${titleCase(color)} ${type}`} disabled={!open} aria-pressed={piece !== "erase" && piece?.type === type && piece.color === color}
            onClick={event => choosePiece({ type, color }, event.detail === 0)}><PieceArt piece={type} /></button>)}</div>
      </div>)}
      <button type="button" className="secondary" disabled={!open} aria-pressed={piece === "erase"}
        onClick={event => choosePiece("erase", event.detail === 0)}>Erase a piece</button>
      {piece && <p role="status">{piece === "erase" ? "Choose a square to erase its piece." : `Pick a square for the ${piece.color} ${piece.type}.`}</p>}
    </div>}
    {hint && <p role="status">Hint: {hint}</p>}
    {shown && <p role="status">{shown}</p>}
    {notice && <p role="status">{answer?.status === "wrong" && !answer.squares.length && <AnswerMark status="wrong" />} {notice}</p>}
    <Listen text={listenText}
      interruptKey={["ready", "observe", "answer", "show", "complete"].indexOf(state.phase)} />
    {pending && <LessonSaveRetry onRetry={() => void submit(pending)} />}
    <div className="actions-row">
      {state.phase === "ready" && <button className="primary" type="button" onClick={() => apply({ type: "look" })}>Look at the board</button>}
      {state.phase === "observe" && <button className="primary" type="button" onClick={() => apply({ type: "hide" })}>
        {card.kind === "change" ? "Change the board" : "Hide the board"}</button>}
      {state.phase === "answer" && <>
        <button className="primary" type="button" disabled={!open || !view.hasAnswer} onClick={check}>Check answer</button>
        <button className="secondary" type="button" disabled={!open || !view.hasAnswer} onClick={() => apply({ type: "clear" })}>Clear answer</button>
        {!hint && state.help !== "demonstrated" && initialHelp !== "demonstrated" &&
          <button className="secondary" type="button" disabled={!open} onClick={() => void help("hinted")}>Get a hint</button>}
        <button className="secondary" type="button" disabled={!open} onClick={() => void help("demonstrated")}>Show me</button>
      </>}
      {state.phase === "show" && <button className="primary" type="button" onClick={() => apply({ type: "return-to-answer" })}>Try the board</button>}
      {state.phase === "complete" && <>
        <button className="primary" type="button" onClick={onNext}>{nextLabel}</button>
        {replayAllowed && <button className="secondary" type="button" onClick={async () => {
          if (onReplay && !await onReplay()) return;
          setPiece(undefined); setAwards(null); apply({ type: "replay" });
        }}>Replay board</button>}
      </>}
    </div>
    {state.phase === "complete" && <>
      {awardLabels.length > 0 && <ul aria-label="New keepsakes">
        {awardLabels.map(award => <li key={award.id}>{award.label}</li>)}
      </ul>}
      <RewardUpdates awards={awards} onPrizeViewed={onPrizeViewed} />
    </>}
  </section>;
}
