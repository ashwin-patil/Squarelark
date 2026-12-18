import { Chess, type Move } from "chess.js";
import { useEffect, useMemo, useRef, useState } from "react";
import { notationPosition } from "../notation";
import { notationPieceNames } from "../moveFeedback";
import { strategyLines, strategyResult, type StrategyChoice, type StrategyMission } from "../strategy";
import { Board } from "./board/Board";
import { LessonAction, LessonCompanion, LessonFeedback, LessonPrompt, LessonSaveRetry, LessonSuccess } from "./ChildLesson";
import { DailySticker } from "./DailySticker";
import { Icon, Listen, titleCase } from "./FieldGuide";
import type { AttemptEvent, PlayerCallbacks, RecordAcceptance } from "./MissionPlayer";
import { lessonAwardLabels, MoveFeedback, moveResultDescription, RewardUpdates } from "./MoveFeedback";

type Props = PlayerCallbacks & { mission: StrategyMission; trail: string; backLabel: string; nextLabel?: string };
type Result = ReturnType<typeof strategyResult>;
type Submission = { event: AttemptEvent; result: Result };
type Preview = "move" | "reply";
const choices = [0, 1] as const;
const describe = (move: Move) => `${notationPieceNames[move.piece]} from ${move.from} to ${move.to}`;

export default function StrategyPlayer({ mission, trail, backLabel, nextLabel = "Continue", initialHelp = "independent", onBack, onNext, onRecord, onHelp, onPrizeViewed }: Props) {
  const lines = useMemo(() => strategyLines(mission), [mission]);
  const side = lines[0].move.color === "w" ? "white" : "black";
  const [choice, setChoice] = useState<StrategyChoice>();
  const [preview, setPreview] = useState<Preview>();
  const [help, setHelp] = useState(mission.role === "compare" ? "demonstrated" : initialHelp);
  const [feedback, setFeedback] = useState<Result>();
  const [pending, setPending] = useState<Submission>();
  const [pendingClue, setPendingClue] = useState<Result>();
  const [accepted, setAccepted] = useState<Exclude<RecordAcceptance, false>>();
  const [saving, setSaving] = useState(false);
  const [helpFailed, setHelpFailed] = useState(false);
  const busy = useRef(false);
  const success = useRef<HTMLHeadingElement>(null);
  const stage = useRef<HTMLParagraphElement>(null);
  const firstChoice = useRef<HTMLButtonElement>(null);
  const returnToChoices = useRef(false);
  const done = feedback?.outcome === "completed";
  const line = choice === undefined ? undefined : lines[choice];
  const shown = done ? feedback.reply : preview === "reply" ? line?.reply : preview ? line?.move : undefined;
  const markedMove = shown ?? line?.move;
  const position = useMemo(() => notationPosition(new Chess(shown?.after ?? mission.fen)), [shown, mission.fen]);
  const trailText = done ? feedback.text : preview === "reply" && choice !== undefined ? mission.plans[choice].explanation : undefined;
  const stageText = preview === "move" && shown ? `Your plan: ${describe(shown)}. What might they do next?`
    : shown ? `One possible reply: ${titleCase(side === "white" ? "black" : "white")} ${describe(shown)}.` : undefined;
  const awards = accepted?.awards ?? null;
  const labels = lessonAwardLabels(awards);
  const prize = awards?.prize;
  const listen = [mission.instruction, ...(!preview && !done ? lines.map(({ move }, i) => `${mission.plans[i].label}: ${describe(move)}.`) : []),
    stageText, trailText].filter(Boolean).join(" ");

  useEffect(() => {
    if (done) success.current?.focus();
    else if (preview) stage.current?.focus();
    else if (returnToChoices.current) {
      returnToChoices.current = false;
      firstChoice.current?.focus();
    }
  }, [done, preview]);

  function choose(candidate: StrategyChoice) {
    if (busy.current || pending || pendingClue) return;
    setChoice(candidate);
    setPreview(undefined);
    setFeedback(undefined);
    setHelpFailed(false);
  }

  async function showPlan() {
    if (!line || busy.current || pending) return;
    busy.current = true;
    setSaving(true);
    try {
      if (help !== "demonstrated" && !await onHelp("demonstrated")) {
        setHelpFailed(true);
        return;
      }
      setHelp("demonstrated");
      setHelpFailed(false);
      setPreview("move");
    } finally { busy.current = false; setSaving(false); }
  }

  async function submit(action: Submission) {
    if (busy.current) return;
    busy.current = true;
    setSaving(true);
    try {
      const saved = await onRecord(action.event);
      if (!saved) { setPending(action); return; }
      setPending(undefined);
      setAccepted(saved);
      if (action.result.outcome === "wrong-answer" && help === "independent" && !await onHelp("hinted")) {
        setPendingClue(action.result);
        return;
      }
      if (action.result.outcome === "wrong-answer" && help === "independent") setHelp("hinted");
      setFeedback(action.result);
    } finally { busy.current = false; setSaving(false); }
  }

  async function retryClue() {
    if (!pendingClue || busy.current) return;
    busy.current = true;
    setSaving(true);
    try {
      if (await onHelp("hinted")) {
        setHelp("hinted");
        setFeedback(pendingClue);
        setPendingClue(undefined);
      }
    } finally { busy.current = false; setSaving(false); }
  }

  function answer() {
    if (choice === undefined || busy.current || pending) return;
    const result = strategyResult(mission, choice);
    void submit({ result, event: { id: crypto.randomUUID(), now: new Date(), outcome: result.outcome, assistance: help } });
  }

  return <section className="activity board-activity">
    <div className="lesson-bar">
      <button className="back-action" disabled={saving} onClick={onBack}><Icon name="back" size={16} /> {backLabel}</button>
      <div className="lesson-bar-title"><span className="eyebrow">{trail}</span><h1 id="page-title" tabIndex={-1}>{mission.title}</h1></div>
      <Listen text={listen} interruptKey={choice ?? -1} />
    </div>
    <div className="board-stage">
      <div className="play play-stage">
        <Board mission={mission} position={position} orientation={side} done onSquare={() => {}}
          selected={[]} marked={markedMove ? [markedMove.from, markedMove.to] : mission.focus ? [mission.focus] : []} selectionPuzzle={false} />
        <p className="board-help" id="board-help">Look at the board, then use the plan buttons. Use arrow keys to explore the squares.</p>
      </div>
      <aside className="coach-panel paper">
        <LessonCompanion mood={done ? "celebrate" : "calm"} />
        {done ? <LessonSuccess title="Plan explored!" headingRef={success} headingDescription={moveResultDescription(labels)}>
          <p>{stageText}</p>
          <MoveFeedback result={{ art: "lantern", text: feedback.text }} awards={labels} />
          <LessonAction onClick={onNext}>{nextLabel}</LessonAction>
          <RewardUpdates awards={awards} />
          {prize && <DailySticker prize={prize} openOnArrival onViewed={() => onPrizeViewed(prize.id, prize.resetId)} />}
        </LessonSuccess> : <>
          <LessonPrompt title={`${titleCase(side)} to move`}>{mission.instruction}</LessonPrompt>
          {preview ? <>
            <p tabIndex={-1} ref={stage}>{stageText}</p>
            {trailText && <p>{trailText}</p>}
            <div className="actions-row lesson-controls">
              {preview === "move" && <LessonAction onClick={() => setPreview("reply")}>See their reply</LessonAction>}
              <button className="secondary" onClick={() => {
                returnToChoices.current = true;
                setPreview(undefined);
                setChoice(undefined);
              }}>Choose again</button>
            </div>
          </> : <>
            <div role="group" aria-label="Two plans" className="actions-row">
              {choices.map(i => <button key={i} type="button" className="secondary" aria-pressed={choice === i}
                ref={i === 0 ? firstChoice : undefined} disabled={saving || !!pending || !!pendingClue} onClick={() => choose(i)}>
                {mission.plans[i].label} ({lines[i].move.from} to {lines[i].move.to})
              </button>)}
            </div>
            <div className="actions-row lesson-controls">
              <LessonAction disabled={choice === undefined || saving || !!pending || !!pendingClue || feedback?.outcome === "wrong-answer"} onClick={answer}>Choose this plan</LessonAction>
              <button className="secondary" disabled={choice === undefined || saving || !!pending || !!pendingClue} onClick={() => void showPlan()}>Preview this plan</button>
            </div>
            <LessonFeedback message={feedback?.outcome === "wrong-answer" ? { text: "That move is legal, but it does not fit this board's goal as well. Choose the other plan, or preview this one.", retry: true } : null} />
            {helpFailed && <p role="alert">Help did not save. Try the preview again.</p>}
            {pending && <LessonSaveRetry onRetry={() => void submit(pending)} />}
            {pendingClue && <div>
              <p role="alert">Your choice saved, but help did not. Retry saving help to see the clue.</p>
              <button className="secondary" disabled={saving} onClick={() => void retryClue()}>Retry saving help</button>
            </div>}
          </>}
        </>}
      </aside>
    </div>
  </section>;
}
