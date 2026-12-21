import { Chess } from "chess.js";
import { useEffect, useMemo, useRef, useState } from "react";
import { defenseAnswers, defenseResult, type DefenseMission } from "../defense";
import { isGuided, lessons } from "../engine";
import { legalPosition, opposite } from "../legalPosition";
import { isMatch, mixedAnswers, mixedPrompts, mixedResult, type MixedMission } from "../mixedTactics";
import { boardAnswer, legalMoveRetry } from "../moveFeedback";
import { notationPosition } from "../notation";
import { Board } from "./board/Board";
import { LessonAction, LessonCompanion, LessonFeedback, LessonPrompt, LessonSaveRetry, LessonSuccess } from "./ChildLesson";
import { Icon, Listen, titleCase } from "./FieldGuide";
import type { AttemptEvent, PlayerCallbacks, RecordAcceptance } from "./MissionPlayer";
import { lessonAwardLabels, MoveFeedback, moveResultDescription, narrateMoveResult, RewardUpdates } from "./MoveFeedback";

type Props = PlayerCallbacks & { mission: DefenseMission | MixedMission; trail: string; backLabel: string; nextLabel?: string; onDoneForNow?: () => void };
type Submission = { event: AttemptEvent; result: ReturnType<typeof defenseResult | typeof mixedResult> & { attempted?: string } };

export default function PositionPlayer({ mission, trail, backLabel, nextLabel, initialHelp = "independent", onHelp, onRecord,
  onBack, onNext, onPrizeViewed, onDoneForNow }: Props) {
  const start = useMemo(() => legalPosition(mission.fen), [mission]);
  const side = start.turn() === "w" ? "white" : "black";
  const [king] = start.findPiece({ type: "k", color: start.turn() });
  const [selected, setSelected] = useState<string>();
  const match = mission.kind === "mixed" && isMatch(mission);
  const [help, setHelp] = useState(isGuided(mission) ? "demonstrated" : initialHelp);
  const [pending, setPending] = useState<Submission>();
  const [pendingClue, setPendingClue] = useState<Submission["result"]>();
  const [feedback, setFeedback] = useState<Submission["result"]>();
  const [accepted, setAccepted] = useState<Exclude<RecordAcceptance, false>>();
  const [saving, setSaving] = useState(false);
  const [helpFailed, setHelpFailed] = useState(false);
  const busy = useRef(false);
  const success = useRef<HTMLHeadingElement>(null);
  const done = feedback?.outcome === "completed";
  const locked = saving || !!pending || !!pendingClue || done;
  const move = done && "move" in feedback ? feedback.move : undefined;
  const position = useMemo(() => notationPosition(move ? new Chess(move.after) : start), [move, start]);
  const example = useMemo(() => {
    if (done || help !== "demonstrated") return;
    return mission.kind === "mixed" ? mixedAnswers(mission)[0] : defenseAnswers(mission)[0];
  }, [done, help, mission]);
  const focus = mission.kind === "defense" ? mission.target ?? king : undefined;
  const attacked = feedback?.outcome === "illegal-move" && "attacked" in feedback ? feedback.attacked : undefined;
  const chosen = done && "square" in feedback ? feedback.square : match ? example : undefined;
  const marked = move ? [move.to] : chosen ? [chosen] : focus && !attacked ? [focus] : [];
  if (move?.isKingsideCastle()) marked.push(`f${side === "white" ? "1" : "8"}`);
  if (move?.isQueensideCastle()) marked.push(`d${side === "white" ? "1" : "8"}`);
  const danger = attacked ?? focus;
  const threats = mission.kind === "mixed" ? mission.paths : !done && danger && (attacked || help === "hinted")
    ? start.attackers(danger, opposite(start.turn())).map(from => [from, danger]) : [];
  const noMove = mission.kind === "mixed" ? "No trick" : mission.goal === "castle" ? "Cannot castle" : "No escape";
  const helpLabel = help === "independent" ? "Get a hint" : "Show me";
  const cue = example ? `Try together: ${match ? `tap ${example}` : example === "none" ? noMove : `${example.slice(0, 2)} to ${example.slice(2)}`}.`
    : !done && help === "hinted" ? mission.hint : undefined;
  const awards = accepted?.awards ?? null;
  const labels = lessonAwardLabels(awards);
  const instruction = mission.kind === "mixed" ? mixedPrompts[mission.goal] : mission.instruction;
  const introduction = mission.kind === "defense" ? mission.introduction :
    mission.goal === "gain" ? "Count a capture now or on your next turn. What if they take back?" :
    mission.stage === "guide" ? mission.explanation : undefined;
  const feedbackText = feedback?.outcome === "wrong-answer" && feedback.attempted && !match
    ? legalMoveRetry(feedback.text) : feedback?.text;
  const resultText = [mission.kind === "mixed" && done && mission.explanation, feedbackText].filter(Boolean).join(" ");
  const listen = done ? narrateMoveResult({ text: resultText }, awards)
    : [titleCase(side), instruction, introduction, feedbackText, cue].filter(Boolean).join(" ");
  useEffect(() => { if (done) success.current?.focus(); }, [done]);

  async function persistHelp(mode: "hinted" | "demonstrated") {
    const saved = await onHelp(mode);
    setHelpFailed(!saved);
    if (saved) setHelp(mode);
    return saved;
  }

  async function submit(action: Submission) {
    if (busy.current) return;
    setFeedback(undefined);
    busy.current = true;
    setSaving(true);
    try {
      const saved = await onRecord(action.event);
      if (!saved) { setPending(action); return; }
      setPending(undefined);
      setSelected(undefined);
      // A rule-specific retry can disclose an answer. Save help before giving that clue.
      if (action.result.outcome !== "completed" && help === "independent" && !await persistHelp("hinted")) {
        setPendingClue(action.result);
        return;
      }
      setAccepted(saved);
      setFeedback(action.result);
    } finally { busy.current = false; setSaving(false); }
  }

  async function askHelp() {
    if (pending || done || busy.current) return;
    busy.current = true;
    setSaving(true);
    try {
      if (await persistHelp(help === "independent" ? "hinted" : "demonstrated")) {
        setFeedback(pendingClue);
        setPendingClue(undefined);
      }
    } finally { busy.current = false; setSaving(false); }
  }

  function answer(code: string) {
    if (locked || busy.current) return;
    const evaluation = mission.kind === "mixed" ? mixedResult(mission, code) : defenseResult(mission, code);
    const attempted = code === "none" ? undefined : match ? code : code.slice(2, 4);
    const result = { ...evaluation, attempted };
    void submit({ result, event: { id: crypto.randomUUID(), now: new Date(), outcome: result.outcome, assistance: help } });
  }
  const pieceAt = (square: string) => position.pieces.find(piece => piece.square === square);
  function choose(square: string) {
    if (locked || busy.current) return;
    setFeedback(undefined);
    if (match) {
      if (pieceAt(square)) answer(square);
      return;
    }
    if (selected === square) setSelected(undefined);
    else if (pieceAt(square)?.color === side) setSelected(square);
    else if (selected) answer(selected + square);
  }

  return <section className="activity board-activity">
    <div className="lesson-bar">
      <button className="back-action" disabled={saving} onClick={onBack}><Icon name="back" size={16} /> {backLabel}</button>
      <div className="lesson-bar-title"><span className="eyebrow">{trail}</span><h1 id="page-title" tabIndex={-1}>{mission.title}</h1></div>
      <Listen text={listen} />
    </div>
    <div className="board-stage">
      <div className="play play-stage">
        <Board mission={mission} position={position} orientation={side} done={locked} onSquare={choose}
          selectionPuzzle={match} selected={selected ? [selected] : []}
          answer={feedback && boardAnswer(feedback.outcome, feedback.attempted)}
          marked={marked} patterns={threats} attackedSquare={attacked}
          answerPaths={!match && example && example !== "none" ? [[example.slice(0, 2), example.slice(2)]] : []}
          dragging={match ? undefined : { pieceAt, canDrag: square => !locked && pieceAt(square)?.color === side,
            onSelectStart: square => { setFeedback(undefined); setSelected(square); },
            onDrop: (from, to) => { if (pieceAt(to)?.color !== side) answer(from + to); } }} />
        <p className="board-help" id="board-help">{match ? "Tap one piece." : "Tap a piece and its new square, or drag."} Use arrow keys and Enter to play.</p>
      </div>
      <aside className="coach-panel paper">
        <LessonCompanion mood={done ? "celebrate" : feedback ? "error" : "calm"} />
        {!done && <>
          <LessonPrompt title={`${titleCase(side)} to move`}>{instruction}</LessonPrompt>
          {introduction && <p>{introduction}</p>}
          {(mission.goal === "escape" || mission.goal === "castle" || mission.goal === "gain" || mission.goal === "mate") && <div className="actions-row">
            {mission.goal === "castle" && <>
              <button className="secondary" disabled={locked} onClick={() => answer(`${king}g${king[1]}`)}>Castle king side</button>
              <button className="secondary" disabled={locked} onClick={() => answer(`${king}c${king[1]}`)}>Castle queen side</button>
            </>}
            <button className="secondary" disabled={locked} onClick={() => answer("none")}>{noMove}</button>
          </div>}
          <LessonFeedback message={feedbackText ? { text: feedbackText, retry: true } : null}>
            {cue && <p className="hint-message">{cue}</p>}
          </LessonFeedback>
          {help !== "demonstrated" && <div className="actions-row lesson-controls">
            <button className="secondary" disabled={saving || !!pending} onClick={() => void askHelp()}><Icon name="spark" size={17} /> {pendingClue ? "Retry saving help" : helpLabel}</button>
          </div>}
          {helpFailed && <p role="alert">Help did not save. {pendingClue ? "Your move is saved. Retry just the clue." : `Use ${helpLabel} to try again.`}</p>}
          {pending && <LessonSaveRetry onRetry={() => void submit(pending)} />}
          <p className="play-note">{lessons[mission.kind]}</p>
        </>}
        {done && <LessonSuccess title={mission.kind === "defense" ? "Defense explored!" : match ? "Pattern spotted!" : "Puzzle solved!"} headingRef={success} headingDescription={moveResultDescription(labels)}>
          <MoveFeedback result={{ art: "lantern", text: resultText }} awards={labels} />
          <LessonAction onClick={onNext}>{nextLabel ?? "Continue"}</LessonAction>
          {onDoneForNow && <button type="button" className="text-action" onClick={onDoneForNow}>Done for now</button>}
          <RewardUpdates awards={awards} onPrizeViewed={onPrizeViewed} />
        </LessonSuccess>}
      </aside>
    </div>
  </section>;
}
