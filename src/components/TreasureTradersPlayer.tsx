"use client";

import { Chess } from "chess.js";
import { useEffect, useMemo, useRef, useState } from "react";
import { boardSquares, isDark } from "../game";
import type { Assistance } from "../learning";
import { notationPosition } from "../notation";
import { treasureAttempt, treasureCaptureAction, treasureCaptureChoices, treasureMoveCode, treasurePreview, treasureReviewHelp } from "../treasurePlay";
import { treasureAnswers, treasureLesson, treasureValue, type TreasureExample } from "../treasureTraders";
import { Listen, PieceArt, titleCase } from "./FieldGuide";
import { DailySticker } from "./DailySticker";
import { lessonAwardLabels, narrateMoveResult, RewardUpdates } from "./MoveFeedback";
import type { AttemptEvent, PlayerCallbacks, RecordAcceptance } from "./MissionPlayer";
import styles from "./TreasureTradersPlayer.module.css";

const valueChoices = [1, 3, 5, 9, "priceless"] as const;
const comparisons = [["left", "Left pile"], ["same", "Same size"], ["right", "Right pile"]] as const;
const verdicts = [["gain", "Gain material"], ["even", "Trade evenly"], ["loss", "Lose material"]] as const;

function Tokens({ value }: { value: ReturnType<typeof treasureValue> }) {
  return value === "priceless" ? <span>Priceless</span> : <span className={styles.tokens} role="img" aria-label={`${value} ${value === 1 ? "token" : "tokens"}`}>
    {Array.from({ length: value }, (_, i) => <span key={i} aria-hidden="true" />)}
  </span>;
}

function Pile({ pieces, label }: { pieces: readonly Parameters<typeof treasureValue>[0][]; label: string }) {
  return <div className={styles.pile}>
    <strong>{label}</strong>
    <div>{pieces.map((piece, index) => <div key={index} className={styles.tile}>
      <PieceArt piece={piece} /><span>{titleCase(piece)}</span><Tokens value={treasureValue(piece)} />
    </div>)}</div>
  </div>;
}

function ExchangeBoard({ fen, highlights, orientation }: { fen: string; highlights: readonly string[]; orientation: "white" | "black" }) {
  const { pieces } = useMemo(() => notationPosition(new Chess(fen)), [fen]);
  return <div className={styles.board} role="img" aria-label={`${titleCase(orientation)}-facing board: ${pieces.map(
    ({ square, color, type }) => `${square} ${color} ${type}`,
  ).join(", ")}`}>
    {boardSquares(orientation).map((square, index) => {
      const piece = pieces.find(item => item.square === square);
      return <span key={square} aria-hidden="true" className={`${isDark(square) ? styles.dark : styles.light}${piece?.color === "black" ? " black-piece" : ""}`}
        data-highlight={highlights.includes(square) || undefined}>
        {index % 8 === 0 && <span className="rank" aria-hidden="true">{square[1]}</span>}
        {index >= 56 && <span className="file" aria-hidden="true">{square[0]}</span>}
        {piece && <PieceArt piece={piece.type} />}
        {highlights.includes(square) && <small>{square}</small>}
      </span>;
    })}
  </div>;
}

type Props = PlayerCallbacks & { example: TreasureExample; backLabel?: string; nextLabel?: string };
type Prediction = { event: AttemptEvent; choice: string; saveAt: "reveal" | "finish"; missRecorded?: boolean };
type Submission = { event: AttemptEvent; missChoice?: string };

function attemptEvent(attempt: ReturnType<typeof treasureAttempt>): AttemptEvent {
  return { ...attempt, id: crypto.randomUUID(), now: new Date() };
}

export default function TreasureTradersPlayer(props: Props) {
  return <TreasureTurn key={props.example.id} {...props} />;
}

function TreasureTurn({ example, initialHelp = "independent", onHelp, onRecord, onPrizeViewed, onNext, onBack, backLabel = "Back to Treasure Traders", nextLabel = "Continue" }: Props) {
  const choices = useMemo(() => "fen" in example ? treasureCaptureChoices(example).map(exchange => ({
    code: treasureMoveCode(exchange.capture), color: exchange.capture.color, preview: treasurePreview(exchange),
  })) : [], [example]);
  const [help, setHelp] = useState(initialHelp);
  const [inspection, setInspection] = useState<{ choice: string; reply?: string }>();
  const [wrong, setWrong] = useState(false);
  const [completed, setCompleted] = useState<Exclude<RecordAcceptance, false>>();
  const [pending, setPending] = useState<Submission>();
  const [prediction, setPrediction] = useState<Prediction>();
  const [saving, setSaving] = useState(false);
  const [helpFailed, setHelpFailed] = useState(false);
  const busy = useRef(false);
  const title = useRef<HTMLHeadingElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const preview = choices.find(({ code }) => code === inspection?.choice)?.preview;
  const reply = preview?.replies.find(item => item.id === inspection?.reply);
  const afterReply = Boolean(preview && (reply || !preview.replies.length));
  const frame = reply ?? preview?.capture;
  const predictedCapture = prediction && !frame ? choices.find(({ code }) => code === prediction.choice)?.preview.capture : undefined;
  const retryMessage = example.kind === "free-cookie" ? "That capture can be taken right back."
    : example.kind === "poisoned-cookie" ? "That capture does not lose material in this exchange."
    : example.kind === "good-deal" ? "Compare the pieces that came off the board."
    : "Take another look at the token piles.";
  const resultTitle = completed ? "Treasure explored!" : wrong ? "Try again" : undefined;
  const prize = completed?.awards?.prize;
  const listenText = [
    resultTitle === "Try again" ? `${resultTitle}.` : resultTitle ?? example.instruction,
    predictedCapture?.text, frame?.text, afterReply && preview?.material,
    wrong && retryMessage, !completed && (help !== "independent" || example.guided) && example.hint,
  ].filter(Boolean).join(" ");
  const visibleAnswers = help === "demonstrated" || example.guided ? treasureAnswers(example) : [];
  const locked = Boolean(saving || pending || completed || wrong);
  const phase = completed ? "completed" : wrong ? "retry" : reply?.id ?? (preview ? "capture" : prediction ? "prediction" : "start");
  const previousPhase = useRef(phase);

  useEffect(() => {
    if (previousPhase.current === phase) return;
    previousPhase.current = phase;
    (phase === "start" ? title : heading).current?.focus();
  }, [phase]);

  async function save(submission: Submission) {
    if (busy.current) return;
    busy.current = true;
    setSaving(true);
    const { event, missChoice } = submission;
    try {
      const accepted = await onRecord(event);
      if (!accepted) setPending(submission);
      else {
        setPending(undefined);
        if (missChoice) {
          setPrediction({ event, choice: missChoice, saveAt: "reveal", missRecorded: true });
          const retained = treasureReviewHelp(event);
          if (!retained || await persistHelp(retained)) setInspection({ choice: missChoice });
        } else if (event.outcome === "completed") setCompleted(accepted);
        else setWrong(true);
      }
    } finally { busy.current = false; setSaving(false); }
  }
  function answer(value: string) {
    if (!locked && !busy.current) void save({ event: attemptEvent(treasureAttempt(example, value, help)) });
  }
  async function persistHelp(next: Assistance) {
    setHelpFailed(false);
    if (await onHelp(next)) {
      setHelp(next);
      return true;
    }
    setHelpFailed(true);
    return false;
  }
  async function askHelp(next: Assistance, accept?: () => void) {
    if (locked || busy.current) return;
    busy.current = true;
    setSaving(true);
    try {
      if (await persistHelp(next)) accept?.();
    } finally { busy.current = false; setSaving(false); }
  }
  function revealPrediction() {
    if (locked || busy.current || !prediction) return;
    if (prediction.saveAt === "reveal" && !prediction.missRecorded) {
      void save({ event: prediction.event, missChoice: prediction.choice });
      return;
    }
    const reveal = () => setInspection({ choice: prediction.choice });
    const retained = treasureReviewHelp(prediction.event);
    if (retained) void askHelp(retained, reveal);
    else reveal();
  }
  function button(value: string, label: string) {
    return <button type="button" className={styles.button} key={value} disabled={locked}
      data-guide={visibleAnswers.includes(value) || undefined} onClick={() => answer(value)}>
      {label}{visibleAnswers.includes(value) && <small>Try this one</small>}
    </button>;
  }

  return <section className={styles.player} aria-label="Treasure Traders">
    <button className={styles.button} type="button" disabled={saving} onClick={onBack}>{backLabel}</button>
    <h1 id="page-title" ref={title} tabIndex={-1}>{example.title}</h1>
    <p>{example.instruction}</p>
    <p className={styles.note}>{treasureLesson}</p>
    <Listen text={completed ? narrateMoveResult({ text: listenText }, completed.awards) : listenText} />

    {example.kind === "match" && <>
      <div className={styles.tile}><PieceArt piece={example.piece} /><strong>{titleCase(example.piece)}</strong></div>
      <div className={styles.options} role="group" aria-label="Choose a usual token pile">
        {valueChoices.map(value => <button className={styles.button} type="button" key={value} disabled={locked}
          data-guide={visibleAnswers.includes(String(value)) || undefined} onClick={() => answer(String(value))}>
          <Tokens value={value} />{visibleAnswers.includes(String(value)) && <small>Try this one</small>}
        </button>)}
      </div>
    </>}
    {example.kind === "balance" && <>
      <div className={styles.options}><Pile pieces={example.left} label="Left pile" /><Pile pieces={example.right} label="Right pile" /></div>
      <div className={styles.options} role="group" aria-label="Compare the piles">{comparisons.map(([value, label]) => button(value, label))}</div>
    </>}
    {"fen" in example && <>
      <ExchangeBoard fen={frame?.fen ?? example.fen} highlights={frame?.squares ?? predictedCapture?.squares ?? []}
        orientation={choices[0].color === "w" ? "white" : "black"} />
      {frame && (completed || wrong ? <p>{frame.text}</p> : <h2 ref={heading} tabIndex={-1}>{frame.text}</h2>)}
      {predictedCapture && <>
        <h2 ref={heading} tabIndex={-1}>Your prediction</h2>
        <p>{predictedCapture.text}</p>
        <button className={styles.button} type="button" disabled={locked} onClick={revealPrediction}>See what happens</button>
      </>}
      {!frame && !prediction && <div className={styles.options} role="group" aria-label="Capture choices">{choices.map(({ code, preview }) => {
        const guided = visibleAnswers.includes(code);
        return <button type="button" className={styles.button} key={code} disabled={locked} data-guide={guided || undefined}
          onClick={() => {
            if (locked || busy.current) return;
            const action = treasureCaptureAction(example, code, help);
            if (action.kind === "inspect") setInspection({ choice: action.choice });
            else setPrediction({ event: attemptEvent(action.attempt), choice: action.choice, saveAt: action.saveAt });
          }}>
          {example.kind === "good-deal" ? "Play capture" : "Predict capture"}: {preview.capture.text}{guided && <small>Try this one</small>}
        </button>;
      })}</div>}
      {!!preview?.replies.length && <div className={styles.options} role="group" aria-label="Legal replies">{preview.replies.map(move =>
        <button type="button" className={styles.button} key={move.id} disabled={locked} aria-pressed={reply?.id === move.id}
          onClick={() => inspection && setInspection({ ...inspection, reply: move.id })}>
          Show reply: {move.squares[0]} to {move.squares[1]}
        </button>)}</div>}
      {afterReply && preview && <>
        <p>{preview.material}</p>
        <div className={styles.options}>
          <Pile label="First capture" pieces={[preview.taken]} />
          {preview.returned && <Pile label="Reply capture" pieces={[preview.returned]} />}
        </div>
        {example.kind === "good-deal"
          ? <div className={styles.options} role="group" aria-label="Judge the exchange">{verdicts.map(([value, label]) => button(value, label))}</div>
          : prediction && <button className={styles.button} type="button" disabled={locked} onClick={() => {
            if (prediction.event.outcome === "completed") void save({ event: { ...prediction.event, now: new Date() } });
            else setWrong(true);
          }}>Finish exchange</button>}
      </>}
      {inspection && !prediction && !locked && <button className={styles.button} type="button" onClick={() => setInspection(undefined)}>Back to the starting board</button>}
    </>}

    {!completed && <>
      {(help !== "independent" || example.guided) && <p className={styles.note}>{example.hint}</p>}
      {!prediction && help !== "demonstrated" && !example.guided && (help === "independent" || example.kind !== "good-deal" || afterReply) &&
        <button className={styles.button} type="button" disabled={locked}
        onClick={() => void askHelp(help === "independent" ? "hinted" : "demonstrated")}>
        {help === "independent" ? "Give me a hint" : "Show me the answer"}
      </button>}
    </>}
    {helpFailed && <p role="alert">Your help request did not save. Try again.</p>}
    {pending && <div>
      <p role="alert">Your last answer has not been saved.</p>
      <button className={styles.button} type="button" disabled={saving} onClick={() => void save(pending)}>Retry saving this answer</button>
    </div>}
    {wrong && <div className={styles.result}>
      <h2 ref={heading} tabIndex={-1}>{resultTitle}</h2>
      <p>{retryMessage}</p>
      <button className={styles.button} type="button" onClick={() => { setWrong(false); setInspection(undefined); setPrediction(undefined); }}>Try another answer</button>
    </div>}
    {completed && <div className={styles.result}>
      <h2 ref={heading} tabIndex={-1}>{resultTitle}</h2>
      {lessonAwardLabels(completed.awards).map(award => <p key={award.id}>{award.label}</p>)}
      <button className={styles.button} type="button" onClick={onNext}>{nextLabel}</button>
      <RewardUpdates awards={completed.awards} />
      {prize && <DailySticker prize={prize} openOnArrival onViewed={() => onPrizeViewed(prize.id, prize.resetId)} />}
    </div>}
  </section>;
}
