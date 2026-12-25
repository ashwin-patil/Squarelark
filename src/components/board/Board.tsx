import { useCallback, useRef, useState, type KeyboardEvent } from "react";
import { type Action, type Mission, type Position } from "../../engine";
import { boardSquares, isDark, squares, type Orientation } from "../../game";
import type { MoveCues } from "../../guidedMoveCues";
import type { BoardAnswer } from "../../moveFeedback";
import { Icon, PieceArt, titleCase } from "../FieldGuide";
import { findGuidePathForSquare } from "./geometry";
import {
  BoardOverlay,
  type IllegalMoveVisual,
  type MoveAnimation,
  type ReplayGuide,
  type TraceErrorVisual,
} from "./BoardOverlay";
import { useBoardGesture, type DraggingCallbacks, type DrawingCallbacks } from "./useBoardGesture";

export type { IllegalMoveVisual, MoveAnimation, ReplayGuide, TraceErrorVisual } from "./BoardOverlay";
export type { DraggingCallbacks, DrawingCallbacks } from "./useBoardGesture";

export function AnswerMark({ status }: { status: BoardAnswer["status"] }) {
  return <span className="answer-mark" data-answer={status} data-testid={status === "wrong" ? "error-marker" : undefined} aria-hidden="true">
    <svg viewBox="0 0 20 20" focusable="false">
      <path d={status === "correct" ? "M4 10l4 4 8-9" : "M5 5l10 10M15 5L5 15"}
        fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  </span>;
}

export function Board({
  mission,
  position,
  selected,
  marked,
  demo,
  done,
  onSquare,
  orientation,
  marker,
  answer,
  clue,
  showCoordinates = true,
  selectionPuzzle,
  drawing,
  dragging,
  patterns = [],
  answerPaths = [],
  traceError,
  attackedSquare,
  lastMove,
  illegalMove,
  moveAnimation,
  onMoveAnimationDone,
  replayGuide,
  onReplayGuide,
  onReplayDone,
  onInteract,
}: {
  mission: Mission | { kind: "league"; cues?: MoveCues };
  position: Position;
  selected: string[];
  marked: string[];
  demo?: Action;
  done: boolean;
  onSquare: (square: string) => void;
  orientation?: Orientation;
  marker?: string;
  answer?: BoardAnswer;
  clue?: string;
  showCoordinates?: boolean;
  selectionPuzzle: boolean;
  drawing?: DrawingCallbacks;
  dragging?: DraggingCallbacks;
  patterns?: string[][];
  answerPaths?: string[][];
  traceError?: TraceErrorVisual | null;
  attackedSquare?: string;
  lastMove?: { from: string; to: string };
  illegalMove?: IllegalMoveVisual | null;
  moveAnimation?: MoveAnimation | null;
  onMoveAnimationDone?: (id: number) => void;
  replayGuide?: ReplayGuide | null;
  onReplayGuide?: (path: string[]) => void;
  onReplayDone?: (id: number) => void;
  onInteract?: () => void;
}) {
  const effectiveOrientation: Orientation = orientation ?? "white";
  const cues = mission.kind === "league" && !done ? mission.cues : undefined;
  const errorSquare = illegalMove?.to ?? attackedSquare;
  const ruleCue = traceError?.ruleCue ?? illegalMove?.ruleCue;
  const order = boardSquares(effectiveOrientation);
  const [focusSquare, setFocusSquare] = useState(
    orientation ? "" : position.actor || (mission.kind === "coordinate" ? mission.region[0] : squares[0]),
  );
  const boardRef = useRef<HTMLDivElement | null>(null);
  const nodes = useRef(new Map<string, HTMLButtonElement>());
  const liveTipPathRef = useRef<SVGPathElement | null>(null);
  const liveTipDotRef = useRef<SVGCircleElement | null>(null);
  const dragGhostRef = useRef<HTMLDivElement | null>(null);

  const focusSquareNode = useCallback((sq: string) => {
    nodes.current.get(sq)?.focus({ preventScroll: true });
  }, []);

  const { activeDrag, handlers, consumeSuppressedClick } = useBoardGesture({
    boardRef,
    orientation: effectiveOrientation,
    actorSquare: position.actor,
    done,
    drawing,
    dragging,
    onInteract,
    focusSquareNode,
    liveTipPathRef,
    liveTipDotRef,
    dragGhostRef,
  });

  function moveFocus(e: KeyboardEvent<HTMLButtonElement>, square: string) {
    onInteract?.();
    const i = order.indexOf(square);
    const row = Math.floor(i / 8);
    const col = i % 8;
    const next: Record<string, number> = {
      ArrowLeft: row * 8 + Math.max(col - 1, 0),
      ArrowRight: row * 8 + Math.min(col + 1, 7),
      ArrowUp: Math.max(row - 1, 0) * 8 + col,
      ArrowDown: Math.min(row + 1, 7) * 8 + col,
      Home: row * 8,
      End: row * 8 + 7,
    };
    if (Object.hasOwn(next, e.key)) {
      e.preventDefault();
      nodes.current.get(order[next[e.key]])?.focus();
    }
  }

  function handleSquareClick(square: string, detail: number, outside: boolean) {
    if (detail && consumeSuppressedClick()) return;
    if (done || outside) return;
    if (drawing && selected.length === 0 && onReplayGuide) {
      const guide = findGuidePathForSquare(square, position.actor, answerPaths, patterns);
      if (guide) {
        onReplayGuide(guide);
        return;
      }
    }
    onInteract?.();
    onSquare(square);
  }

  const dots: string[] = [];
  if ((mission.kind === "knight" || mission.kind === "fork") && demo && "from" in demo) {
    const i = squares.indexOf(demo.from);
    const j = squares.indexOf(demo.to);
    const dx = (j % 8) - (i % 8);
    const dy = Math.floor(j / 8) - Math.floor(i / 8);
    const delta = Math.abs(dx) === 2 ? Math.sign(dx) : Math.sign(dy) * 8;
    dots.push(squares[i + delta], squares[i + 2 * delta]);
  }

  return <div className="board-wrap">
    <div className="board-frame">
      <div
        ref={boardRef}
        className={`board${drawing ? " trace-board" : ""}${dragging ? " draggable-board" : ""}${activeDrag ? " is-dragging" : ""}`}
        role="group"
        aria-label={orientation ? `Chessboard, ${titleCase(orientation)}-facing` : "Chessboard"}
        aria-describedby="board-help"
        {...handlers}
      >
        {order.map((s, i) => {
          const piece = position.pieces.find(p => p.square === s);
          const outside = mission.kind === "coordinate" && !mission.region.includes(s);
          const target = marked.includes(s);
          const chosen = selected.includes(s);
          const destination = cues?.destinations.get(s);
          const takenPawn = cues?.enPassant?.pawn === s;
          const shape = takenPawn || destination === "capture" ? "ring" : destination ? "dot" : undefined;
          const verdict = answer?.squares.includes(s) ? answer.status : undefined;
          const previous = lastMove?.from === s ? "from" : lastMove?.to === s ? "to" : undefined;
          const fileClue = showCoordinates && i >= 56 && clue?.[0] === s[0];
          const rankClue = showCoordinates && i % 8 === 0 && clue?.[1] === s[1];
          const isDragOrigin = activeDrag?.from === s;
          const isDragHover = Boolean(activeDrag && activeDrag.hoverSquare === s && activeDrag.from !== s);
          const isHoverCapture = isDragHover && Boolean(piece || target || position.remaining.includes(s));
          const isAnimatingLanding = Boolean(moveAnimation && moveAnimation.to === s);
          const label = [
            s,
            isDark(s) ? "dark square" : "light square",
            piece && `${piece.color} ${piece.type}`,
            outside && "outside the patch",
            target && "highlighted goal",
            attackedSquare === s && "attacked square",
            previous && `last move ${previous}`,
            chosen && "selected",
            destination === "move" && "possible move",
            destination === "capture" && "possible capture",
            destination === "en passant" && `capture en passant on ${s}, taking the pawn on ${cues?.enPassant?.pawn}`,
            takenPawn && `can be taken en passant by landing on ${cues?.enPassant?.to}`,
            fileClue && "highlighted file label",
            rankClue && "highlighted rank label",
            marker === s && "marker placed",
            verdict === "correct" && "correct answer",
            verdict === "wrong" && "try again",
            drawing && chosen && `ribbon step ${selected.indexOf(s)}`,
          ].filter(Boolean).join(", ");

          return <button
            type="button"
            key={s}
            ref={node => { if (node) nodes.current.set(s, node); else nodes.current.delete(s); }}
            data-testid={`square-${s}`}
            data-square={s}
            data-last-move={previous}
            aria-label={label}
            aria-disabled={done || outside || undefined}
            aria-pressed={selectionPuzzle && !outside ? chosen : undefined}
            tabIndex={(focusSquare || order[0]) === s ? 0 : -1}
            className={[
              "square",
              isDark(s) ? "dark" : "light",
              chosen && "selected",
              target && "target",
              piece?.color === "black" && "black-piece",
              outside && "outside",
              isDragOrigin && "drag-origin",
              isDragHover && (mission.kind === "league" ? "drag-hover-square" : isHoverCapture ? "drag-hover-capture" : "drag-hover-empty"),
              errorSquare === s && "error-square",
            ].filter(Boolean).join(" ")}
            onFocus={() => setFocusSquare(s)}
            onKeyDown={e => moveFocus(e, s)}
            onClick={e => handleSquareClick(s, e.detail, outside)}
          >
            {showCoordinates && i % 8 === 0 && <span className={`rank${rankClue ? " axis-clue" : ""}`} aria-hidden="true">{s[1]}</span>}
            {showCoordinates && i >= 56 && <span className={`file${fileClue ? " axis-clue" : ""}`} aria-hidden="true">{s[0]}</span>}
            {shape && <span data-move-cue={shape} aria-hidden="true" />}
            {piece
              ? <span className={`piece-slot${isDragOrigin ? " ghosted" : ""}${isAnimatingLanding ? " landing-hidden" : ""}`}><PieceArt piece={piece.type} /></span>
              : target
                ? <span className="square-star"><Icon name="spark" size={24} /></span>
                : null}
            {dots.includes(s) && <span className="demo-dot" />}
            {verdict ? <AnswerMark status={verdict} />
              : drawing && chosen && selected.indexOf(s) > 0 && <span className="trace-step" aria-hidden="true">{selected.indexOf(s)}</span>}
          </button>;
        })}

        <BoardOverlay
          orientation={effectiveOrientation}
          patterns={patterns}
          answerPaths={answerPaths}
          drawnPath={drawing ? selected : []}
          traceError={traceError}
          errorSquare={errorSquare}
          illegalMove={illegalMove}
          moveAnimation={moveAnimation}
          onMoveAnimationDone={onMoveAnimationDone}
          replayGuide={replayGuide}
          onReplayDone={onReplayDone}
          activeDrag={activeDrag}
          liveTipPathRef={liveTipPathRef}
          liveTipDotRef={liveTipDotRef}
          dragGhostRef={dragGhostRef}
        />
      </div>
    </div>
    {ruleCue && <div className="board-rule-pill" role="presentation" data-testid="board-error-cue">{ruleCue}</div>}
  </div>;
}
