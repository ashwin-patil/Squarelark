import { useEffect, useId, useRef, type RefObject } from "react";
import type { Piece } from "../../engine";
import type { Orientation } from "../../game";
import { PieceArt } from "../FieldGuide";
import {
  knightHopPoint,
  lerpPoint,
  polylineLength,
  squareCenter,
  squaresToSvgPath,
  type BoardPoint,
} from "./geometry";
import type { ActiveDragState } from "./useBoardGesture";

export type TraceErrorVisual = {
  path: string[];
  badSquare: string;
  ruleCue?: string;
};

export type IllegalMoveVisual = {
  id: number;
  from: string;
  to: string;
  piece: Piece;
  ruleCue?: string;
  input: "tap" | "drag" | "keyboard";
};

export type MoveAnimation = {
  id: number;
  from: string;
  to: string;
  piece: Piece;
  fromPoint?: BoardPoint;
  captured?: Piece;
  capturedSquare?: string;
  hop?: boolean;
};

export type ReplayGuide = {
  id: number;
  path: string[];
};

function prefersReducedMotion(): boolean {
  return typeof window !== "undefined" && typeof window.matchMedia === "function"
    && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function BoardOverlay({
  orientation,
  patterns,
  answerPaths,
  drawnPath,
  traceError,
  illegalMove,
  moveAnimation,
  onMoveAnimationDone,
  replayGuide,
  onReplayDone,
  activeDrag,
  liveTipPathRef,
  liveTipDotRef,
  dragGhostRef,
}: {
  orientation: Orientation;
  patterns: string[][];
  answerPaths: string[][];
  drawnPath: string[];
  traceError?: TraceErrorVisual | null;
  illegalMove?: IllegalMoveVisual | null;
  moveAnimation?: MoveAnimation | null;
  onMoveAnimationDone?: (id: number) => void;
  replayGuide?: ReplayGuide | null;
  onReplayDone?: (id: number) => void;
  activeDrag: ActiveDragState | null;
  liveTipPathRef: RefObject<SVGPathElement | null>;
  liveTipDotRef: RefObject<SVGCircleElement | null>;
  dragGhostRef: RefObject<HTMLDivElement | null>;
}) {
  const arrowId = useId();
  const replayStrokeRef = useRef<SVGPathElement | null>(null);
  const replayBeadRef = useRef<SVGCircleElement | null>(null);
  const movingPieceRef = useRef<HTMLDivElement | null>(null);
  const illegalReturnRef = useRef<HTMLDivElement | null>(null);

  // Guided path replay animation (interrupted cleanly when replayGuide clears or changes).
  useEffect(() => {
    if (!replayGuide || replayGuide.path.length < 2) return;
    const pts = replayGuide.path.map(sq => squareCenter(sq, orientation));
    const totalLen = Math.max(1, polylineLength(pts));
    if (prefersReducedMotion()) {
      const timer = window.setTimeout(() => onReplayDone?.(replayGuide.id), 900);
      return () => window.clearTimeout(timer);
    }
    const stroke = replayStrokeRef.current;
    const bead = replayBeadRef.current;
    let raf = 0;
    let tail: number | undefined;
    const duration = Math.min(820, Math.max(460, totalLen * 2.1));
    const started = performance.now();
    if (stroke) {
      stroke.style.strokeDasharray = `${totalLen} ${totalLen}`;
      stroke.style.strokeDashoffset = `${totalLen}`;
    }
    const tick = (now: number) => {
      const raw = Math.min(1, (now - started) / duration);
      const eased = 1 - Math.pow(1 - raw, 3);
      if (stroke) {
        stroke.style.strokeDashoffset = `${totalLen * (1 - eased)}`;
      }
      if (bead) {
        const targetDist = totalLen * eased;
        let walked = 0;
        let pos = pts[0];
        for (let i = 1; i < pts.length; i++) {
          const seg = Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
          if (walked + seg >= targetDist || i === pts.length - 1) {
            const segT = seg > 0 ? Math.min(1, Math.max(0, (targetDist - walked) / seg)) : 1;
            pos = lerpPoint(pts[i - 1], pts[i], segT);
            break;
          }
          walked += seg;
        }
        bead.setAttribute("cx", String(pos.x));
        bead.setAttribute("cy", String(pos.y));
        bead.style.opacity = raw < 1 ? "1" : "0";
      }
      if (raw < 1) {
        raf = requestAnimationFrame(tick);
      } else {
        tail = window.setTimeout(() => onReplayDone?.(replayGuide.id), 260);
      }
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(tail);
    };
  }, [replayGuide, orientation, onReplayDone]);

  // Accepted piece move animation (glide or knight hop arc; skipped under reduced motion).
  useEffect(() => {
    if (!moveAnimation) return;
    if (prefersReducedMotion()) {
      onMoveAnimationDone?.(moveAnimation.id);
      return;
    }
    const el = movingPieceRef.current;
    if (!el) {
      onMoveAnimationDone?.(moveAnimation.id);
      return;
    }
    const fromPt = moveAnimation.fromPoint ?? squareCenter(moveAnimation.from, orientation);
    const toPt = squareCenter(moveAnimation.to, orientation);
    const dist = Math.hypot(toPt.x - fromPt.x, toPt.y - fromPt.y);
    const isSettle = Boolean(moveAnimation.fromPoint);
    const duration = isSettle ? 140 : moveAnimation.hop ? 300 : Math.min(280, Math.max(170, dist * 0.55));
    const started = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      const raw = Math.min(1, (now - started) / duration);
      const eased = 1 - Math.pow(1 - raw, 3);
      const pos = moveAnimation.hop && !isSettle ? knightHopPoint(fromPt, toPt, eased) : lerpPoint(fromPt, toPt, eased);
      const scale = isSettle ? 1 + (1 - eased) * 0.08 : moveAnimation.hop ? 1 + Math.sin(Math.PI * eased) * 0.14 : 1 + Math.sin(Math.PI * eased) * 0.06;
      el.style.left = `${(pos.x / 800) * 100}%`;
      el.style.top = `${(pos.y / 800) * 100}%`;
      el.style.transform = `translate(-50%, -50%) scale(${scale.toFixed(3)})`;
      if (raw < 1) {
        raf = requestAnimationFrame(tick);
      } else {
        onMoveAnimationDone?.(moveAnimation.id);
      }
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [moveAnimation, orientation, onMoveAnimationDone]);

  // Illegal drag gentle return animation from attempted square back to origin.
  useEffect(() => {
    if (!illegalMove || illegalMove.input !== "drag" || prefersReducedMotion()) return;
    const el = illegalReturnRef.current;
    if (!el) return;
    const startPt = squareCenter(illegalMove.to, orientation);
    const endPt = squareCenter(illegalMove.from, orientation);
    const duration = 220;
    const started = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      const raw = Math.min(1, (now - started) / duration);
      const eased = 1 - Math.pow(1 - raw, 3);
      const pos = lerpPoint(startPt, endPt, eased);
      el.style.left = `${(pos.x / 800) * 100}%`;
      el.style.top = `${(pos.y / 800) * 100}%`;
      el.style.opacity = raw < 1 ? "0.92" : "0";
      if (raw < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [illegalMove, orientation]);

  const primaryAnswerKey = answerPaths[0]?.join("-") ?? "";
  const hasPrimaryAnswer = answerPaths.length > 0;
  const drawnIsError = Boolean(traceError && traceError.path.length >= 2);
  const badPoint = traceError ? squareCenter(traceError.badSquare, orientation)
    : illegalMove ? squareCenter(illegalMove.to, orientation) : null;
  const capturedPoint = moveAnimation?.captured && moveAnimation.capturedSquare
    ? squareCenter(moveAnimation.capturedSquare, orientation) : null;

  return <>
    <svg className="board-arrows" viewBox="0 0 800 800" aria-hidden="true" focusable="false">
      <defs>
        <marker id={`${arrowId}-pattern`} viewBox="0 0 12 12" refX="9" refY="6" markerWidth="6.5" markerHeight="6.5" orient="auto">
          <path d="M1.5 1.8 L10.5 6 L1.5 10.2 Z" fill="#c78a1e" />
        </marker>
        <marker id={`${arrowId}-pattern-muted`} viewBox="0 0 12 12" refX="9" refY="6" markerWidth="5.8" markerHeight="5.8" orient="auto">
          <path d="M1.5 1.8 L10.5 6 L1.5 10.2 Z" fill="#c78a1e" opacity="0.55" />
        </marker>
        <marker id={`${arrowId}-answer`} viewBox="0 0 12 12" refX="9" refY="6" markerWidth="6.8" markerHeight="6.8" orient="auto">
          <path d="M1.5 1.8 L10.5 6 L1.5 10.2 Z" fill="#d98916" />
        </marker>
        <marker id={`${arrowId}-drawn`} viewBox="0 0 12 12" refX="9" refY="6" markerWidth="6.2" markerHeight="6.2" orient="auto">
          <path d="M1.5 1.8 L10.5 6 L1.5 10.2 Z" fill="#174f84" />
        </marker>
        <marker id={`${arrowId}-error`} viewBox="0 0 12 12" refX="9" refY="6" markerWidth="6.2" markerHeight="6.2" orient="auto">
          <path d="M1.5 1.8 L10.5 6 L1.5 10.2 Z" fill="#bf3b2b" />
        </marker>
      </defs>

      {patterns.map((path, index) => {
        const key = path.join("-");
        const isPrimary = hasPrimaryAnswer ? key === primaryAnswerKey : index === 0;
        const d = squaresToSvgPath(path, orientation, 26, 18);
        return <path
          key={`pattern-${index}-${key}`}
          data-testid="pattern-arrow"
          className={`pattern-arrow${isPrimary ? " primary-guide" : " alt-guide"}`}
          d={d}
          markerEnd={`url(#${arrowId}-${isPrimary ? "pattern" : "pattern-muted"})`}
        />;
      })}

      {answerPaths.map((path, index) => {
        const d = squaresToSvgPath(path, orientation, 26, 16);
        return <g key={`answer-${index}-${path.join("-")}`}>
          <path className="answer-arrow-halo" d={d} />
          <path data-testid="answer-arrow" className="answer-arrow" d={d} markerEnd={`url(#${arrowId}-answer)`} />
        </g>;
      })}

      {replayGuide && replayGuide.path.length >= 2 && <g className="replay-guide" data-testid="replay-guide">
        <path
          ref={replayStrokeRef}
          className="replay-arrow"
          d={squaresToSvgPath(replayGuide.path, orientation, 18, 12)}
        />
        <circle ref={replayBeadRef} className="replay-bead" r="11" cx={squareCenter(replayGuide.path[0], orientation).x} cy={squareCenter(replayGuide.path[0], orientation).y} />
      </g>}

      {drawnPath.length >= 2 && !drawnIsError && <g className="drawn-group">
        <path className="drawn-path-halo" d={squaresToSvgPath(drawnPath, orientation, 14, 0)} />
        <path
          data-testid="drawn-path"
          className="drawn-path"
          d={squaresToSvgPath(drawnPath, orientation, 14, 0)}
          markerEnd={`url(#${arrowId}-drawn)`}
        />
        {drawnPath.slice(0, -1).map((sq, i) => {
          const pt = squareCenter(sq, orientation);
          return <circle key={`dot-${i}-${sq}`} className="drawn-node" cx={pt.x} cy={pt.y} r={i === 0 ? 10 : 7} />;
        })}
      </g>}

      {drawnIsError && traceError && <g className="error-trace-group" data-testid="invalid-trace-visual">
        <path
          data-testid="drawn-path"
          className="error-path"
          d={squaresToSvgPath(traceError.path, orientation, 14, 0)}
          markerEnd={`url(#${arrowId}-error)`}
        />
        {traceError.path.map((sq, i) => {
          const pt = squareCenter(sq, orientation);
          return <circle key={`err-dot-${i}-${sq}`} className="error-node" cx={pt.x} cy={pt.y} r={sq === traceError.badSquare ? 11 : 6} />;
        })}
      </g>}

      {illegalMove && <g className="illegal-move-group" data-testid="illegal-move-visual">
        <path
          className="error-path"
          d={squaresToSvgPath([illegalMove.from, illegalMove.to], orientation, 24, 18)}
          markerEnd={`url(#${arrowId}-error)`}
        />
      </g>}

      {badPoint && <g className="error-badge" transform={`translate(${badPoint.x} ${badPoint.y})`} data-testid="error-marker">
        <circle r="21" fill="#bf3b2b" stroke="#fffdf5" strokeWidth="4" />
        <path d="M-8 -8 L8 8 M8 -8 L-8 8" stroke="#fffdf5" strokeWidth="4.5" strokeLinecap="round" />
      </g>}

      {/* Live pointer ink tip updated imperatively via rAF */}
      <path ref={liveTipPathRef} className="live-tip-path" d="" style={{ opacity: 0 }} />
      <circle ref={liveTipDotRef} className="live-tip-dot" r="10" cx="0" cy="0" style={{ opacity: 0 }} />
    </svg>

    {/* Captured piece fade-out layer */}
    {capturedPoint && moveAnimation?.captured && <div
      key={`cap-${moveAnimation.id}`}
      className={`board-piece-fx captured-fade color-${moveAnimation.captured.color}`}
      style={{ left: `${(capturedPoint.x / 800) * 100}%`, top: `${(capturedPoint.y / 800) * 100}%` }}
      aria-hidden="true"
    >
      <PieceArt piece={moveAnimation.captured.type} />
    </div>}

    {/* Accepted moving piece glide / knight hop */}
    {moveAnimation && <div
      ref={movingPieceRef}
      key={`move-${moveAnimation.id}`}
      className={`board-piece-fx moving-piece color-${moveAnimation.piece.color}`}
      style={{
        left: `${((moveAnimation.fromPoint ?? squareCenter(moveAnimation.from, orientation)).x / 800) * 100}%`,
        top: `${((moveAnimation.fromPoint ?? squareCenter(moveAnimation.from, orientation)).y / 800) * 100}%`,
      }}
      aria-hidden="true"
    >
      <PieceArt piece={moveAnimation.piece.type} />
    </div>}

    {/* Illegal drag gentle return ghost */}
    {illegalMove && illegalMove.input === "drag" && <div
      ref={illegalReturnRef}
      key={`ret-${illegalMove.id}`}
      className={`board-piece-fx returning-piece color-${illegalMove.piece.color}`}
      style={{
        left: `${(squareCenter(illegalMove.to, orientation).x / 800) * 100}%`,
        top: `${(squareCenter(illegalMove.to, orientation).y / 800) * 100}%`,
      }}
      aria-hidden="true"
    >
      <PieceArt piece={illegalMove.piece.type} />
    </div>}

    {/* Live dragged piece ghost positioned via rAF */}
    <div
      ref={dragGhostRef}
      className={`board-piece-fx drag-ghost${activeDrag ? ` color-${activeDrag.piece.color}` : ""}`}
      style={{ opacity: 0 }}
      aria-hidden="true"
    >
      {activeDrag && <PieceArt piece={activeDrag.piece.type} />}
    </div>

    {/* Visual rule-cue pill for invalid trace or illegal move */}
    {(traceError?.ruleCue || illegalMove?.ruleCue) && <div className="board-rule-pill" role="presentation" data-testid="board-error-cue">
      <span className="pill-x" aria-hidden="true">×</span>
      <span>{traceError?.ruleCue ?? illegalMove?.ruleCue}</span>
    </div>}
  </>;
}
