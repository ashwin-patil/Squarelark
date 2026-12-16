import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent } from "react";
import type { Move, PieceSymbol } from "chess.js";
import { notationCatalog, type Mission } from "../engine";
import {
  notationExplanation, notationGame, notationMove, notationPosition, notationPrompt, notationQuestion,
  notationStageNames, notationStages, notationTopic, notationTopics, type NotationStage,
} from "../notation";
import type { Learner } from "../learning";
import { type AttemptEvent, type JourneyCelebration, type PlayerCallbacks } from "./MissionPlayer";
import { Board, type IllegalMoveVisual, type MoveAnimation } from "./board/Board";
import { pieceRuleCues, type BoardPoint } from "./board/geometry";
import { Icon, Listen, MeadowScene } from "./FieldGuide";
import { PageTitle } from "./ExplorerPages";

type NotationMission = Extract<Mission, { kind: "notation" }>;
export function NotationLobby({ profile, onStage, onStart }: {
  profile: Learner; onStage: (stage: NotationStage) => void; onStart: (mission: NotationMission) => void;
}) {
  const stage = profile.notationStage, stageIndex = notationStages.indexOf(stage);
  const topics = notationTopics.filter(topic => topic.stage === stage);
  const tasks = notationCatalog.filter(m => notationTopic(m).stage === stage);
  const next = tasks.find(m => !profile.completed[m.id]);
  return <>
    <PageTitle eyebrow="One move at a time" title="Read the Move">Start with basic moves, then add symbols when you feel ready. Every stage is open.</PageTitle>
    <section className="paper">
      <label className="form-label" htmlFor="notation-stage">Learning stage</label>
      <select id="notation-stage" value={stage} disabled={profile.settings.paused} onChange={event => {
        const selected = notationStages.find(value => value === event.target.value);
        if (selected) onStage(selected);
      }}>{notationStages.map((stage, index) => <option key={stage} value={stage}>{index + 1}. {notationStageNames[stage]}</option>)}</select>
      <p className="lede">{tasks.filter(m => profile.completed[m.id]).length} of {tasks.length} examples explored in this stage. Play a short section, stop, or revisit any card.</p>
      <div className="actions-row">{next
        ? <button className="primary" disabled={profile.settings.paused} onClick={() => onStart(next)}>Continue: {next.title}</button>
        : stageIndex < notationStages.length - 1
          ? <button className="primary" disabled={profile.settings.paused} onClick={() => onStage(notationStages[stageIndex + 1])}>Try next stage: {notationStageNames[notationStages[stageIndex + 1]]}</button>
          : <p>This stage is explored. Choose another stage or revisit any example whenever you like.</p>}</div>
      {topics.map(topic => {
        const examples = tasks.filter(m => m.topic === topic.id);
        return <section className="piece-topic" key={topic.id}><h2>{topic.name}</h2><p>{topic.lesson}</p>
          <div className="mission-grid">{examples.map(m => <button className="mission-link" disabled={profile.settings.paused} key={m.id} onClick={() => onStart(m)}>
            <strong>{m.title}</strong><span>{profile.completed[m.id] ? "Revisit" : m.guided ? "Try together" : "Explore"}</span>
          </button>)}</div></section>;
      })}
    </section>
  </>;
}

export default function NotationPlayer({ mission: m, backLabel, initialHelp, onHelp, onRecord, onNext, onBack, journey, onDoneForNow, onReplayJourney, onExplore }: PlayerCallbacks & {
  mission: NotationMission; backLabel?: string; journey?: JourneyCelebration; onDoneForNow?: () => void; onReplayJourney?: () => void; onExplore?: () => void;
}) {
  const [game, setGame] = useState(() => notationGame(m));
  const [selected, setSelected] = useState<string[]>([]);
  const [promotions, setPromotions] = useState<Move[]>([]);
  const [moved, setMoved] = useState(false), [done, setDone] = useState(false);
  const [help, setHelp] = useState(initialHelp === "demonstrated" ? 2 : initialHelp === "hinted" ? 1 : 0);
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState<{ events: AttemptEvent[]; accept: () => void } | null>(null);
  const [illegalMove, setIllegalMove] = useState<IllegalMoveVisual | null>(null);
  const [moveAnimation, setMoveAnimation] = useState<MoveAnimation | null>(null);
  const [invalidStreak, setInvalidStreak] = useState(0);
  const busy = useRef(false), success = useRef<HTMLHeadingElement>(null), questionHeading = useRef<HTMLHeadingElement>(null);
  const fxId = useRef(0);
  const errorTimer = useRef<number | null>(null);
  const swipeStart = useRef<{ x: number; y: number } | null>(null);
  const solution = useMemo(() => notationMove(m), [m]);
  const question = notationQuestion(m), topic = notationTopic(m);
  const examples = notationCatalog.filter(example => example.topic === m.topic);
  const index = examples.findIndex(example => example.id === m.id);
  const revealed = m.guided || help === 2;
  const position = useMemo(() => notationPosition(game), [game]);
  const open = !moved && !done && !pending;

  useEffect(() => () => {
    if (errorTimer.current !== null) window.clearTimeout(errorTimer.current);
  }, []);

  useEffect(() => { if (done) success.current?.focus(); else if (moved) questionHeading.current?.focus(); }, [done, moved]);

  const handleMoveAnimationDone = useCallback((id: number) => {
    setMoveAnimation(current => (current && current.id === id ? null : current));
  }, []);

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
    if (e.clientX - start.x < -64 && Math.abs(e.clientY - start.y) < 52) onNext();
  }
  async function submit(action: NonNullable<typeof pending>) {
    if (busy.current) return;
    busy.current = true;
    try {
      if (await onRecord(action.events)) { setPending(null); action.accept(); }
      else setPending(action);
    } finally { busy.current = false; }
  }
  function record(complete: boolean, accept: () => void) {
    if (busy.current || pending || done) return;
    const event = (outcome: AttemptEvent["outcome"]): AttemptEvent => ({
      id: crypto.randomUUID(), now: new Date(), outcome,
      assistance: revealed ? "demonstrated" : help === 1 ? "hinted" : "independent",
    });
    void submit({ events: complete ? [event("practice"), event("completed")] : [event("practice")], accept });
  }

  function showIllegalFeedback(from: string, to: string, input: "tap" | "drag" | "keyboard", customCue?: string) {
    const piece = position.pieces.find(p => p.square === from);
    if (!piece) return;
    if (errorTimer.current !== null) window.clearTimeout(errorTimer.current);
    setIllegalMove({
      id: ++fxId.current,
      from,
      to,
      piece,
      ruleCue: customCue ?? pieceRuleCues[piece.type],
      input,
    });
    errorTimer.current = window.setTimeout(() => {
      setIllegalMove(null);
      errorTimer.current = null;
    }, 2200);
  }

  function attempt(move: Move | undefined, meta?: { from: string; to: string; input: "tap" | "drag" | "keyboard"; dropPoint?: BoardPoint }) {
    const correct = move?.san === m.san;
    const movingPiece = move ? position.pieces.find(p => p.square === move.from) : undefined;
    const capturedPiece = move ? position.pieces.find(p => p.square === move.to) : undefined;
    record(correct && !question, () => {
      setPromotions([]);
      if (correct && move) {
        if (errorTimer.current !== null) window.clearTimeout(errorTimer.current);
        setIllegalMove(null);
        setInvalidStreak(0);
        const next = notationGame(m); next.move(move);
        setGame(next); setSelected([]); setMoved(true); setDone(!question); setMessage("");
        if (movingPiece) {
          setMoveAnimation({
            id: ++fxId.current,
            from: move.from,
            to: move.to,
            piece: movingPiece,
            fromPoint: meta?.dropPoint,
            captured: capturedPiece,
            capturedSquare: capturedPiece ? move.to : undefined,
            hop: movingPiece.type === "knight",
          });
        }
      } else {
        setInvalidStreak(n => n + 1);
        if (meta) {
          showIllegalFeedback(
            meta.from,
            meta.to,
            meta.input,
            move ? `${move.san} is legal — look for ${m.san}` : undefined,
          );
        }
        setMessage(move ? `That legal move is ${move.san}, not ${m.san}. The board is ready to try again.` : "That move is not legal here. Try another square or ask for help.");
      }
    });
  }

  function attemptFromTo(from: string, to: string, input: "tap" | "drag" | "keyboard", dropPoint?: BoardPoint) {
    if (busy.current || pending || moved || done) return;
    setIllegalMove(null);
    const options = game.moves({ verbose: true }).filter(move => move.from === from && move.to === to);
    if (options.some(move => move.promotion)) {
      setSelected([from]);
      setPromotions(options);
      setMessage("Choose the promotion named in the notation.");
    } else {
      attempt(options[0], { from, to, input, dropPoint });
    }
  }

  function choose(square: string) {
    if (busy.current || pending || moved || done) return;
    setIllegalMove(null);
    const piece = position.pieces.find(piece => piece.square === square);
    if (piece?.color === position.turn) { setSelected([square]); setPromotions([]); setMessage(`${piece.type} on ${square} selected. Choose its destination.`); return; }
    if (!selected.length) { setMessage(`Select a ${position.turn} piece first.`); return; }
    attemptFromTo(selected[0], square, "tap");
  }
  async function askHelp() {
    if (busy.current || pending || done || help === 2) return;
    busy.current = true;
    try {
      if (await onHelp(help === 0 ? "hinted" : "demonstrated")) {
        setHelp(help === 0 ? 1 : 2);
        setInvalidStreak(0);
        setIllegalMove(null);
      }
    } finally { busy.current = false; }
  }
  function restart() {
    if (errorTimer.current !== null) window.clearTimeout(errorTimer.current);
    setIllegalMove(null);
    setMoveAnimation(null);
    setInvalidStreak(0);
    setGame(notationGame(m));
    setSelected([]);
    setPromotions([]);
    setMoved(false);
    setMessage("A fresh board. Your requested help stays with this practice.");
  }

  const canDragSquare = useCallback((sq: string) => {
    if (!open) return false;
    return position.pieces.some(piece => piece.square === sq && piece.color === position.turn);
  }, [open, position]);

  const draggingConfig = {
    pieceAt: (sq: string) => position.pieces.find(piece => piece.square === sq),
    canDrag: canDragSquare,
    onSelectStart: (sq: string) => {
      setIllegalMove(null);
      setPromotions([]);
      setSelected([sq]);
    },
    onDrop: (from: string, to: string, dropPoint: BoardPoint) => {
      attemptFromTo(from, to, "drag", dropPoint);
    },
  };

  const showHelpButton = !done && !pending && !m.guided && help < 2;
  const nudgeHelp = showHelpButton && invalidStreak >= 3;
  const promotionNames: Record<PieceSymbol, string> = { q: "Queen", r: "Rook", b: "Bishop", n: "Knight", p: "Pawn", k: "King" };
  return <section className="activity board-activity notation-activity">
    <div className="lesson-bar">
      <button className="back-action" onClick={onBack}><Icon name="back" size={16} /> {backLabel ?? "Back to Read the Move"}</button>
      <div className="lesson-bar-title">
        <span className="eyebrow">{notationStageNames[topic.stage]} · {topic.name} · Example {index + 1} of {examples.length}</span>
        <h1 id="page-title" tabIndex={-1}>{m.title}</h1>
      </div>
      <Listen text={`${topic.lesson} ${m.instruction}`} />
    </div>
    <div className="board-stage">
      <div className="play play-stage">
        <Board
          mission={m}
          position={position}
          selected={selected}
          marked={!moved && revealed ? [solution.to] : []}
          done={!open}
          onSquare={choose}
          selectionPuzzle={false}
          answerPaths={!moved && revealed ? [[solution.from, solution.to]] : []}
          illegalMove={illegalMove}
          moveAnimation={moveAnimation}
          onMoveAnimationDone={handleMoveAnimationDone}
          onInteract={() => { if (illegalMove) setIllegalMove(null); }}
          dragging={draggingConfig}
        />
      </div>
      <aside className="coach-panel paper">
        <MeadowScene badge={notationPrompt(m)} mood={done ? "celebrate" : illegalMove ? "error" : "calm"} />
        <div className="notation-header">
          <div>
            <h2>{moved ? "Move played" : `Play ${m.san}`}</h2>
            <p className="instruction">{position.turn === "white" ? "White" : "Black"} {moved ? "is next." : "to move. Drag or tap the piece, then its destination."}</p>
          </div>
          <p className="notation-prompt" aria-label="Notation to read">{notationPrompt(m)}</p>
        </div>
        {promotions.length > 0 && <div className="actions-row" role="group" aria-label="Choose promotion">
          {promotions.map(move => <button className="secondary" key={move.promotion} onClick={() => attempt(move, { from: move.from, to: move.to, input: "tap" })}>
            {move.promotion && promotionNames[move.promotion]}</button>)}
        </div>}
        {!done && !pending && <div className="actions-row lesson-controls">
          {showHelpButton && <button className={`secondary${nudgeHelp ? " help-nudge" : ""}`} onClick={() => void askHelp()}><Icon name="spark" size={17} /> {help === 0 ? "Get a hint" : "Show me"}</button>}
          <button className="text-action" onClick={restart}><Icon name="replay" size={16} /> Restart board</button>
        </div>}
        <div className="feedback" aria-live="polite">
          {message && <p className={illegalMove ? "feedback-error" : undefined}>{message}</p>}
          {!done && (revealed || help === 1) && <p className="hint-message">{revealed
            ? `Try together: ${solution.from} to ${solution.to}${solution.promotion ? `, promote to ${promotionNames[solution.promotion]}` : ""}.${question ? ` Then choose: ${question.answer}.` : ""}`
            : `Look at the ${solution.piece === "p" ? "pawn's file" : "piece letter"}, then find the destination at the end of the move. ${m.hint}`}</p>}
        </div>
        {moved && question && !done && <div className="record-question"><h3 ref={questionHeading} tabIndex={-1}>{question.prompt}</h3>
          <div className="actions-row">{question.choices.map(answer => <button className="secondary" disabled={!!pending} key={answer} onClick={() => record(answer === question.answer, () => {
            if (answer === question.answer) { setDone(true); setMessage(""); }
            else setMessage("Have another look at the record. The played move stays on the board.");
          })}>{answer}</button>)}</div></div>}
        {pending && <div className="retry-note" role="alert"><p>Your last action has not been saved. The board is waiting.</p>
          <button className="secondary" onClick={() => void submit(pending)}>Retry saving this action</button></div>}
        {done && <div className="notation-explanation"><h2>Read its parts</h2><ul>{notationExplanation(m).map(part => <li key={part}>{part}</li>)}</ul></div>}
        {done && <div className="success" data-journey={journey ? "true" : undefined} onPointerDown={startSwipe} onPointerUp={finishSwipe} onPointerCancel={() => { swipeStart.current = null; }}>
          <h3 ref={success} tabIndex={-1}>Notation explored!</h3>
          <p>Your practice is saved. Stay, stop, or choose what comes next.</p>
          {journey ? journey.complete
            ? <><p className="journey-crossing">You’ve completed the recommended adventure. Your progress and rewards are saved.</p>
              <div className="actions-row"><button className="primary" onClick={onReplayJourney}>Replay adventure</button>
                <button className="secondary" onClick={onExplore}>Explore worlds <Icon name="arrow" size={16} /></button></div></>
            : <><p className="journey-crossing">{journey.nextWorld && journey.nextWorld !== "Foundation garden"
              ? `The path now winds into ${journey.nextWorld}.` : `Next on your journey: ${journey.nextTitle}.`}</p>
              {journey.nextWorld && journey.nextWorld !== "Foundation garden" && <p>Next activity: {journey.nextTitle}.</p>}
              {journey.lengthReached && <p>Your {journey.outingLength}-stop outing is complete. You can stop here or deliberately continue.</p>}
              <div className="actions-row"><button className="primary" onClick={onNext}>{journey.lengthReached ? "Keep going" : `Next: ${journey.nextTitle}`} <Icon name="arrow" size={16} /></button>
                <button className="text-action" onClick={onDoneForNow}>Done for now</button></div>
              <p className="play-note">You can also swipe left here to go next. The Next button works with keyboard and touch.</p></>
            : <div className="actions-row">
              <button className="primary" onClick={onNext}>{index < examples.length - 1 ? "Next example" : "Finish section"}</button>
              <button className="text-action" onClick={onBack}>Done for now</button>
            </div>}
        </div>}
        {m.setup.length > 0 && <details className="rule-book" open={m.topic === "en-passant"}><summary>Moves already played</summary><p>{m.setup.join(" · ")}</p>
          {m.topic === "en-passant" && <p>Last move: {m.setup.at(-1)}. The capture is available only on this turn.</p>}</details>}
        {m.context && <details className="rule-book"><summary>Position story</summary><p>{m.context}</p></details>}
        <details className="rule-book"><summary>Read, then play</summary><p>{topic.lesson}</p></details>
      </aside>
    </div>
  </section>;
}
