import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent } from "react";
import {
  actions, challengeTopics, correctMovementTrace, exactTargets, initialPosition, isGuided, legalMoves, lessons, movementDemonstration, movementPaths, movementRules, opponent, pieceNames, safeMoves, solution, step, targetSquares,
  type Action, type Mission, type Piece,
} from "../engine";
import { type Orientation } from "../game";
import type { Assistance, RecordInput } from "../learning";
import { describeMove, recognitionRetry, type LessonAwards, type MoveResult } from "../moveFeedback";
import { ChessCompanion, companionCue } from "./ChessCompanion";
import { CoordinateLabelsToggle, Icon, Listen, MeadowScene, OrientationPicker, PieceArt, pieceClues, titleCase } from "./FieldGuide";
import { lessonAwardLabels, moveResultDescription, MoveFeedback, narrateMoveResult } from "./MoveFeedback";
import {
  Board,
  type IllegalMoveVisual,
  type MoveAnimation,
  type ReplayGuide,
  type TraceErrorVisual,
} from "./board/Board";
import { classifyTraceMistake, pieceRuleCues, type BoardPoint } from "./board/geometry";

export { Board } from "./board/Board";

export type PlayerCallbacks = {
  initialHelp?: Assistance;
  onHelp: (mode: Assistance) => Promise<boolean>;
  onRecord: (event: AttemptEvent) => Promise<RecordAcceptance>;
  onNext: () => void;
  onBack: () => void;
};
export type JourneyCelebration = {
  nextTitle?: string; nextWorld?: string; lengthReached: boolean; outingProgress: number; outingLength: number; complete: boolean;
};
type Props = PlayerCallbacks & {
  mission: Exclude<Mission, { kind: "notation" }>;
  trail: string;
  back: string;
  nextLabel?: string;
  introduced: boolean;
  journey?: JourneyCelebration & { insideStop?: boolean; currentWorld?: string };
  onDoneForNow?: () => void;
  onReplayJourney?: () => void;
  onExplore?: () => void;
  vision?: { orientation: Orientation; onOrient: (orientation: Orientation) => void; showCoordinates: boolean; onCoordinates: (shown: boolean) => void; last: boolean; mode: "round" | "parent" };
};
export type AttemptEvent = Pick<RecordInput, "id" | "assistance" | "outcome" | "now">;
export type RecordAcceptance = false | { awards: LessonAwards | null };
type Move = Extract<Action, { from: string }>;

function PieceChoices({ mission, demonstrated, locked, onPick }: {
  mission: Extract<Mission, { kind: "piece" }>; demonstrated: boolean; locked: boolean; onPick: (piece: Piece["type"]) => void;
}) {
  const n = pieceNames.indexOf(mission.answer);
  const group = pieceNames.filter((_, i) => [n, (n + 2) % 6, (n + 3) % 6].includes(i));
  const choices = [...group, group[2], group[0], group[1]];
  return <div className="pieces" role="group" aria-label="Piece choices">
    {choices.map((type, i) => {
      const black = i >= 3;
      return <button key={`${type}-${black}`} type="button" disabled={locked} aria-label={black ? `Black ${type}` : titleCase(type)} title={`${black ? "Black" : "White"} ${type}`}
        className={`piece-choice ${black ? "black-piece" : ""} ${demonstrated && type === mission.answer ? "indicated" : ""}`} onClick={() => onPick(type)}>
        <PieceArt piece={type} /><span>{titleCase(type)}</span>
      </button>;
    })}
  </div>;
}

const headings = { piece: "Meet the piece", movement: "Learn the movement", coordinate: "Read the board", knight: "Make an L", rook: "Follow a straight path", bishop: "Find a diagonal", danger: "Look for attacks", fork: "Plan two threats", pawn: "Race to the far bank", interaction: "Play the interaction", tactic: "Explore a tactic" };
const objectives = { piece: "Choose a piece", movement: "Follow a movement pattern", coordinate: "Explore the squares", knight: "Guide your knight", rook: "Guide your rook", bishop: "Guide your bishop", danger: "Mark the pieces in danger", fork: "Find a knight fork", pawn: "Guide your pawns", interaction: "Make the idea happen", tactic: "Make the idea happen" };

export default function MissionPlayer({ mission: m, trail, back, nextLabel, introduced, initialHelp, onHelp, onRecord, onNext, onBack, vision,
  journey, onDoneForNow, onReplayJourney, onExplore }: Props) {
  const [position, setPosition] = useState(() => initialPosition(m));
  const [selected, setSelected] = useState<string[]>([]);
  const [help, setHelp] = useState<0 | 1 | 2>(initialHelp === "demonstrated" ? 2 : initialHelp === "hinted" ? 1 : 0);
  const [message, setMessage] = useState("");
  const [done, setDone] = useState(false);
  const [result, setResult] = useState<MoveResult | null>(null);
  const [awards, setAwards] = useState<LessonAwards | null>(null);
  const [pending, setPending] = useState<{ event: AttemptEvent; accept: () => void } | null>(null);
  const [traceError, setTraceError] = useState<TraceErrorVisual | null>(null);
  const [illegalMove, setIllegalMove] = useState<IllegalMoveVisual | null>(null);
  const [moveAnimation, setMoveAnimation] = useState<MoveAnimation | null>(null);
  const [replayGuide, setReplayGuide] = useState<ReplayGuide | null>(null);
  const [invalidStreak, setInvalidStreak] = useState(0);
  const [companionRetry, setCompanionRetry] = useState(false);
  const [speechVersion, setSpeechVersion] = useState(0);
  const busy = useRef(false);
  const fxId = useRef(0);
  const queuedReply = useRef<MoveAnimation | null>(null);
  const errorTimer = useRef<number | null>(null);
  const success = useRef<HTMLHeadingElement>(null);
  const swipeStart = useRef<{ x: number; y: number; pointerId: number } | null>(null);
  const open = position.result === "playing" && !done && !pending;
  const options = useMemo(() => actions(m, position), [m, position]);
  const demonstrationPlan = useMemo(() => {
    if (help !== 2 || position.result !== "playing") return { step: undefined, error: "" };
    try { return { step: solution(m, position)?.[0], error: "" }; } catch (error) {
      return { step: undefined, error: `The demonstration could not be calculated. ${error instanceof Error ? error.message : "Try restarting the board."}` };
    }
  }, [m, position, help]);
  const demo = demonstrationPlan.step;
  const isBoardMission = m.kind !== "piece";
  const isMoveMission = m.kind === "knight" || m.kind === "rook" || m.kind === "bishop" || m.kind === "fork" || m.kind === "pawn" || m.kind === "interaction" || m.kind === "tactic";
  const tracing = m.kind === "movement" && m.objective === "trace";
  const companionPiece = m.kind === "piece" ? m.answer : m.kind === "movement" ? m.piece : undefined;
  const companion = companionPiece && <ChessCompanion piece={companionPiece}
    reaction={done ? "celebration" : companionRetry ? "encouragement" : "normal"} />;
  const revealMovement = m.kind === "movement" && (m.guided || help === 2);
  const multi = m.kind === "danger" || m.kind === "movement" && m.objective === "destinations" || (m.kind === "coordinate" && !vision && (!m.guided || m.objective !== "square"));
  const targets = useMemo(() => targetSquares(m), [m]);
  const marked = m.kind === "movement" ? m.choices : m.kind === "coordinate" && (m.guided || help === 2) || help === 2 && multi ? targets
    : demo && "to" in demo ? [demo.to] : [];
  if ("capture" in m && !m.capture) marked.push(...position.remaining);
  const introduction = m.kind === "movement" && m.guided ? movementRules[m.piece] : m.kind === "piece" ? `${m.introduction} ${pieceClues[m.answer]}`
    : m.kind === "coordinate" && m.guided && m.objective === "square" ? `Find the letter ${m.value[0]} along the bottom, then the number ${m.value[1]} up the side. The star shows where they meet.`
    : m.introduction;
  const demonstration = m.kind === "movement" ? m.objective === "trace"
    ? `Follow ${movementPaths(m, m.choices[0])[0].join(", ")}. Then check your path.`
    : `The movement arrows lead to ${targets.join(", ")}. Mark these stars, then check.`
    : m.kind === "piece" ? `Both outlined shapes are the ${m.answer}. Choose either one.`
    : m.kind === "coordinate" || m.kind === "danger" ? `Look for ${targets.join(", ")}.${multi ? " Select those squares, then check." : " Tap the star."}`
    : demo ? "pass" in demo ? "There is no legal move. Choose Pass turn." : `Select the ${position.pieces.find(p => p.square === demo.from)?.type} on ${demo.from}, then the marked square ${demo.to}.`
    : demonstrationPlan.error || "There is no winning route from here. Restart the board and we’ll look together.";
  const challengeName = m.kind === "interaction" || m.kind === "tactic"
    ? challengeTopics[m.kind].find(topic => topic.id === m.topic)?.name : undefined;
  const showIntroduction = !introduced || m.kind === "movement" || m.kind === "interaction" || m.kind === "tactic" || (m.kind === "coordinate" && m.guided);
  const patternPaths = useMemo(
    () => (revealMovement && m.kind === "movement" ? movementDemonstration(m) : []),
    [revealMovement, m],
  );
  const answerPaths = useMemo(
    () => (revealMovement && m.kind === "movement" ? targets.map(to => movementPaths(m, to)[0]) : []),
    [revealMovement, m, targets],
  );

  const clearTransientVisuals = useCallback(() => {
    if (errorTimer.current !== null) {
      window.clearTimeout(errorTimer.current);
      errorTimer.current = null;
    }
    queuedReply.current = null;
    setTraceError(null);
    setIllegalMove(null);
    setMoveAnimation(null);
    setReplayGuide(null);
  }, []);

  useEffect(() => () => {
    if (errorTimer.current !== null) window.clearTimeout(errorTimer.current);
  }, []);

  useEffect(() => { if (done) success.current?.focus(); }, [done]);

  const handleMoveAnimationDone = useCallback((id: number) => {
    setMoveAnimation(current => {
      if (!current || current.id !== id) return current;
      const nextReply = queuedReply.current;
      queuedReply.current = null;
      return nextReply ?? null;
    });
  }, []);

  const handleReplayDone = useCallback((id: number) => {
    setReplayGuide(current => (current && current.id === id ? null : current));
  }, []);

  const interruptCompanionSpeech = useCallback(() => {
    if (companionPiece) setSpeechVersion(version => version + 1);
  }, [companionPiece]);

  function interruptGuide() {
    interruptCompanionSpeech();
    if (replayGuide) {
      setReplayGuide(null);
      setMessage("");
    }
  }

  const triggerReplay = useCallback((path: string[]) => {
    if (path.length < 2) return;
    interruptCompanionSpeech();
    setCompanionRetry(false);
    setTraceError(null);
    setReplayGuide({ id: ++fxId.current, path });
    setMessage(`Follow the gold path from ${path.join(" to ")}, then trace it yourself.`);
  }, [interruptCompanionSpeech]);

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
    const dx = e.clientX - start.x, dy = e.clientY - start.y;
    if (dx < -64 && Math.abs(dy) < 52) onNext();
  }

  async function submit(action: NonNullable<typeof pending>) {
    if (busy.current) return;
    if (companionPiece) interruptGuide();
    busy.current = true;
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
  function record(outcome: AttemptEvent["outcome"], accept: () => void, result?: MoveResult) {
    if (!open || busy.current) return;
    const assistance: Assistance = isGuided(m) || help === 2 ? "demonstrated" : help === 1 ? "hinted" : "independent";
    const event = { id: crypto.randomUUID(), now: new Date(), outcome, assistance };
    void submit({ event, accept: () => {
      accept();
      if (companionPiece) setCompanionRetry(outcome === "wrong-answer" || outcome === "bad-trace");
      if (outcome === "completed") {
        if (result) setResult(result);
        setDone(true);
      }
    } });
  }
  function check(answers: string[]) {
    const won = exactTargets(m, answers);
    const squares = answers.join(", ");
    const result: MoveResult = m.kind === "movement"
      ? { art: "ribbon", text: `Your ${m.piece} can reach ${squares} in one move.` }
      : m.kind === "danger"
        ? { art: "lantern", text: `You spotted the pieces under attack on ${squares}.` }
        : { art: "lantern", text: answers.length === 1 ? `You lit the lantern on ${squares}.` : `You lit the lanterns on ${squares}.` };
    const retry = vision ? `That was ${answers[0]}. Try again: the file and rank meet at one square.`
      : m.kind === "movement" ? `${pieceRuleCues[m.piece]}. Try marking the stars it can reach in one move.`
        : m.kind === "danger" ? "Follow each black piece’s attack. Mark the white pieces it can reach."
          : m.kind === "coordinate" && (m.objective === "dark" || m.objective === "light") ? `Look for the ${m.objective} squares in this patch.`
            : m.kind === "coordinate" && m.objective === "file" ? "A file goes up and down. Look for the squares in that column."
              : m.kind === "coordinate" && m.objective === "rank" ? "A rank goes across. Look for the squares in that row."
                : "Match the file letter and rank number where they cross.";
    record(won ? "completed" : "wrong-answer", () => {
      if (won) setInvalidStreak(0);
      else setInvalidStreak(n => n + 1);
      setMessage(won ? "" : vision ? retry : `Have another look. ${retry}`);
    }, result);
  }
  function move(a: Action, dropPoint?: BoardPoint) {
    const afterWhite = step(m, position, a);
    const blackAction = m.kind === "pawn" && afterWhite.result === "playing" && afterWhite.turn === "black"
      ? opponent(m, afterWhite)
      : null;
    const next = blackAction ? step(m, afterWhite, blackAction) : afterWhite;
    let reply = "";
    if (blackAction) {
      reply = "from" in blackAction ? ` Black moved ${blackAction.from} to ${blackAction.to}.` : " Black passed.";
    } else if (m.kind === "pawn" && next.moves === position.moves + 2) {
      const from = position.pieces.find(p => p.color === "black" && !next.pieces.some(n => n.square === p.square && n.color === "black")
        && ("pass" in a || a.to !== p.square));
      const to = next.pieces.find(p => p.color === "black" && !position.pieces.some(n => n.square === p.square && n.color === "black"));
      reply = from && to ? ` Black moved ${from.square} to ${to.square}.` : " Black passed.";
    }
    const movingPiece = "from" in a ? position.pieces.find(p => p.square === a.from) : undefined;
    const capturedPiece = "from" in a ? position.pieces.find(p => p.square === a.to) : undefined;
    const blackMoving = blackAction && "from" in blackAction ? afterWhite.pieces.find(p => p.square === blackAction.from) : undefined;
    const blackCaptured = blackAction && "from" in blackAction ? afterWhite.pieces.find(p => p.square === blackAction.to) : undefined;

    const result: MoveResult = "from" in a && movingPiece
      ? describeMove({ piece: movingPiece.type, to: a.to, captured: capturedPiece?.type })
      : { art: "lantern", text: "You passed when your piece could not move." };
    record(next.result === "won" ? "completed" : next.result === "playing" ? "progress" : "unsolved", () => {
      clearTransientVisuals();
      setInvalidStreak(0);
      setPosition(next);
      setSelected([]);
      if ("from" in a && movingPiece) {
        if (blackAction && "from" in blackAction && blackMoving) {
          queuedReply.current = {
            id: ++fxId.current,
            from: blackAction.from,
            to: blackAction.to,
            piece: blackMoving,
            captured: blackCaptured,
            capturedSquare: blackCaptured ? blackAction.to : undefined,
            hop: false,
          };
        }
        setMoveAnimation({
          id: ++fxId.current,
          from: a.from,
          to: a.to,
          piece: movingPiece,
          fromPoint: dropPoint,
          captured: capturedPiece,
          capturedSquare: capturedPiece ? a.to : undefined,
          hop: movingPiece.type === "knight",
        });
      }
      setMessage(("pass" in a ? "You passed." : `You moved ${a.from} to ${a.to}.`) + reply);
    }, result);
  }

  function attemptFromTo(from: string, to: string, input: "tap" | "drag" | "keyboard", dropPoint?: BoardPoint) {
    if (!open || busy.current) return;
    const action = options.find((a): a is Move => "from" in a && a.from === from && a.to === to);
    if (action) {
      move(action, dropPoint);
      return;
    }
    record("illegal-move", () => showIllegalFeedback(from, to, input));
  }

  function showIllegalFeedback(from: string, to: string, input: "tap" | "drag" | "keyboard") {
    const piece = position.pieces.find(p => p.square === from);
    const attackedKingSquare = piece?.type === "king" && (m.kind === "interaction" || m.kind === "tactic")
      && legalMoves(piece, position.pieces).includes(to) && !safeMoves(piece, position.pieces).includes(to)
      && !position.pieces.some(p => p.square === to && p.type === "king");
    const cue = attackedKingSquare ? `Your king can't move to ${to}. That square is attacked` : piece && pieceRuleCues[piece.type];
    setSelected([from]);
    setInvalidStreak(n => n + 1);
    setMessage(`That move doesn’t quite fit. ${cue ? `${cue}. ` : ""}Try another square.`);
    if (piece) {
      if (errorTimer.current !== null) window.clearTimeout(errorTimer.current);
      setIllegalMove({
        id: ++fxId.current,
        from,
        to,
        piece,
        ruleCue: cue ?? pieceRuleCues[piece.type],
        input,
      });
      errorTimer.current = window.setTimeout(() => {
        setIllegalMove(null);
        errorTimer.current = null;
      }, 2200);
    }
  }

  function chooseSquare(s: string) {
    if (!open || busy.current) return;
    setIllegalMove(null);
    setTraceError(null);
    setReplayGuide(null);
    if (m.kind === "movement") {
      setCompanionRetry(false);
      if (tracing) {
        if (s === m.from) { setSelected([s]); setMessage(""); return; }
        if (!selected.length) { setMessage(`Start with your ${m.piece} on ${m.from}.`); return; }
        setSelected(path => s === path.at(-1) ? path : s === path.at(-2) ? path.slice(0, -1) : [...path, s]);
        setMessage(""); return;
      }
      if (!m.choices.includes(s)) { setMessage("Choose the starred squares you can reach in one move."); return; }
    }
    if (m.kind === "coordinate" && !multi) return check([s]);
    if (multi) {
      if (m.kind === "danger" && !position.pieces.some(p => p.color === "white" && p.square === s)) {
        setMessage("Mark white pieces you think are attacked. No pieces move in this mission."); return;
      }
      setSelected(list => list.includes(s) ? list.filter(v => v !== s) : [...list, s]); setMessage(""); return;
    }
    const piece = position.pieces.find(p => p.square === s);
    if (piece?.color === "white" && (m.kind === "pawn" || position.actor === s)) {
      setSelected([s]); setMessage(`${titleCase(piece.type)} selected on ${s}. Choose a destination.`); return;
    }
    if (selected.length) {
      attemptFromTo(selected[0], s, "tap");
    } else {
      setMessage("First select your white piece, then choose its destination.");
    }
  }
  function restart() {
    interruptCompanionSpeech();
    clearTransientVisuals();
    setPosition(initialPosition(m));
    setSelected([]);
    setInvalidStreak(0);
    setCompanionRetry(false);
    setMessage("A fresh board. Try another path.");
  }
  function checkPath() {
    if (m.kind !== "movement") return;
    const won = correctMovementTrace(m, selected);
    const validPaths = targets.flatMap(to => movementPaths(m, to));
    const mistake = won ? null : classifyTraceMistake(m.piece, selected, validPaths, m.from);
    record(won ? "completed" : "bad-trace", () => {
      if (won) {
        clearTransientVisuals();
        setInvalidStreak(0);
        const actor = position.pieces.find(p => p.square === m.from);
        if (actor) {
          setMoveAnimation({
            id: ++fxId.current,
            from: m.from,
            to: m.choices[0],
            piece: actor,
            hop: m.piece === "knight",
          });
        }
        setMessage("");
        setPosition(p => ({ ...p, pieces: p.pieces.map(piece => ({ ...piece, square: m.choices[0] })) }));
      } else if (mistake) {
        setInvalidStreak(n => n + 1);
        setTraceError({ path: [...selected], badSquare: mistake.badSquare, ruleCue: mistake.ruleCue });
        setMessage(mistake.message);
      }
    }, { art: "ribbon", text: `Your ${m.piece} followed the path to ${m.choices[0]}.` });
  }
  async function askForHelp() {
    if (!open || busy.current || help === 2) return;
    if (companionPiece) interruptGuide();
    busy.current = true;
    try {
      if (await onHelp(help === 0 ? "hinted" : "demonstrated")) {
        setHelp(help === 0 ? 1 : 2);
        setInvalidStreak(0);
        setCompanionRetry(false);
        setIllegalMove(null);
        setTraceError(null);
        setMessage("");
      }
    } finally { busy.current = false; }
  }

  const canDragSquare = useCallback((sq: string) => {
    if (!isMoveMission || !open) return false;
    const piece = position.pieces.find(p => p.square === sq);
    return Boolean(piece?.color === "white" && (m.kind === "pawn" || position.actor === sq));
  }, [isMoveMission, open, position, m.kind]);

  const draggingConfig = isMoveMission ? {
    pieceAt: (sq: string) => position.pieces.find(p => p.square === sq),
    canDrag: canDragSquare,
    onSelectStart: (sq: string) => {
      setIllegalMove(null);
      setSelected([sq]);
    },
    onDrop: (from: string, to: string, dropPoint: BoardPoint) => {
      attemptFromTo(from, to, "drag", dropPoint);
    },
  } : undefined;

  const showHelpButton = open && help < 2 && !(m.kind === "movement" && m.guided);
  const nudgeHelp = showHelpButton && invalidStreak >= 3;
  const awardLabels = lessonAwardLabels(awards);
  const listenText = (result && narrateMoveResult(result, awardLabels)) || (!pending && (companionRetry || traceError || illegalMove || invalidStreak > 0) && message) ||
    [showIntroduction && introduction, m.instruction, companionPiece && companionCue(companionPiece),
    m.kind === "movement" && tracing && m.piece === "knight" && !m.guided && "The ribbon shows one jump, not extra moves.",
    help === 2 ? demonstration : help === 1 ? m.hint : ""].filter(Boolean).join(" ");
  const controls = !pending && !done && <div className="actions-row lesson-controls">
    {showHelpButton && <button className={`secondary${nudgeHelp ? " help-nudge" : ""}`} onClick={() => void askForHelp()}>
      <Icon name="spark" size={17} /> {help === 0 ? "Get a hint" : "Show me"}
    </button>}
    {tracing && revealMovement && answerPaths.length > 0 && open && <button className="text-action" onClick={() => triggerReplay(answerPaths[0])}>
      <Icon name="replay" size={15} /> Replay guide
    </button>}
    {!vision && <button className="text-action" onClick={restart}><Icon name="replay" size={16} /> Restart board</button>}
  </div>;
  const hint = !done && help > 0 && position.result === "playing" && <p className="hint-message"><Icon name="spark" size={17} /><span><strong>{help === 1 ? "A little hint: " : "Let’s look together: "}</strong>{help === 1 ? m.hint : demonstration}</span></p>;

  const celebration = done && <div className="success" data-journey={journey ? "true" : undefined} onPointerDown={startSwipe} onPointerUp={finishSwipe} onPointerCancel={() => { swipeStart.current = null; }}>
    <p className="eyebrow"><Icon name={awards?.knightKeepsake ? "trophy" : "check"} size={16} /> {journey?.insideStop ? "Marker complete" : "Stop complete"}</p>
    <h3 ref={success} tabIndex={-1} aria-describedby={result ? moveResultDescription(awardLabels) : undefined}>{vision ? `Marker placed on ${targets[0]}!` : awards?.knightKeepsake ? "Your first knight trophy!" : "Nicely explored!"}</h3>
    {result && <MoveFeedback result={result} awards={awardLabels} />}
    {vision && <p>Leave whenever you’re ready. Your markers count as practice.</p>}
    {journey ? journey.complete
      ? <><p className="journey-crossing">You’ve completed the recommended adventure.</p>
        <div className="actions-row"><button className="primary" onClick={onReplayJourney}><Icon name="replay" size={16} /> Replay adventure</button>
          <button className="secondary" onClick={onExplore}>Explore worlds <Icon name="arrow" size={16} /></button></div></>
      : <><p className="journey-crossing">{journey.insideStop ? `Next in this round: ${journey.nextTitle}.` : journey.nextWorld && journey.nextWorld !== journey.currentWorld
        ? `The path now winds into ${journey.nextWorld}.` : `Next on your journey: ${journey.nextTitle}.`}</p>
        {journey.nextWorld && journey.nextWorld !== journey.currentWorld && <p>Next activity: {journey.nextTitle}.</p>}
        {journey.lengthReached && <p>Your {journey.outingLength}-stop outing is complete. You can stop here or deliberately continue.</p>}
        <div className="actions-row"><button className="primary" onClick={onNext}>{journey.lengthReached ? "Keep going" : `Next: ${journey.nextTitle}`} <Icon name="arrow" size={16} /></button>
          <button className="text-action" onClick={onDoneForNow}>Done for now</button></div>
        <p className="play-note">You can also swipe left here to go next. The Next button works with keyboard and touch.</p></>
      : <button className="primary" onClick={onNext}>{vision ? vision.mode === "parent" ? "Back to Vision practice" : vision.last ? "Finish round" : "Next marker" : nextLabel ?? "Continue"} <Icon name="arrow" size={16} /></button>}
  </div>;

  const feedbackBox = <div className="feedback" aria-live="polite" aria-atomic="true">{!done && <>
    {message && <p className={traceError || illegalMove ? "feedback-error" : undefined}>{message}</p>}
    {hint}
    {position.result === "lost" && <p>{m.kind === "pawn" ? "Black reached the far bank first."
      : m.kind === "interaction" || m.kind === "tactic" ? `That move is legal, but it doesn’t make the ${challengeName?.toLowerCase()} yet.`
        : "The goal is still waiting."} This counts as practice. Restart to try a new path.</p>}
    {position.result === "draw" && <p>This race is a draw. Your practice counts. Restart to try a different path.</p>}
  </>}</div>;

  if (!isBoardMission) {
    return <section className="activity piece-activity">
      <div className="lesson-bar">
        <button className="back-action" onClick={onBack}><Icon name="back" size={16} /> {back}</button>
        <div className="lesson-bar-title"><span className="eyebrow"><Icon name="trail" size={14} /> {trail}</span><h1 tabIndex={-1} id="page-title">{m.title}</h1></div>
        <Listen text={listenText} interruptKey={speechVersion} />
      </div>
      <div className="lesson-layout">
        <div className="lesson-guide paper">
          <MeadowScene badge={titleCase(m.answer)} mood={done ? "celebrate" : "calm"} />
          <h2>{headings[m.kind]}</h2>
          <div className="guide-piece"><PieceArt piece={m.answer} /></div>
          {showIntroduction && <p>{introduction}</p>}
          <p className="instruction">{m.instruction}</p>
          <details className="rule-book"><summary>{showIntroduction ? "How this works" : "Revisit the introduction"}</summary><p>{!showIntroduction && introduction !== lessons[m.kind] && <>{introduction} </>}{lessons[m.kind]}</p></details>
          {companion}
        </div>
        <div className="play paper">
          <p className="eyebrow"><Icon name="leaf" size={16} /> Your turn</p>
          <h2>{objectives[m.kind]}</h2>
          <p className="play-note">Both colors have the same shapes. Choose either {m.answer}.</p>
          <PieceChoices mission={m} locked={!open} demonstrated={help === 2 || done} onPick={p => record(p === m.answer ? "completed" : "wrong-answer",
            () => setMessage(p === m.answer ? "" : recognitionRetry(p, pieceClues[m.answer])),
            { art: "piece", piece: m.answer, text: `You found the ${m.answer}.` })} />
          {feedbackBox}
          {pending ? <div className="retry-note" role="alert"><p>Your last action hasn’t been saved. Your board is waiting here.</p><button className="secondary" onClick={() => void submit(pending)}>Retry saving this action</button></div> : controls}
          {celebration}
        </div>
      </div>
    </section>;
  }

  const turnHeading = m.kind === "coordinate" && m.objective === "square" && vision?.mode === "parent" ? "Find the called square"
    : m.kind === "coordinate" && m.objective === "square" && (m.guided || vision) ? `Find ${m.value}`
    : challengeName ?? objectives[m.kind];

  return <section className={`activity board-activity${vision ? " vision-activity" : ""}`}>
    <div className="lesson-bar">
      <button className="back-action" onClick={onBack}><Icon name="back" size={16} /> {back}</button>
      <div className="lesson-bar-title">
        <span className="eyebrow"><Icon name="trail" size={14} /> {trail}</span>
        <h1 tabIndex={-1} id="page-title">{m.title}</h1>
      </div>
      <Listen text={listenText} interruptKey={companionPiece ? speechVersion : undefined} />
    </div>
    <div className="board-stage">
      <div className="play play-stage">
        <Board
          mission={m}
          position={position}
          selected={selected}
          marked={marked}
          demo={demo}
          done={!open}
          onSquare={chooseSquare}
          selectionPuzzle={multi}
          orientation={vision?.orientation}
          showCoordinates={vision?.showCoordinates}
          marker={vision && done ? targets[0] : undefined}
          clue={vision && help === 1 && m.kind === "coordinate" ? m.value : undefined}
          patterns={patternPaths}
          answerPaths={answerPaths}
          traceError={traceError}
          illegalMove={illegalMove}
          moveAnimation={moveAnimation}
          onMoveAnimationDone={handleMoveAnimationDone}
          replayGuide={replayGuide}
          onReplayGuide={triggerReplay}
          onReplayDone={handleReplayDone}
          onInteract={() => {
            interruptGuide();
            if (illegalMove) setIllegalMove(null);
          }}
          drawing={tracing ? {
            onChange: path => { setCompanionRetry(false); setTraceError(null); setReplayGuide(null); setSelected(path); setMessage(""); },
            onCancel: () => { interruptGuide(); setTraceError(null); setSelected([]); setMessage("Drawing cancelled. Start again at the piece, or tap the squares."); },
          } : undefined}
          dragging={draggingConfig}
        />
      </div>
      <aside className="coach-panel paper">
        {m.kind !== "movement" && <MeadowScene
          badge={vision ? "Vision" : undefined}
          mood={done ? "celebrate" : traceError || illegalMove ? "error" : "calm"}
        />}
        <div className="coach-head">
          <h2>{turnHeading}</h2>
          <p className="instruction">{m.instruction}</p>
        </div>
        {tracing && !done && <div className="selection-bar">
          <span className="ribbon-readout" aria-live="polite">{selected.length ? `Ribbon: ${selected.join(" → ")}` : "Start at the piece"}</span>
          <button className="primary" disabled={!open || selected.length < 2} onClick={checkPath}>Check path</button>
          <button className="text-action" disabled={!open} onClick={() => {
            interruptGuide(); setCompanionRetry(false); setTraceError(null); setSelected([]); setMessage("Path cleared. Try another ribbon.");
          }}>Clear path</button>
        </div>}
        {multi && !done && <div className="selection-bar">
          <span className="ribbon-readout" aria-live="polite">{selected.length ? `Marked: ${selected.join(", ")}` : "Nothing marked yet"}</span>
          <button className="primary" disabled={!selected.length || !open} onClick={() => check(selected)}>Check selection</button>
        </div>}
        {options.some(a => "pass" in a) && !done && <button className="secondary" disabled={!open} onClick={() => move({ pass: true })}>Pass turn</button>}
        {"maxMoves" in m && !done && <p className="play-note status-counter">Moves: {position.moves} of {m.maxMoves} · {position.remaining.length} {position.remaining.length === 1 ? "goal" : "goals"} left</p>}
        {m.kind === "movement" && m.piece === "king" && <p className="play-note">Empty-board pattern only. King safety comes later.</p>}
        {pending ? <div className="retry-note" role="alert"><p>Your last action hasn’t been saved. Your board is waiting here.</p><button className="secondary" onClick={() => void submit(pending)}>Retry saving this action</button></div>
          : controls}
        {feedbackBox}
        {companion}
        {celebration}
        {vision ? <div className="vision-controls">
          <OrientationPicker orientation={vision.orientation} onChange={vision.onOrient} disabled={!open} />
          <CoordinateLabelsToggle shown={vision.showCoordinates} onChange={vision.onCoordinates} disabled={!open} />
        </div> : <details className="rule-book">
          <summary>{showIntroduction ? "How this works" : "Revisit the introduction"}</summary>
          <p>{introduction !== (m.kind === "movement" ? movementRules[m.piece] : lessons[m.kind]) && <>{introduction} </>}{m.kind === "movement" ? movementRules[m.piece] : lessons[m.kind]}</p>
          <p className="board-instructions" id="board-help">{m.kind === "movement"
            ? (tracing ? "Draw from the piece through each square, or tap each square of the path. Arrow keys and Enter work too."
              : "Tap the reachable stars, or use arrow keys and Enter.")
            : m.kind === "coordinate"
              ? `${m.region.length < 64 ? "Play in the clear patch. " : ""}Tap a square, or use arrow keys and Enter.`
              : "Drag your piece, tap source then destination, or use arrow keys and Enter."}</p>
        </details>}
        {vision && <p className="board-instructions sr-only" id="board-help">Tap a square, or use arrow keys and Enter.</p>}
      </aside>
    </div>
  </section>;
}
