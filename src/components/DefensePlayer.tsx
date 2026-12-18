import { Chess } from "chess.js";
import { useEffect, useMemo, useRef, useState } from "react";
import { defenseAnswers, defenseResult, type DefenseMission } from "../defense";
import { lessons } from "../engine";
import { legalPosition, opposite } from "../legalPosition";
import { notationPosition } from "../notation";
import { Board } from "./board/Board";
import { LessonAction, LessonCompanion, LessonFeedback, LessonPrompt, LessonSaveRetry, LessonSuccess } from "./ChildLesson";
import { DailySticker } from "./DailySticker";
import { Icon, Listen, titleCase } from "./FieldGuide";
import type { AttemptEvent, PlayerCallbacks, RecordAcceptance } from "./MissionPlayer";
import { lessonAwardLabels, MoveFeedback, moveResultDescription, narrateMoveResult, RewardUpdates } from "./MoveFeedback";

type Props = PlayerCallbacks & { mission: DefenseMission; trail: string; backLabel: string };
type Submission = { event: AttemptEvent; result: ReturnType<typeof defenseResult> };

export default function DefensePlayer({ mission, trail, backLabel, initialHelp = "independent", onHelp, onRecord, onBack, onNext, onPrizeViewed }: Props) {
  const start = useMemo(() => legalPosition(mission.fen), [mission]);
  const side = start.turn() === "w" ? "white" : "black";
  const [king] = start.findPiece({ type: "k", color: start.turn() });
  const [selected, setSelected] = useState<string>();
  const [help, setHelp] = useState(mission.guided ? "demonstrated" : initialHelp);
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
  const move = done ? feedback.move : undefined;
  const position = useMemo(() => notationPosition(move ? new Chess(move.after) : start), [move, start]);
  const focus = mission.target ?? king;
  const attacked = feedback?.outcome === "illegal-move" ? feedback.attacked : undefined;
  const marked = move ? [move.to] : attacked ? [] : [focus];
  if (move?.isKingsideCastle()) marked.push(`f${side === "white" ? "1" : "8"}`);
  if (move?.isQueensideCastle()) marked.push(`d${side === "white" ? "1" : "8"}`);
  const danger = attacked ?? focus;
  const threats = !done && (attacked || help === "hinted") ? start.attackers(danger, opposite(start.turn())).map(from => [from, danger]) : [];
  const example = useMemo(() => !done && help === "demonstrated" ? defenseAnswers(mission)[0] : undefined, [done, help, mission]);
  const noMove = mission.goal === "castle" ? "Cannot castle" : "No escape";
  const helpLabel = help === "independent" ? "Get a hint" : "Show me";
  const cue = example ? `Try together: ${example === "none" ? noMove : `${example.slice(0, 2)} to ${example.slice(2)}`}.`
    : !done && help === "hinted" ? mission.hint : undefined;
  const awards = accepted?.awards ?? null;
  const labels = lessonAwardLabels(awards);
  const prize = awards?.prize;
  const listen = done ? narrateMoveResult(feedback, awards)
    : [titleCase(side), mission.introduction, mission.instruction, feedback?.text, cue].filter(Boolean).join(" ");
  useEffect(() => { if (done) success.current?.focus(); }, [done]);

  async function persistHelp(mode: "hinted" | "demonstrated") {
    const saved = await onHelp(mode);
    setHelpFailed(!saved);
    if (saved) setHelp(mode);
    return saved;
  }

  async function submit(action: Submission) {
    if (busy.current) return;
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
    const result = defenseResult(mission, code);
    void submit({ result, event: { id: crypto.randomUUID(), now: new Date(), outcome: result.outcome, assistance: help } });
  }
  const pieceAt = (square: string) => position.pieces.find(piece => piece.square === square);
  function choose(square: string) {
    if (locked || busy.current) return;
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
          selectionPuzzle={false} selected={selected ? [selected] : []}
          marked={marked} patterns={threats} attackedSquare={attacked}
          answerPaths={example && example !== "none" ? [[example.slice(0, 2), example.slice(2)]] : []}
          dragging={{ pieceAt, canDrag: square => !locked && pieceAt(square)?.color === side,
            onSelectStart: setSelected, onDrop: (from, to) => { if (pieceAt(to)?.color !== side) answer(from + to); } }} />
        <p className="board-help" id="board-help">Tap a piece and its new square, or drag. Use arrow keys and Enter to play.</p>
      </div>
      <aside className="coach-panel paper">
        <LessonCompanion mood={done ? "celebrate" : feedback ? "error" : "calm"} />
        {!done && <>
          <LessonPrompt title={`${titleCase(side)} to move`}>{mission.instruction}</LessonPrompt>
          <p>{mission.introduction}</p>
          {(mission.goal === "escape" || mission.goal === "castle") && <div className="actions-row">
            {mission.goal === "castle" && <>
              <button className="secondary" disabled={locked} onClick={() => answer(`${king}g${king[1]}`)}>Castle king side</button>
              <button className="secondary" disabled={locked} onClick={() => answer(`${king}c${king[1]}`)}>Castle queen side</button>
            </>}
            <button className="secondary" disabled={locked} onClick={() => answer("none")}>{noMove}</button>
          </div>}
          <LessonFeedback message={feedback ? { text: feedback.text, retry: true } : null}>
            {cue && <p className="hint-message">{cue}</p>}
          </LessonFeedback>
          {help !== "demonstrated" && <div className="actions-row lesson-controls">
            <button className="secondary" disabled={saving || !!pending} onClick={() => void askHelp()}><Icon name="spark" size={17} /> {pendingClue ? "Retry saving help" : helpLabel}</button>
          </div>}
          {helpFailed && <p role="alert">Help did not save. {pendingClue ? "Your move is saved. Retry just the clue." : `Use ${helpLabel} to try again.`}</p>}
          {pending && <LessonSaveRetry onRetry={() => void submit(pending)} />}
          <p className="play-note">{lessons.defense}</p>
        </>}
        {done && <LessonSuccess title="Defense explored!" headingRef={success} headingDescription={moveResultDescription(labels)}>
          <MoveFeedback result={{ art: "lantern", text: feedback.text }} awards={labels} />
          <LessonAction onClick={onNext}>Continue</LessonAction>
          <RewardUpdates awards={awards} />
          {prize && <DailySticker prize={prize} openOnArrival onViewed={() => onPrizeViewed(prize.id, prize.resetId)} />}
        </LessonSuccess>}
      </aside>
    </div>
  </section>;
}
