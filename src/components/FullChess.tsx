import { useCallback, useEffect, useImperativeHandle, useReducer, useRef, useState, type Dispatch, type Ref } from "react";
import { act, canPlay, coaching, opponentTurn, startGame, type Action, type Match, type Setup, type Stage, type Turn } from "../fullChess";
import { orientations } from "../game";
import { guidedMoveCues, type KnownMovement } from "../guidedMoveCues";
import { searchBudget } from "../localOpponent";
import { notationPieceNames as names } from "../moveFeedback";
import { Board } from "./board/Board";
import { Avatar, Listen, PieceArt, titleCase } from "./FieldGuide";
import styles from "./FullChess.module.css";

export const fullStages = [
  { stage: 8, title: "Start together", goal: "Try four turns with a tip each time. Then stop or play on." },
  { stage: 9, title: "Play with help", goal: "See moves for pieces you know. Ask about the last move or see one idea." },
  { stage: 10, title: "Play my way", goal: "Play without tips. Switch to help any time." },
] as const;
const opponents = {
  friendly: { name: "Freddie Frog", animal: "frog", label: "Friendly" },
  think: { name: "Professor Owl", animal: "owl", label: "Think ahead" },
} as const;
export type ExitGuard = (leave: () => void) => void;
type Props = { stage: Stage; knownMovement: KnownMovement; onLeave: () => void; exitGuard: Ref<ExitGuard> };

export default function FullChess({ stage, knownMovement, onLeave, exitGuard }: Props) {
  const [side, setSide] = useState<Setup["side"]>("white");
  const [level, setLevel] = useState<Setup["level"]>("friendly");
  const [generation, setGeneration] = useState(0);
  const heading = useRef<HTMLHeadingElement>(null);
  const choice = fullStages.find(s => s.stage === stage)!;
  useEffect(() => { heading.current?.focus(); }, []);
  const start = () => setGeneration(n => n + 1);
  if (generation) return <Game key={generation} setup={{ stage, side, level, generation }}
    knownMovement={knownMovement} exitGuard={exitGuard} onLeave={onLeave} replay={start} />;
  return <section className={`paper ${styles.setup}`}>
    <p className="eyebrow">Full chess · Stage {stage}</p>
    <h1 id="page-title" tabIndex={-1} ref={heading}>{choice.title}</h1>
    <p>{choice.goal}</p>
    <fieldset><legend>My pieces</legend>
      <div className={styles.choices}>
        {orientations.map(color => <button key={color} className={`secondary ${color === "black" ? "black-piece" : ""}`}
          aria-pressed={side === color} onClick={() => setSide(color)}><PieceArt piece="knight" /> {titleCase(color)}</button>)}
      </div>
    </fieldset>
    <fieldset><legend>My opponent</legend>
      <div className={styles.choices}>
        {(["friendly", "think"] as const).map(id => <button key={id} className="secondary" aria-label={opponents[id].label}
          aria-pressed={level === id} onClick={() => setLevel(id)}>
          <Avatar animal={opponents[id].animal} /><span>{opponents[id].label}<small>{opponents[id].name}</small></span>
        </button>)}
      </div>
    </fieldset>
    <p className="play-note">White goes first. Pause here and come back while this page stays open.
      Leaving, reloading, closing the app or switching profiles starts fresh.</p>
    <p className="play-note">Here we claim a draw automatically when the same position appears three times or after 50 moves each without a capture or pawn move.</p>
    <div className="actions-row">
      <button className="primary" onClick={start}>Start game</button>
      <button className="secondary" onClick={onLeave}>Back to League</button>
    </div>
  </section>;
}

function useOpponent(match: Match, dispatch: Dispatch<Action>) {
  useEffect(() => {
    const turn = opponentTurn(match);
    if (!turn) return;
    let worker: Worker;
    let timer: number;
    let active = true;
    let started = false;
    function stop() {
      active = false;
      window.clearTimeout(timer);
      worker?.terminate();
    }
    const finish = (code?: string) => {
      if (!active) return;
      stop();
      if (document.hidden) dispatch({ type: "pause" });
      else if (code) dispatch({ type: "reply", ...turn, code });
      else dispatch({ type: "failure", ...turn });
    };
    try {
      worker = new Worker(new URL("../opponent.worker.ts", import.meta.url));
    } catch {
      finish();
      return;
    }
    worker.onerror = worker.onmessageerror = () => finish();
    timer = window.setTimeout(() => finish(), 3000);
    worker.onmessage = ({ data }: MessageEvent<"ready" | (Turn & { code: string })>) => {
      if (!active) return;
      if (data === "ready") {
        if (started) return;
        started = true;
        window.clearTimeout(timer);
        // Also bound a stalled search from outside the worker, using a known legal move.
        timer = window.setTimeout(() => finish(match.moves[0].lan), searchBudget);
        try {
          worker.postMessage({ turn, moves: match.moves, level: match.level });
        } catch {
          finish();
        }
      } else if (data && data.generation === turn.generation && data.revision === turn.revision &&
          data.side === turn.side && data.attempt === turn.attempt) finish(data.code);
      else finish();
    };
    return stop;
  }, [match, dispatch]);
}

function Game({ setup, knownMovement, onLeave, exitGuard, replay }: Omit<Props, "stage"> & { setup: Setup; replay: () => void }) {
  const [match, dispatch] = useReducer(act, setup, startGame);
  const [tipShown, setTipShown] = useState(false);
  // A reply and Done can land in one render without ever mounting the opening tip.
  const recordTip = useCallback((node: HTMLParagraphElement | null) => {
    if (node) setTipShown(true);
  }, []);
  const [selected, setSelected] = useState<string>();
  const [message, setMessage] = useState("");
  const [speech, setSpeech] = useState(0);
  const heading = useRef<HTMLHeadingElement>(null);
  const panel = useRef<HTMLElement>(null);
  const board = useRef<HTMLDivElement>(null);
  const leave = useRef(onLeave);
  const { position, stage, side, paused, leaving, result, failed, promotion, openingStop } = match;
  const last = match.history.at(-1);
  const locked = !canPlay(match) || !!promotion || position.turn !== side;
  const cues = locked ? undefined : guidedMoveCues(match, selected, knownMovement);
  const opponent = opponents[match.level];
  const { text, example } = coaching(match);
  const summary = stage === 8 && !tipShown ? "Guided game. No tip shown yet." :
    match.assisted || tipShown ? "Guidance used." : "No guidance used.";
  const status = result ? "" : `${titleCase(position.turn)} to move. ${match.check ? "Check! " : ""}${
    !canPlay(match) ? "" : position.turn === side ? "Your turn." : `${opponent.name} is thinking.`}`;
  const recent = last ? `Last move: ${names[last.piece]} from ${last.from} to ${last.to}${last.promotion ? ` (${names[last.promotion]})` : ""}.` : "";
  const prompt = leaving ? "Leave this game? Your moves will not be saved." : result ? result :
    paused ? "Game paused." : failed ? "Your opponent couldn’t move. Retry or choose Done." :
    openingStop ? "Four turns together! This is a stopping point, not a win." : promotion ? "Choose a new piece." : "";
  const read = prompt ? `${prompt} ${summary}` : [status, recent, message, cues?.explanation, text].join(" ");
  const pieceAt = (square: string) => position.pieces.find(p => p.square === square);
  const own = (square: string) => pieceAt(square)?.color === side;

  useImperativeHandle(exitGuard, () => next => {
    if (result) next();
    else {
      leave.current = next;
      dispatch({ type: "leave" });
    }
  }, [result]);
  useEffect(() => {
    heading.current?.focus();
    heading.current?.scrollIntoView({ block: "start" });
    const hide = () => { if (document.hidden) dispatch({ type: "pause" }); };
    document.addEventListener("visibilitychange", hide);
    hide();
    return () => document.removeEventListener("visibilitychange", hide);
  }, []);
  useOpponent(match, dispatch);
  useEffect(() => {
    if (prompt) panel.current?.querySelector<HTMLElement>(result ? "h2" : "button")?.focus();
    else if (document.activeElement === document.body) board.current?.querySelector<HTMLButtonElement>('[tabindex="0"]')?.focus();
  }, [prompt, result]);

  function move(from: string, to: string) {
    if (locked) return;
    const code = from + to;
    if (match.moves.some(m => m.lan.startsWith(code))) {
      setMessage("");
      dispatch({ type: "move", code });
    } else setMessage(match.check ? "Get your king out of check first." : "That move isn’t allowed. Try another square.");
    setSelected(undefined);
  }
  function done() {
    leave.current = onLeave;
    dispatch({ type: "leave" });
  }
  function choose(square: string) {
    if (own(square)) {
      setMessage("");
      setSelected(selected === square ? undefined : square);
    } else if (selected) move(selected, square);
    else setMessage(`Choose a ${titleCase(side)} piece first.`);
  }

  return <section className={`activity board-activity ${styles.game}`}>
    <h1 id="page-title" tabIndex={-1} ref={heading}>{fullStages.find(s => s.stage === stage)!.title}</h1>
    <div className={styles.tools}>
      {!result && <>
        <button className="secondary" disabled={paused || leaving} onClick={() => dispatch({ type: "pause" })}>Pause</button>
        <button className="secondary" disabled={leaving} onClick={done}>Done</button>
      </>}
      <Listen text={read} interruptKey={speech} />
    </div>
    <div className="board-stage">
      <div className="play play-stage" ref={board}>
        <div role="status" aria-atomic="true" className={styles.turn}>
          <strong>{status}</strong><p>{recent} {message}</p>
        </div>
        <Board mission={{ kind: "league", cues }} position={position} orientation={side} done={locked} onSquare={choose}
          lastMove={last}
          onInteract={() => setSpeech(n => n + 1)} selected={selected ? [selected] : []} marked={[]} selectionPuzzle={false}
          answerPaths={example ? [[example.from, example.to]] : []}
          dragging={{ pieceAt, canDrag: square => !locked && own(square), onSelectStart: setSelected, onDrop: move }} />
        {cues && <p className="board-help" role="status" ref={recordTip}>{cues.explanation}</p>}
      </div>
      <aside className="coach-panel paper" ref={panel}>
        {prompt ? <>
          <h2 tabIndex={-1}>{prompt}</h2>
          {(leaving || result || openingStop) && <p>{summary}</p>}
          <div className="actions-row">
            {leaving ? <>
              <button className="primary" onClick={() => dispatch({ type: "stay" })}>Keep playing</button>
              <button className="secondary" onClick={() => leave.current()}>Leave without saving</button>
            </> : result ? <>
              <button className="primary" onClick={replay}>Replay</button>
              <button className="secondary" onClick={onLeave}>Done for now</button>
            </> : paused ? <button className="primary" onClick={() => dispatch({ type: "resume" })}>Resume</button>
              : failed ? <button className="primary" onClick={() => dispatch({ type: "retry" })}>Retry</button>
              : openingStop ? <>
                <button className="primary" onClick={() => dispatch({ type: "continue" })}>Continue with help</button>
                <button className="secondary" onClick={done}>Done for now</button>
              </> : <div className="pieces promotion-choices" role="group" aria-label="Choose promotion">
                {(["q", "r", "b", "n"] as const).map(p => <button key={p} className={`piece-choice ${side === "black" ? "black-piece" : ""}`}
                  onClick={() => dispatch({ type: "move", code: `${promotion}${p}` })}>
                  <PieceArt piece={names[p]} />{titleCase(names[p])}
                </button>)}
                <button className="secondary" onClick={() => {
                  dispatch({ type: "cancelPromotion" });
                  board.current?.querySelector<HTMLButtonElement>(`[data-square="${promotion?.slice(0, 2)}"]`)?.focus();
                }}>Cancel</button>
              </div>}
          </div>
        </> : <>
          <div className={styles.buddy}><Avatar animal={opponent.animal} />
            <strong>You: {titleCase(side)} · {opponent.name}: {side === "white" ? "Black" : "White"}</strong></div>
          {text && <p role="status" ref={stage === 8 ? recordTip : undefined}>{text}</p>}
          <div className="actions-row">
            {stage === 10 ? <button className="secondary" disabled={locked} onClick={() => dispatch({ type: "switch" })}>Switch to help</button>
              : <>
                <button className="secondary" disabled={locked || !last} onClick={() => dispatch({ type: "help", show: "change" })}>What changed?</button>
                <button className="secondary" disabled={locked} onClick={() => dispatch({ type: "help", show: "move" })}>Show one move</button>
              </>}
          </div>
        </>}
        <p className="play-note" id="board-help">Tap two squares, drag, or use arrows and Enter. Keep your king safe.</p>
      </aside>
    </div>
  </section>;
}
