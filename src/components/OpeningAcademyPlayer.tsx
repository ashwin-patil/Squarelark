"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { Mission } from "../engine";
import type { Assistance } from "../learning";
import { boardAnswer, type BoardAnswer } from "../moveFeedback";
import { notationPosition } from "../notation";
import { academyGame, evaluateOpeningMove, type MoveKey, type OpeningCard } from "../openingAcademy";
import type { LessonRewards } from "../rewardProgress";
import { Board } from "./board/Board";
import { LessonAction, LessonCompanion, LessonFeedback, LessonPrompt, LessonSaveRetry, LessonSuccess } from "./ChildLesson";
import { Icon, Listen, PieceArt, titleCase } from "./FieldGuide";
import type { AttemptEvent, PlayerCallbacks } from "./MissionPlayer";
import { lessonAwardLabels, MoveFeedback, RewardUpdates } from "./MoveFeedback";

type Props = PlayerCallbacks & {
  card: OpeningCard; mission: Mission; trail: string; backLabel: string; replayAllowed?: boolean;
  nextLabel?: string; onDoneForNow?: () => void; onReplay?: () => Promise<boolean>;
};
type Round = { history: readonly MoveKey[]; step: number; phase: "intro" | "turn" | "reply" | "complete"; purpose: string };
type Submission = {
  event: AttemptEvent; next?: Round; feedback?: string; attempted?: string;
};

const begin = (card: OpeningCard): Round => ({
  history: card.kind === "setup" ? [] : card.history, step: 0,
  phase: card.kind !== "setup" && card.introReply ? "intro" : "turn", purpose: "",
});
const route = (move: MoveKey) => [move.slice(0, 2), move.slice(2)];

export function openingHelp(card: OpeningCard, step: number, phase: Round["phase"], help: Assistance, turnOpen: boolean) {
  const answerMove = turnOpen && help === "demonstrated" && card.kind !== "setup" ? card.turns[step]?.choices[0].move : undefined;
  const hint = phase === "turn" && help !== "independent" && card.kind !== "copy" ? card.hint : "";
  const instruction = phase === "intro" ? "Watch which pawn Black chooses."
    : phase === "reply" ? "See what the other team does." : card.prompt;
  const arrow = answerMove && `Follow the arrow from ${route(answerMove).join(" to ")}.`;
  return { answerMove, hint, instruction, arrow };
}

export default function OpeningAcademyPlayer({ card, mission, trail, backLabel, initialHelp = "independent",
  onHelp, onRecord, onNext, onBack, onPrizeViewed, replayAllowed = true, onReplay, nextLabel = "Continue", onDoneForNow }: Props) {
  const [round, setRound] = useState(() => begin(card));
  const [selected, setSelected] = useState<string>();
  const [feedback, setFeedback] = useState("");
  const [verdict, setVerdict] = useState<BoardAnswer>();
  const [helpError, setHelpError] = useState(false);
  const [saving, setSaving] = useState(false);
  const [pending, setPending] = useState<Submission>();
  const [awards, setAwards] = useState<LessonRewards | null>(null);
  const [shownHelp, setShownHelp] = useState<"hinted" | "demonstrated">();
  const busy = useRef(false);
  const success = useRef<HTMLHeadingElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const replyButton = useRef<HTMLButtonElement>(null);
  const phase = round.phase;
  const help = card.kind === "copy" || initialHelp === "demonstrated" ? "demonstrated" : shownHelp ?? initialHelp;
  const game = useMemo(() => academyGame(round.history), [round.history]);
  const moveNames = game.history().map((san, index) => index % 2 ? san : `${index / 2 + 1}. ${san}`).join(" ");
  const position = notationPosition(game);
  if (card.kind === "setup" && card.task === "queen" && phase !== "complete") {
    const emptyHomes: readonly string[] = card.squares;
    position.pieces = position.pieces.filter(piece => !emptyHomes.includes(piece.square));
  }
  const facing = card.kind !== "setup" && card.side === "b" ? "black" : "white";
  const done = phase === "complete";
  const turnOpen = phase === "turn" && !saving && !pending;
  const step = card.kind === "setup" ? undefined : card.turns[round.step];
  const { answerMove, hint, instruction, arrow } = openingHelp(card, round.step, phase, help, turnOpen);
  const setupAnswer = card.kind === "setup" && card.task !== "first" && help === "demonstrated" && turnOpen ? card.answer : undefined;
  const opponentMove = phase === "intro" && card.kind !== "setup" ? card.introReply : phase === "reply" ? step?.reply : undefined;
  const previous = round.history.at(-1);
  const replyPath = card.kind !== "setup" && previous && (phase === "turn" && (round.step > 0 || card.introReply) || done)
    ? route(previous) : undefined;
  const threat = turnOpen && card.kind !== "setup" ? card.threat : undefined;
  const threatPaths = threat ? game.attackers(threat, facing === "black" ? "w" : "b").map(from => [from, threat]) : [];
  const marked = phase !== "turn" || card.kind === "setup" ? []
    : answerMove ? [route(answerMove)[1]] : (card.marks ?? []).filter(square => square !== threat);
  const headline = phase === "intro" || phase === "reply" ? `${titleCase(position.turn)} replies`
    : card.kind === "setup" ? "Set up the army" : card.kind === "copy" ? "Copy the example" : `${titleCase(facing)} to move`;
  const listen = done ? `${round.purpose} ${card.takeaway}`
    : [headline, instruction, round.purpose, feedback, hint, arrow].filter(Boolean).join(" ");
  const sideChoice = card.kind === "setup" && card.task === "first";

  useEffect(() => { if (done) success.current?.focus(); }, [done]);
  useEffect(() => {
    if (phase === "reply") replyButton.current?.focus();
    else if (phase === "turn" && round.history.length && (round.step > 0 || card.kind !== "setup" && card.introReply &&
      round.history.length > card.history.length)) heading.current?.focus();
  }, [card, phase, round.history.length, round.step]);

  async function save(submission: Submission) {
    if (busy.current) return;
    busy.current = true;
    setSaving(true);
    try {
      const saved = await onRecord(submission.event);
      if (!saved) { setPending(submission); return; }
      setPending(undefined);
      setVerdict(boardAnswer(submission.event.outcome, submission.attempted));
      setFeedback(submission.feedback ?? "");
      setSelected(undefined);
      if (submission.next) {
        setAwards(saved.awards);
        setRound(submission.next);
      }
    } finally { busy.current = false; setSaving(false); }
  }

  function record(outcome: AttemptEvent["outcome"], next?: Round, message?: string, attempted?: string) {
    void save({ event: { id: crypto.randomUUID(), now: new Date(), outcome, assistance: help }, next, feedback: message, attempted });
  }

  async function askHelp() {
    if (!turnOpen || busy.current) return;
    const mode = help === "independent" ? "hinted" : "demonstrated";
    busy.current = true;
    setSaving(true);
    try {
      const saved = await onHelp(mode);
      setHelpError(!saved);
      if (saved) { setVerdict(undefined); setShownHelp(mode); }
    } finally { busy.current = false; setSaving(false); }
  }

  function answer(key: string) {
    if (!turnOpen || busy.current) return;
    if (card.kind === "setup") {
      const attempted = sideChoice ? undefined : key;
      if (key === card.answer) record("completed", { ...round, phase: "complete" }, undefined, attempted);
      else record("wrong-answer", undefined, "Look at the pieces and colors again.", attempted);
      return;
    }
    const result = evaluateOpeningMove(card, round.step, game, key);
    if (result.outcome === "illegal") {
      record("illegal-move", undefined, "That move isn't legal on this board.");
    } else if (result.outcome === "danger") {
      record("wrong-answer", undefined, threat ? "That move is legal. The queen and bishop can still team up for mate. Stop that threat first."
        : "That move is legal, but it lets the other team give mate. Find a safer move.", key.slice(2));
    } else if (result.outcome === "try-again") {
      record("wrong-answer", undefined, card.kind === "copy"
        ? "That move is legal, but this example follows the arrow."
        : threat ? "That legal move avoids mate for now. Can you guard the pawn or block an attack?"
          : "That move is legal. Look for one that does this card's job.", key.slice(2));
    } else {
      const next: Round = { ...round, history: [...round.history, result.answer.move],
        phase: step?.reply ? "reply" : "complete", purpose: result.answer.purpose };
      setSelected(undefined);
      setFeedback("");
      if (next.phase === "complete") record("completed", next, undefined, key.slice(2));
      else setRound(next);
    }
  }

  function showReply() {
    if (!opponentMove || saving || pending || busy.current) return;
    const nextStep = phase === "intro" ? 0 : round.step + 1;
    const complete = card.kind !== "setup" && nextStep === card.turns.length;
    const next: Round = { ...round, history: [...round.history, opponentMove], step: nextStep,
      phase: complete ? "complete" : "turn" };
    if (complete) record("completed", next);
    else setRound(next);
  }

  function choose(square: string) {
    if (!turnOpen) return;
    setVerdict(undefined);
    if (card.kind === "setup") { if (card.task !== "first" && card.squares.some(s => s === square)) answer(square); return; }
    if (selected === square) setSelected(undefined);
    else if (position.pieces.some(piece => piece.square === square && piece.color === facing)) setSelected(square);
    else if (selected) answer(selected + square);
  }

  const labels = lessonAwardLabels(awards);
  const helpLabel = help === "independent" ? "Get a hint" : "Show me";
  return <section className="activity board-activity" aria-label="Opening Academy activity">
    <div className="lesson-bar">
      <button className="back-action" type="button" disabled={saving} onClick={onBack}><Icon name="back" size={16} /> {backLabel}</button>
      <div className="lesson-bar-title"><span className="eyebrow">{trail}</span><h1 id="page-title" ref={heading} tabIndex={-1}>{card.title}</h1></div>
      <Listen text={listen} interruptKey={round.history.length + (done ? 1 : 0)} />
    </div>
    <div className="board-stage">
      <div className="play play-stage">
        <Board mission={mission} position={position} orientation={facing} done={!turnOpen || sideChoice}
          onSquare={choose} selected={selected ? [selected] : setupAnswer ? [setupAnswer] : []} marked={marked}
          selectionPuzzle={card.kind === "setup"} showCoordinates={false} attackedSquare={threat}
          answer={verdict}
          patterns={[...threatPaths, ...(replyPath ? [replyPath] : [])]} answerPaths={answerMove ? [route(answerMove)] : []} />
        <p id="board-help" className="board-help">{card.kind === "setup" ? "Look at the pieces and square colors."
          : "Tap a piece and its new square, or use arrow keys and Enter."}</p>
        {card.kind !== "setup" && <details>
          <summary>Move names (optional)</summary>
          <p>{moveNames || "No moves yet."}</p>
        </details>}
      </div>
      <aside className="coach-panel paper">
        <LessonCompanion mood={done ? "celebrate" : feedback ? "error" : "calm"} />
        {!done && <>
          <LessonPrompt title={headline}>{instruction}</LessonPrompt>
          <LessonFeedback message={feedback ? { text: feedback, retry: true } : round.purpose ? { text: round.purpose } : null}>
            {hint && <p className="hint-message">{hint}</p>}
          </LessonFeedback>
          {sideChoice && <div className="pieces" role="group" aria-label="Choose who moves first">
            {(["w", "b"] as const).map(color => <button key={color} type="button"
              className={`piece-choice${color === "b" ? " black-piece" : ""}${help === "demonstrated" && color === "w" ? " indicated" : ""}`}
              disabled={!turnOpen} onClick={() => answer(color)}>
              <PieceArt piece="pawn" />
              {color === "w" ? "White" : "Black"}
            </button>)}
          </div>}
          {opponentMove && <LessonAction ref={replyButton} disabled={saving || !!pending} onClick={showReply}>Watch {titleCase(position.turn)} reply</LessonAction>}
          {phase === "turn" && help !== "demonstrated" && <div className="actions-row lesson-controls">
            <button type="button" className="secondary" disabled={!turnOpen} onClick={() => void askHelp()}><Icon name="spark" size={17} /> {helpLabel}</button>
          </div>}
          {helpError && <p role="alert">Help did not save. Try again.</p>}
          {pending && <LessonSaveRetry onRetry={() => void save(pending)} />}
        </>}
        {done && <LessonSuccess title="Opening explored!" headingRef={success}>
          <MoveFeedback result={{ art: "lantern", text: [round.purpose, card.takeaway].filter(Boolean).join(" ") }} awards={labels} />
          <LessonAction onClick={onNext}>{nextLabel}</LessonAction>
          {onDoneForNow && <button type="button" className="text-action" onClick={onDoneForNow}>Done for now</button>}
          {replayAllowed && <button type="button" className="secondary" onClick={async () => {
            if (onReplay && !await onReplay()) return;
            setRound(begin(card)); setVerdict(undefined); setAwards(null); heading.current?.focus();
          }}>Replay board</button>}
          <RewardUpdates awards={awards} onPrizeViewed={onPrizeViewed} />
        </LessonSuccess>}
      </aside>
    </div>
  </section>;
}
