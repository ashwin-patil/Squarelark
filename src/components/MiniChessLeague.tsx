import { useEffect, useMemo, useRef, useState, type Ref } from "react";
import type { Stage } from "../fullChess";
import { guidedMoveCues, type KnownMovement } from "../guidedMoveCues";
import FullChess, { fullStages, type ExitGuard } from "./FullChess";
import { leagueStages, leagueTurn, type LeagueResult, type LeagueStage } from "../miniChessLeague";
import type { leaguePicker } from "../practiceLeague";
import { notationPieceNames } from "../moveFeedback";
import { Board } from "./board/Board";
import { Icon, Listen, PieceArt, titleCase } from "./FieldGuide";

const label = (stage: LeagueStage) => stage.kind === "chess" ? "Legal chess" : "Simplified drill";
const promotions = ["q", "r", "b", "n"] as const;

function finish(result: LeagueResult) {
  const side = "winner" in result ? titleCase(result.winner) : "";
  switch (result.reason) {
    case "mate": return [`Checkmate. ${side} wins!`, "The king is in check and there is no legal reply."];
    case "stalemate": return ["Stalemate. Draw.", "No legal move, but the king is not in check."];
    case "material": return ["Draw.", "There are not enough pieces left for checkmate."];
    case "repetition": return ["Draw by repetition.", "We stop when the same position appears three times."];
    case "fifty": return ["Draw by the 50-move rule.", "Both sides made 50 moves without a capture or pawn move."];
    case "promotion": return [`${side} promoted a pawn!`, "That is a practice goal, not a chess win."];
    case "capture": return [`${side} took the last piece!`, "Drill complete."];
    case "finish": return [`${side} crossed the board!`, "Drill complete. No need to choose a new piece here."];
    case "stars": return [`${side} collected two stars!`, "Drill complete. These stars are just for this board."];
    case "blocked": return ["The path is blocked.", "No move is left for the next side. The drill stops here."];
    case "limit": return ["Turn limit reached.", "Time to stop and compare ideas. This is not a win or a draw."];
  }
}

export default function MiniChessLeague({ onBack, paused, exitGuard, knownMovement, pick }: {
  pick: ReturnType<typeof leaguePicker>;
  onBack: () => void; paused: boolean; exitGuard: Ref<ExitGuard>; knownMovement: KnownMovement;
}) {
  const [game, setGame] = useState<{ index: number; start: ReturnType<typeof pick> }>();
  function enter(index: number) {
    setGame({ index, start: pick(index + 1) });
  }
  const [full, setFull] = useState<Stage>();
  const [run, setRun] = useState(0);
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => { heading.current?.focus(); }, [game, full]);
  if (full && !paused) return <FullChess stage={full} knownMovement={knownMovement} exitGuard={exitGuard} onLeave={() => setFull(undefined)} />;
  if (game && !paused) return <LeagueBoard key={`${game.index}-${run}`} index={game.index} stage={game.start.stage} knownMovement={knownMovement}
    onLeave={() => setGame(undefined)} onRestart={() => setRun(n => n + 1)} onNext={() => enter(game.index + 1)} />;

  return <section>
    <div className="lesson-top page-heading">
      <h1 id="page-title" tabIndex={-1} ref={heading}>Mini Chess League</h1>
      <p className="lede">Pass and play on boards 1–7, or meet a local opponent on boards 8–10. No timer.</p>
      <p className="lede">No points or awards. Leaving or reloading starts the board over. Your Adventure stays put.</p>
    </div>
    <div className="mission-grid" role="group" aria-label="League stages">
      {leagueStages.map((stage, i) => <button key={stage.title} className="mission-link" disabled={paused} onClick={() => enter(i)}>
        <div><span>{label(stage)} · {stage.limit} turns</span><br />
          <strong>{i + 1}. {stage.title}</strong><p className="play-note">{stage.goal}</p></div>
        <Icon name="arrow" size={18} />
      </button>)}
    </div>
    <h2 className="section-gap">Full chess on this device</h2>
    <div className="mission-grid" role="group" aria-label="Full chess stages">
      {fullStages.map(({ stage, title, goal }) => <button key={stage} className="mission-link" disabled={paused} onClick={() => setFull(stage)}>
        <div><strong>{stage}. {title}</strong><p className="play-note">{goal}</p></div>
        <Icon name="arrow" size={18} />
      </button>)}
    </div>
    <button className="back-action section-gap" onClick={onBack}><Icon name="back" size={16} /> Back to Practice</button>
  </section>;
}

type BoardProps = { index: number; stage: LeagueStage; knownMovement: KnownMovement; onLeave: () => void; onRestart: () => void; onNext: () => void };

function LeagueBoard({ index, stage, knownMovement, onLeave, onRestart, onNext }: BoardProps) {
  const [line, setLine] = useState<string[]>([]);
  const turn = useMemo(() => leagueTurn(stage, line), [stage, line]);
  const [selected, setSelected] = useState<string>();
  const [promotion, setPromotion] = useState<string>();
  const [hint, setHint] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [message, setMessage] = useState("");
  const [speechVersion, setSpeechVersion] = useState(0);
  const board = useRef<HTMLDivElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const outcome = useRef<HTMLHeadingElement>(null);
  const action = useRef<HTMLButtonElement>(null);
  const returnTo = useRef<string | undefined>(undefined);
  const side = titleCase(turn.position.turn);
  const result = turn.result && finish(turn.result);
  const locked = !!result || !!promotion || leaving;
  const cues = locked ? undefined : guidedMoveCues(turn, selected, knownMovement);
  const pieceAt = (square: string) => turn.position.pieces.find(piece => piece.square === square);
  const own = (square: string) => pieceAt(square)?.color === turn.position.turn;
  const example = hint && !locked ? turn.moves.find(move => move.startsWith(selected ?? "")) ?? turn.moves[0] : undefined;
  const cue = example ? `${stage.hint} One possible move: ${example.slice(0, 2)} to ${example.slice(2, 4)}.` : "";
  const announcement = `${side} to move. ${turn.check ? "Check! " : ""}Turn ${line.length + 1} of ${stage.limit}.`;
  const rules = stage.kind === "chess"
    ? "Keep your king safe. No castling here. Stop at mate, a draw or promotion. Promotion alone is not a win."
    : stage.kind === "collect" ? "No kings or check. Each star counts once, just for this board."
      : "No kings or check. White pawns go toward rank 8, Black pawns toward rank 1.";
  const stars = stage.kind === "collect" ? `Stars this round: White ${turn.score.white}, Black ${turn.score.black}.` : "";
  const speech = leaving ? "Leave this board? Your moves will not be saved." :
    result ? result.join(" ") : [label(stage), announcement, stage.goal, stars, rules, message, cues?.explanation, cue].join(" ");

  useEffect(() => {
    heading.current?.focus();
    heading.current?.closest(".lesson-bar")?.scrollIntoView({ block: "start" });
  }, []);
  useEffect(() => {
    if (turn.result) outcome.current?.focus();
    else if (promotion || leaving) action.current?.focus();
    else if (returnTo.current) {
      board.current?.querySelector<HTMLButtonElement>(`[data-square="${returnTo.current}"]`)?.focus();
      returnTo.current = undefined;
    }
  }, [turn.result, promotion, leaving]);

  function play(code: string) {
    setLine([...line, code]);
    setMessage(`${side} moved ${code.slice(0, 2)} to ${code.slice(2, 4)}.`);
    setSelected(undefined);
    setHint(false);
    setPromotion(undefined);
  }
  function move(from: string, to: string) {
    if (locked) return;
    const code = from + to;
    if (turn.moves.includes(code)) play(code);
    else if (turn.moves.some(move => move.startsWith(code))) {
      setPromotion(code);
      setMessage("Choose a new piece for your pawn.");
    } else {
      setSelected(undefined);
      setMessage(turn.check ? "Get your king out of check first." : "That move is not allowed. Try again or get a hint.");
    }
  }
  function choose(square: string) {
    if (locked) return;
    if (own(square)) {
      setSelected(selected === square ? undefined : square);
      setMessage("");
    } else if (selected) move(selected, square);
    else setMessage(`Choose a ${side} piece first.`);
  }

  return <section className="activity board-activity">
    <div className="lesson-bar">
      <button className="back-action" disabled={leaving} onClick={() => {
        if (result || !line.length && !promotion) onLeave();
        else setLeaving(true);
      }}><Icon name="back" size={16} /> Leave board</button>
      <div className="lesson-bar-title"><span className="eyebrow">{label(stage)} · {index + 1} of {leagueStages.length}</span>
        <h1 id="page-title" ref={heading} tabIndex={-1}>{stage.title}</h1></div>
      <Listen text={speech} interruptKey={speechVersion} />
    </div>
    <div className="board-stage">
      <div ref={board} className="play play-stage">
        {!result && <p role="status" aria-atomic="true"><strong>{announcement}</strong> {message} {stars}</p>}
        <Board mission={{ kind: "league", cues }} position={turn.position} orientation="white" done={locked}
          onInteract={() => setSpeechVersion(version => version + 1)}
          onSquare={choose} selected={selected ? [selected] : []} marked={turn.targets} selectionPuzzle={false}
          answerPaths={example ? [[example.slice(0, 2), example.slice(2, 4)]] : []}
          dragging={{ pieceAt, canDrag: square => !locked && own(square), onSelectStart: setSelected, onDrop: move }} />
        {cues && <p className="board-help" role="status">{cues.explanation}</p>}
        <p className="board-help" id="board-help">Tap a piece and its destination, drag, or use arrows and Enter. Take turns on this board.</p>
      </div>
      <aside className="coach-panel paper">
        {leaving ? <>
          <h2>Leave this board?</h2><p>Your moves will not be saved.</p>
          <div className="actions-row">
            <button className="primary" ref={action} onClick={() => {
              if (!promotion) returnTo.current = selected ?? line.at(-1)?.slice(2, 4);
              setLeaving(false);
            }}>Keep playing</button>
            <button className="secondary" onClick={onLeave}>Leave without saving</button>
          </div>
        </> : result ? <>
          <h2 ref={outcome} tabIndex={-1}>{result[0]}</h2><p>{result[1]}</p>
          <div className="actions-row">
            <button className="primary" onClick={onRestart}>Replay</button>
            {index + 1 < leagueStages.length && <button className="secondary" onClick={onNext}>Next stage</button>}
            <button className="secondary" onClick={onLeave}>Done for now</button>
          </div>
        </> : promotion ? <div className="pieces promotion-choices" role="group" aria-label="Choose promotion">
          {promotions.map(type => <button key={type} ref={type === "q" ? action : undefined}
            className={`piece-choice ${side === "Black" ? "black-piece" : ""}`} onClick={() => play(promotion + type)}>
            <PieceArt piece={notationPieceNames[type]} />{titleCase(notationPieceNames[type])}
          </button>)}
          <button className="secondary" onClick={() => {
            returnTo.current = promotion.slice(0, 2);
            setPromotion(undefined);
            setSelected(undefined);
            setMessage("");
          }}>Cancel</button>
        </div> : <>
          <strong>{stage.goal}</strong>
          <p>{rules}</p>
          <p className="play-note">Stop after {stage.limit} turns, even if nobody reaches the goal.</p>
          {cue && <p className="hint-message" role="status">{cue}</p>}
          <div className="actions-row">
            <button className="secondary" onClick={() => setHint(!hint)}>{hint ? "Hide hint" : "Get a hint"}</button>
            <button className="secondary" onClick={onRestart}>Restart</button>
          </div>
        </>}
      </aside>
    </div>
  </section>;
}
