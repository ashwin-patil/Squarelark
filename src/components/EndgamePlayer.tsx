import { Chess, type Move } from "chess.js";
import { useEffect, useMemo, useRef, useState } from "react";
import { endgameTurn, type EndgameMission } from "../endgame";
import { mastersTurn, type MastersMission } from "../masters";
import { boardAnswer, legalMoveRetry, notationPieceNames } from "../moveFeedback";
import { notationPosition } from "../notation";
import { Board } from "./board/Board";
import { LessonAction, LessonCompanion, LessonFeedback, LessonPrompt, LessonSaveRetry, LessonSuccess } from "./ChildLesson";
import { Icon, Listen, PieceArt, titleCase } from "./FieldGuide";
import type { AttemptEvent, PlayerCallbacks, RecordAcceptance } from "./MissionPlayer";
import { lessonAwardLabels, MoveFeedback, moveResultDescription, narrateMoveResult, RewardUpdates } from "./MoveFeedback";

type Props = PlayerCallbacks & {
  mission: EndgameMission | MastersMission; trail: string; backLabel: string; resume?: string;
  nextLabel?: string; onDoneForNow?: () => void;
};
type Result = ReturnType<ReturnType<typeof endgameTurn | typeof mastersTurn>["play"]>;
type Submission = { event: AttemptEvent; result: Result };
const describe = (move: Move) => `${notationPieceNames[move.piece]} from ${move.from} to ${move.to}${
  move.promotion ? `, choose ${notationPieceNames[move.promotion]}` : ""}.`;

export default function EndgamePlayer({ mission, trail, backLabel, resume, initialHelp = "independent", onBack, onNext, onRecord,
  onHelp, onPrizeViewed, nextLabel = "Continue", onDoneForNow }: Props) {
  const masters = mission.kind === "masters";
  const [first, setFirst] = useState<Extract<Result, { outcome: "progress" }> | undefined>(() => {
    if (!masters || !resume) return;
    const saved = mastersTurn(mission).play(resume);
    if (saved.outcome !== "progress") throw new Error("Missing saved Puzzle Masters reply.");
    return saved;
  });
  const turn = useMemo(() => masters ? mastersTurn(mission, first?.move.lan)
    : { ...endgameTurn(mission, first?.move.lan), context: mission.introduction }, [masters, mission, first]);
  const side = turn.game.turn() === "w" ? "white" : "black";
  const [selected, setSelected] = useState<string>();
  const [promotions, setPromotions] = useState<Move[]>([]);
  const [help, setHelp] = useState(!masters && mission.guided ? "demonstrated" : initialHelp);
  const [feedback, setFeedback] = useState<Result>();
  const [pending, setPending] = useState<Submission>();
  const [pendingClue, setPendingClue] = useState<Result>();
  const [helpFailed, setHelpFailed] = useState(false);
  const [saved, setSaved] = useState<Exclude<RecordAcceptance, false>>();
  const [saving, setSaving] = useState(false);
  const [speechVersion, setSpeechVersion] = useState(0);
  const busy = useRef(false);
  const board = useRef<HTMLDivElement>(null);
  const returnFocus = useRef<string | undefined>(undefined);
  const success = useRef<HTMLHeadingElement>(null);
  const action = useRef<HTMLButtonElement>(null);
  const done = feedback?.outcome === "completed";
  const progress = feedback?.outcome === "progress" ? feedback : undefined;
  const retry = feedback?.outcome === "wrong-answer" || feedback?.outcome === "illegal-move";
  const locked = saving || !!pending || !!pendingClue;
  const choosing = promotions.length > 0;
  const boardLocked = locked || !!feedback || choosing;
  const played = feedback && "move" in feedback ? feedback.move : undefined;
  const feedbackText = feedback?.outcome === "wrong-answer" ? legalMoveRetry(feedback.text) : feedback?.text;
  const position = useMemo(() => notationPosition(played ? new Chess(played.after) : turn.game), [played, turn]);
  const pieceAt = (square: string) => position.pieces.find(p => p.square === square);
  const example = !feedback && help === "demonstrated" ? turn.answers[0] : undefined;
  const cue = example ? `Try together: ${describe(example)}` : !feedback && help === "hinted" ? turn.hint : undefined;
  const reply = progress?.reply ?? first?.reply;
  const other = side === "white" ? "Black" : "White";
  const context = reply ? `Example reply for ${other}: ${describe(reply)}` : turn.escapes.length
    ? `${turn.context} Stars show the other king's ${turn.escapes.length} safe steps now.` : turn.context;
  const prompt = choosing ? "Choose a new piece." : progress ? "Watch one possible reply." : turn.instruction;
  const awards = saved?.awards ?? null;
  const labels = lessonAwardLabels(awards);
  const listen = done ? narrateMoveResult(feedback, awards)
    : [progress ? other : titleCase(side), prompt, context, feedbackText, cue].filter(Boolean).join(" ");
  useEffect(() => {
    if (done) success.current?.focus();
    else if (feedback || choosing) action.current?.focus();
    else if (returnFocus.current) {
      board.current?.querySelector<HTMLButtonElement>(returnFocus.current)?.focus();
      returnFocus.current = undefined;
    }
  }, [done, feedback, choosing]);

  function resumeBoard(keyboard: boolean) {
    if (keyboard) {
      const square = promotions[0]?.from ?? progress?.move.to ?? played?.from;
      returnFocus.current = square ? `[data-square="${square}"]` : '[data-square][tabindex="0"]';
    }
    if (progress) setFirst(progress);
    setFeedback(undefined);
    setPromotions([]);
    setSelected(undefined);
  }

  async function persistHelp(mode: "hinted" | "demonstrated") {
    const ok = await onHelp(mode);
    setHelpFailed(!ok);
    if (ok) setHelp(mode);
    return ok;
  }

  async function askHelp() {
    if (busy.current || pending || feedback) return;
    busy.current = true;
    setSaving(true);
    try {
      if (await persistHelp(help === "independent" ? "hinted" : "demonstrated")) {
        setFeedback(pendingClue);
        setPendingClue(undefined);
      }
    } finally { busy.current = false; setSaving(false); }
  }

  async function submit(attempt: Submission) {
    if (busy.current) return;
    busy.current = true;
    setSaving(true);
    try {
      const accepted = await onRecord(attempt.event);
      if (!accepted) { setPending(attempt); return; }
      setPending(undefined);
      setSelected(undefined);
      setPromotions([]);
      const result = attempt.result;
      // Coaching can reveal an answer. Never repeat the saved attempt to retry just the clue.
      if ((result.outcome === "wrong-answer" || result.outcome === "illegal-move") && help === "independent") {
        if (masters) setHelp("hinted");
        else if (!await persistHelp("hinted")) {
          setPendingClue(result);
          return;
        }
      }
      setSaved(accepted);
      setFeedback(result);
    } finally { busy.current = false; setSaving(false); }
  }

  function answer(code: string) {
    if (locked || feedback || busy.current) return;
    const result = turn.play(code);
    void submit({ result, event: { id: crypto.randomUUID(), now: new Date(), outcome: result.outcome, assistance: help,
      ...(masters ? { mastersMove: code } : {}) } });
  }
  function move(from: string, to: string) {
    if (boardLocked || busy.current || pieceAt(to)?.color === side) return;
    const options = turn.moves.filter(m => m.from === from && m.to === to && m.promotion);
    if (options.length) setPromotions(options);
    else answer(from + to);
  }
  function choose(square: string) {
    if (boardLocked || busy.current) return;
    if (selected === square) setSelected(undefined);
    else if (pieceAt(square)?.color === side) setSelected(square);
    else if (selected) move(selected, square);
  }

  return <section className="activity board-activity">
    <div className="lesson-bar">
      <button className="back-action" disabled={saving} onClick={onBack}><Icon name="back" size={16} /> {masters && !done && (progress || first) ? "Pause puzzle" : backLabel}</button>
      <div className="lesson-bar-title"><span className="eyebrow">{trail}</span><h1 id="page-title" tabIndex={-1}>{mission.title}</h1></div>
      <Listen text={listen} interruptKey={speechVersion} />
    </div>
    <div className="board-stage">
      <div ref={board} className="play play-stage">
        <Board mission={mission} position={position} orientation={side} done={boardLocked} onSquare={choose}
          onInteract={() => setSpeechVersion(version => version + 1)}
          selectionPuzzle={false} selected={selected ? [selected] : []}
          answer={feedback && boardAnswer(feedback.outcome, played?.to)}
          marked={played ? [played.to] : first ? [first.reply.to] : turn.escapes}
          patterns={progress ? [[progress.reply.from, progress.reply.to]] : []}
          answerPaths={example ? [[example.from, example.to]] : []}
          dragging={{ pieceAt, canDrag: square => !boardLocked && pieceAt(square)?.color === side,
            onSelectStart: setSelected, onDrop: move }} />
        <p className="board-help" id="board-help">Tap a piece and its new square, or drag. Use arrow keys and Enter to play.</p>
      </div>
      <aside className="coach-panel paper">
        <LessonCompanion mood={done ? "celebrate" : retry ? "error" : "calm"} />
        {done ? <LessonSuccess title={masters ? "Puzzle solved!" : "Endgame explored!"} headingRef={success} headingDescription={moveResultDescription(labels)}>
          <MoveFeedback result={{ art: "lantern", text: feedback.text }} awards={labels} />
          <LessonAction onClick={onNext}>{nextLabel}</LessonAction>
          {onDoneForNow && <button type="button" className="text-action" onClick={onDoneForNow}>Done for now</button>}
          <RewardUpdates awards={awards} onPrizeViewed={onPrizeViewed} />
        </LessonSuccess> : <>
          {!retry && <LessonPrompt title={`${progress ? other : titleCase(side)} to move`}>{prompt}</LessonPrompt>}
          {!retry && <p>{context}</p>}
          {choosing && <div className="pieces" role="group" aria-label="Choose promotion">
            {promotions.map((m, i) => m.promotion && <button key={m.lan} ref={i === 0 ? action : undefined} disabled={locked}
              className={`piece-choice ${side === "black" ? "black-piece" : ""} ${example?.lan === m.lan ? "indicated" : ""}`}
              onClick={() => answer(m.lan)}>
              <PieceArt piece={notationPieceNames[m.promotion]} />{titleCase(notationPieceNames[m.promotion])}
            </button>)}
            <button className="secondary" disabled={locked} onClick={event => resumeBoard(event.detail === 0)}>Cancel</button>
          </div>}
          <LessonFeedback message={feedbackText ? { text: feedbackText, retry } : null}>
            {cue && <p className="hint-message">{cue}</p>}
          </LessonFeedback>
          {(progress || retry) && <LessonAction ref={action} onClick={event => resumeBoard(event.detail === 0)}>
            {progress ? "Show reply" : "Try again"}
          </LessonAction>}
          {!feedback && help !== "demonstrated" && <div className="actions-row lesson-controls">
            <button className="secondary" disabled={saving || !!pending} onClick={() => void askHelp()}>
              <Icon name="spark" size={17} /> {pendingClue ? "Retry saving help" : help === "independent" ? "Get a hint" : "Show me"}
            </button>
          </div>}
          {helpFailed && <p role="alert">Help did not save. {pendingClue ? "Your move is saved. Retry just the clue." : "Try the help button again."}</p>}
          {pending && <LessonSaveRetry onRetry={() => void submit(pending)} />}
        </>}
      </aside>
    </div>
  </section>;
}
