import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent } from "react";
import type { Move } from "chess.js";
import { notationCatalog, type Mission } from "../engine";
import {
  notationExplanation, notationGame, notationMove, notationPosition, notationPrompt, notationQuestion,
  notationStageNames, notationStages, notationTopic, notationTopics, type NotationStage,
} from "../notation";
import type { Learner } from "../learning";
import { boardAnswer, describeNotation, notationPieceNames, type BoardAnswer } from "../moveFeedback";
import type { LessonRewards } from "../rewardProgress";
import { type AttemptEvent, type JourneyCelebration, type PlayerCallbacks } from "./MissionPlayer";
import { Board, type IllegalMoveVisual, type MoveAnimation } from "./board/Board";
import { pieceRuleCues, type BoardPoint } from "./board/geometry";
import { Icon, Listen, titleCase } from "./FieldGuide";
import { lessonAwardLabels, moveResultDescription, MoveFeedback, narrateMoveResult, RewardUpdates } from "./MoveFeedback";
import { LessonAction, LessonCompanion, LessonFeedback, LessonProgress, LessonPrompt, LessonSaveRetry, LessonSuccess, type LessonMessage } from "./ChildLesson";
import { PageTitle } from "./ExplorerPages";

type NotationMission = Extract<Mission, { kind: "notation" }>;

function startingPieceCue({ san, from, to }: Move) {
  const qualifier = san.slice(1, san.indexOf(to, 1)).replace(/x$/, "");
  if (qualifier === from) return `Start on ${from}. The move names both its file and rank.`;
  if (qualifier === from[0]) return `Start with the piece on file ${from[0]}.`;
  if (qualifier === from[1]) return `Start with the piece on rank ${from[1]}.`;
  return null;
}

function notationRetryCue(move: Move, solution: Move, disambiguation: boolean) {
  if (solution.isKingsideCastle() || solution.isQueensideCastle()) {
    if (!move.isKingsideCastle() && !move.isQueensideCastle()) return "Castling moves the king and rook together.";
    return solution.isKingsideCastle() ? "O-O castles on the king's side." : "O-O-O castles on the queen's side.";
  }
  if (move.piece !== solution.piece) {
    return solution.piece === "p" ? "No piece letter means a pawn." : `${solution.san[0]} means the ${notationPieceNames[solution.piece]}.`;
  }
  if (move.to === solution.to) {
    if (solution.promotion && move.promotion && move.promotion !== solution.promotion) {
      return `After =${solution.promotion.toUpperCase()}, choose the ${notationPieceNames[solution.promotion]}.`;
    }
    if (disambiguation) {
      const originCue = startingPieceCue(solution);
      if (originCue) return originCue;
    }
  }
  return `${solution.to} is the destination in ${solution.san}.`;
}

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

export default function NotationPlayer({ mission: m, backLabel, nextLabel, practiceLabel, initialHelp, onHelp, onRecord, onPrizeViewed, onNext, onBack, journey, onDoneForNow, onReplayJourney, onExplore }: PlayerCallbacks & {
  mission: NotationMission; backLabel?: string; nextLabel?: string; practiceLabel?: string; journey?: JourneyCelebration; onDoneForNow?: () => void; onReplayJourney?: () => void; onExplore?: () => void;
}) {
  const [game, setGame] = useState(() => notationGame(m));
  const [selected, setSelected] = useState<string[]>([]);
  const [promotions, setPromotions] = useState<Move[]>([]);
  const [moved, setMoved] = useState(false), [done, setDone] = useState(false);
  const [awards, setAwards] = useState<LessonRewards | null>(null);
  const [help, setHelp] = useState(initialHelp === "demonstrated" ? 2 : initialHelp === "hinted" ? 1 : 0);
  const [helpAtQuestionEntry, setHelpAtQuestionEntry] = useState(help);
  const [message, setMessage] = useState<LessonMessage | null>(null);
  const [pending, setPending] = useState<{ event: AttemptEvent; accept: () => void } | null>(null);
  const [illegalMove, setIllegalMove] = useState<IllegalMoveVisual | null>(null);
  const [answer, setAnswer] = useState<BoardAnswer>();
  const [moveAnimation, setMoveAnimation] = useState<MoveAnimation | null>(null);
  const [invalidStreak, setInvalidStreak] = useState(0);
  const [speechVersion, setSpeechVersion] = useState(0);
  const busy = useRef(false), success = useRef<HTMLHeadingElement>(null), questionHeading = useRef<HTMLHeadingElement>(null);
  const fxId = useRef(0);
  const errorTimer = useRef<number | null>(null);
  const swipeStart = useRef<{ x: number; y: number; pointerId: number } | null>(null);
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

  useEffect(() => {
    if (done) success.current?.focus();
    else if (moved) questionHeading.current?.focus();
  }, [done, moved]);

  const handleMoveAnimationDone = useCallback((id: number) => {
    setMoveAnimation(current => (current && current.id === id ? null : current));
  }, []);

  function startSwipe(e: PointerEvent<HTMLDivElement>) {
    if (!journey || e.pointerType !== "touch" || !e.isPrimary || !(e.target instanceof Element) ||
      e.target.closest("button,a,input,select,textarea,[role=button]")) return;
    swipeStart.current = { x: e.clientX, y: e.clientY, pointerId: e.pointerId };
  }
  function finishSwipe(e: PointerEvent<HTMLDivElement>) {
    const start = swipeStart.current;
    swipeStart.current = null;
    if (!start || e.pointerType !== "touch" || !e.isPrimary || e.pointerId !== start.pointerId || journey?.complete || !journey?.nextTitle ||
      !(e.target instanceof Element) || e.target.closest("button,a,input,select,textarea,[role=button]")) return;
    if (e.clientX - start.x < -64 && Math.abs(e.clientY - start.y) < 52) onNext();
  }
  async function submit(action: NonNullable<typeof pending>) {
    if (busy.current) return;
    busy.current = true;
    setSpeechVersion(version => version + 1);
    setMessage(null);
    try {
      const accepted = await onRecord(action.event);
      if (accepted) {
        setPending(null);
        if (action.event.outcome === "completed") setAwards(accepted.awards);
        action.accept();
      }
      else setPending(action);
    } finally { busy.current = false; }
  }
  function record(outcome: AttemptEvent["outcome"], accept: () => void) {
    if (busy.current || pending || done) return;
    const event: AttemptEvent = {
      id: crypto.randomUUID(), now: new Date(), outcome,
      assistance: revealed ? "demonstrated" : help === 1 ? "hinted" : "independent",
    };
    void submit({ event, accept });
  }

  function showIllegalFeedback(from: string, to: string, input: "tap" | "drag" | "keyboard") {
    const piece = position.pieces.find(p => p.square === from);
    if (!piece) return;
    if (errorTimer.current !== null) window.clearTimeout(errorTimer.current);
    setIllegalMove({
      id: ++fxId.current,
      from,
      to,
      piece,
      ruleCue: pieceRuleCues[piece.type],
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
    const outcome = !move ? "illegal-move" : !correct ? "wrong-answer" : question ? "progress" : "completed";
    record(outcome, () => {
      setPromotions([]);
      setAnswer(boardAnswer(outcome, move?.to));
      if (correct && move) {
        if (errorTimer.current !== null) window.clearTimeout(errorTimer.current);
        setIllegalMove(null);
        setInvalidStreak(0);
        const next = notationGame(m); next.move(move);
        setGame(next); setSelected([]); setMoved(true); setDone(!question); setMessage(null);
        if (question) setHelpAtQuestionEntry(help);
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
        if (!move && meta) showIllegalFeedback(meta.from, meta.to, meta.input);
        const attemptedPiece = meta && position.pieces.find(piece => piece.square === meta.from);
        setMessage({ retry: true, text: move ? `That legal move is ${move.san}, not ${m.san}. ${notationRetryCue(move, solution, m.topic === "disambiguation")}`
          : `That move is not legal here. ${attemptedPiece ? `${pieceRuleCues[attemptedPiece.type]}.` : "Choose the piece named by the move."}` });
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
      setMessage({ text: "Choose the promotion named in the notation." });
    } else {
      attempt(options[0], { from, to, input, dropPoint });
    }
  }

  function choose(square: string) {
    if (busy.current || pending || moved || done) return;
    setAnswer(undefined);
    setIllegalMove(null);
    const piece = position.pieces.find(piece => piece.square === square);
    if (piece?.color === position.turn) { setSelected([square]); setPromotions([]); setMessage({ text: `${piece.type} on ${square} selected. Choose its destination.` }); return; }
    if (!selected.length) { setMessage({ text: `Select a ${position.turn} piece first.` }); return; }
    attemptFromTo(selected[0], square, "tap");
  }
  async function askHelp() {
    if (busy.current || pending || done || help === 2) return;
    busy.current = true;
    setSpeechVersion(version => version + 1);
    try {
      if (await onHelp(help === 0 ? "hinted" : "demonstrated")) {
        setHelp(help === 0 ? 1 : 2);
        setAnswer(undefined);
        setInvalidStreak(0);
        setIllegalMove(null);
        setMessage(null);
      }
    } finally { busy.current = false; }
  }
  function restart() {
    if (busy.current) return;
    setSpeechVersion(version => version + 1);
    setAnswer(undefined);
    if (errorTimer.current !== null) window.clearTimeout(errorTimer.current);
    setIllegalMove(null);
    setMoveAnimation(null);
    setInvalidStreak(0);
    setGame(notationGame(m));
    setSelected([]);
    setPromotions([]);
    setMoved(false);
    setMessage({ text: "A fresh board. Your requested help stays with this practice." });
  }

  const canDragSquare = useCallback((sq: string) => {
    if (!open) return false;
    return position.pieces.some(piece => piece.square === sq && piece.color === position.turn);
  }, [open, position]);

  const draggingConfig = {
    pieceAt: (sq: string) => position.pieces.find(piece => piece.square === sq),
    canDrag: canDragSquare,
    onSelectStart: (sq: string) => {
      setAnswer(undefined);
      setIllegalMove(null);
      setPromotions([]);
      setSelected([sq]);
      setMessage(null);
    },
    onDrop: (from: string, to: string, dropPoint: BoardPoint) => {
      attemptFromTo(from, to, "drag", dropPoint);
    },
  };

  const showHelpButton = !done && !pending && !m.guided && help < 2;
  const nudgeHelp = showHelpButton && invalidStreak >= 3;
  const result = done ? describeNotation(solution) : null;
  const side = position.turn === "white" ? "White" : "Black";
  const instruction = moved ? `${side} is next.` : `${side} to move. Choose the piece, then its destination.`;
  const recordCue = m.topic === "numbers" ? "Look at the number and count the dots after it."
    : m.topic === "results" ? "Read the score after the move."
      : "Look for the annotator’s marks after the move.";
  const helpCue = done ? null : revealed
    ? `Try together: ${solution.from} to ${solution.to}${solution.promotion ? `, promote to ${titleCase(notationPieceNames[solution.promotion])}` : ""}.${question ? ` Then choose: ${question.answer}.` : ""}`
    : help === 1 ? `Look at the ${solution.piece === "p" ? "pawn's file" : "piece letter"}, then find the destination at the end of the move. ${m.hint}` : null;
  const awardLabels = lessonAwardLabels(awards);
  const rewardContext = journey?.complete ? "journey" : journey?.lengthReached ? "outing" : undefined;
  const firstMoveCue = `${topic.lesson} ${helpCue ?? `Play ${m.san}. ${instruction}`}`;
  const listenText = result ? narrateMoveResult(result, awards, rewardContext) : message?.retry ? message.text
    : moved && question && help === helpAtQuestionEntry ? question.prompt
      : !moved && (m.guided || help === 0) ? firstMoveCue : helpCue ?? `Play ${m.san}. ${instruction}`;
  return <section className="activity board-activity notation-activity">
    <div className="lesson-bar">
      <button className="back-action" onClick={onBack}><Icon name="back" size={16} /> {backLabel ?? "Back to Read the Move"}</button>
      <div className="lesson-bar-title">
        <span className="eyebrow">{practiceLabel ?? <>{notationStageNames[topic.stage]} · {topic.name} · <LessonProgress current={index + 1} total={examples.length} /></>}</span>
        <h1 id="page-title" tabIndex={-1}>{m.title}</h1>
      </div>
      <Listen text={listenText} interruptKey={speechVersion} />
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
          answer={answer}
          answerPaths={!moved && revealed ? [[solution.from, solution.to]] : []}
          illegalMove={illegalMove}
          moveAnimation={moveAnimation}
          onMoveAnimationDone={handleMoveAnimationDone}
          onInteract={() => {
            setSpeechVersion(version => version + 1);
            if (illegalMove) setIllegalMove(null);
          }}
          dragging={draggingConfig}
        />
      </div>
      <aside className="coach-panel paper">
        <LessonCompanion mood={done ? "celebrate" : message?.retry ? "error" : "calm"} />
        <LessonPrompt title={moved ? "Move played" : `Play ${m.san}`} notation={notationPrompt(m)}>
          {instruction}
        </LessonPrompt>
        {promotions.length > 0 && <div className="actions-row" role="group" aria-label="Choose promotion">
          {promotions.map(move => <button className="secondary" key={move.promotion} onClick={() => attempt(move, { from: move.from, to: move.to, input: "tap" })}>
            {move.promotion && titleCase(notationPieceNames[move.promotion])}</button>)}
        </div>}
        {!done && !pending && <div className="actions-row lesson-controls">
          {showHelpButton && <button className={`secondary${nudgeHelp ? " help-nudge" : ""}`} onClick={() => void askHelp()}><Icon name="spark" size={17} /> {help === 0 ? "Get a hint" : "Show me"}</button>}
          <button className="text-action" onClick={restart}><Icon name="replay" size={16} /> Restart board</button>
        </div>}
        <LessonFeedback message={message}>
          {helpCue && <p className="hint-message">{helpCue}</p>}
        </LessonFeedback>
        {moved && question && !done && <div className="record-question"><h3 ref={questionHeading} tabIndex={-1}>{question.prompt}</h3>
          <div className="actions-row">{question.choices.map(answer => <button className="secondary" disabled={!!pending} key={answer} onClick={() => record(answer === question.answer ? "completed" : "wrong-answer", () => {
            if (answer === question.answer) { setDone(true); setMessage(null); }
            else setMessage({ retry: true, text: `Have another look at the record. ${recordCue}` });
          })}>{answer}</button>)}</div></div>}
        {pending && <LessonSaveRetry onRetry={() => void submit(pending)} />}
        {done && <div className="notation-explanation"><h2>Read its parts</h2><ul>{notationExplanation(m).map(part => <li key={part}>{part}</li>)}</ul></div>}
        {done && <LessonSuccess title="Notation explored!" headingRef={success} headingDescription={moveResultDescription(awardLabels)} data-journey={journey ? "true" : undefined} onPointerDown={startSwipe} onPointerUp={finishSwipe} onPointerCancel={() => { swipeStart.current = null; }}>
          {result && <MoveFeedback result={result} awards={awardLabels} />}
          <p>Stay, stop, or choose what comes next.</p>
          {journey ? journey.complete
            ? <><p className="journey-crossing">You’ve completed the recommended adventure.</p>
              <div className="actions-row"><LessonAction onClick={onReplayJourney}>Replay adventure</LessonAction>
                <button className="secondary" onClick={onExplore}>Explore worlds <Icon name="arrow" size={16} /></button>
                <button className="text-action" onClick={onDoneForNow}>Done for now</button></div></>
            : <><p className="journey-crossing">{journey.nextWorld && journey.nextWorld !== "Foundation garden"
              ? `The path now winds into ${journey.nextWorld}.` : `Next on your journey: ${journey.nextTitle}.`}</p>
              {journey.nextWorld && journey.nextWorld !== "Foundation garden" && <p>Next activity: {journey.nextTitle}.</p>}
              {journey.lengthReached && <p>Your {journey.outingLength}-stop outing is complete. You can stop here or deliberately continue.</p>}
              <div className="actions-row"><LessonAction onClick={onNext}>{journey.lengthReached ? "Keep going" : `Next: ${journey.nextTitle}`} <Icon name="arrow" size={16} /></LessonAction>
                <button className="text-action" onClick={onDoneForNow}>Done for now</button></div></>
            : <div className="actions-row">
              <LessonAction onClick={onNext}>{nextLabel ?? (practiceLabel ? "Continue" : index < examples.length - 1 ? "Next example" : "Finish section")}</LessonAction>
              <button className="text-action" onClick={onBack}>Done for now</button>
            </div>}
          <RewardUpdates awards={awards} onPrizeViewed={onPrizeViewed} journey={rewardContext} />
          {journey && !journey.complete && <p className="play-note">You can also swipe left here to go next. The Next button works with keyboard and touch.</p>}
        </LessonSuccess>}
        {m.setup.length > 0 && <details className="rule-book" open={m.topic === "en-passant"}><summary>Moves already played</summary><p>{m.setup.join(" · ")}</p>
          {m.topic === "en-passant" && <p>Last move: {m.setup.at(-1)}. The capture is available only on this turn.</p>}</details>}
        {m.context && <details className="rule-book"><summary>Position story</summary><p>{m.context}</p></details>}
        <details className="rule-book"><summary>Read, then play</summary><p>{topic.lesson}</p></details>
      </aside>
    </div>
  </section>;
}
