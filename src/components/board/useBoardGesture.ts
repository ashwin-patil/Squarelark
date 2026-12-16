import { useCallback, useEffect, useRef, useState, type PointerEvent, type RefObject } from "react";
import type { Piece } from "../../engine";
import type { Orientation } from "../../game";
import {
  cellPointToSquare,
  cellToSvgPoint,
  clientToCellPoint,
  sampleTraceSegment,
  squareCenter,
  type BoardPoint,
  type BoardRect,
} from "./geometry";

export type DrawingCallbacks = {
  onChange: (path: string[]) => void;
  onCancel: () => void;
};

export type DraggingCallbacks = {
  pieceAt: (square: string) => Piece | undefined;
  canDrag: (square: string) => boolean;
  onDrop: (from: string, to: string, dropPoint: BoardPoint) => void;
  onSelectStart?: (square: string) => void;
};

export type ActiveDragState = {
  from: string;
  piece: Piece;
  hoverSquare: string | null;
  isTouch: boolean;
};

type TraceGesture = {
  kind: "trace";
  id: number;
  cell: BoardPoint;
  clientX: number;
  clientY: number;
  path: string[];
  moved: boolean;
};

type DragGesture = {
  kind: "drag";
  id: number;
  from: string;
  piece: Piece;
  startClientX: number;
  startClientY: number;
  cell: BoardPoint;
  isTouch: boolean;
  moved: boolean;
  hoverSquare: string | null;
};

type ActiveGesture = TraceGesture | DragGesture;

function innerBoardRect(board: HTMLDivElement): BoardRect {
  const rect = board.getBoundingClientRect();
  return {
    left: rect.left + board.clientLeft,
    top: rect.top + board.clientTop,
    width: board.clientWidth,
    height: board.clientHeight,
  };
}

export function useBoardGesture({
  boardRef,
  orientation,
  actorSquare,
  done,
  drawing,
  dragging,
  onInteract,
  focusSquareNode,
  liveTipPathRef,
  liveTipDotRef,
  dragGhostRef,
}: {
  boardRef: RefObject<HTMLDivElement | null>;
  orientation: Orientation;
  actorSquare: string;
  done: boolean;
  drawing?: DrawingCallbacks;
  dragging?: DraggingCallbacks;
  onInteract?: () => void;
  focusSquareNode: (square: string) => void;
  liveTipPathRef: RefObject<SVGPathElement | null>;
  liveTipDotRef: RefObject<SVGCircleElement | null>;
  dragGhostRef: RefObject<HTMLDivElement | null>;
}) {
  const gesture = useRef<ActiveGesture | null>(null);
  const suppressClick = useRef(false);
  const rafId = useRef<number | null>(null);
  const pendingTip = useRef<{ anchor: BoardPoint; tip: BoardPoint } | null>(null);
  const pendingGhost = useRef<{ svgPoint: BoardPoint; isTouch: boolean } | null>(null);
  const drawingRef = useRef(drawing);
  useEffect(() => {
    drawingRef.current = drawing;
  }, [drawing]);
  const [activeDrag, setActiveDrag] = useState<ActiveDragState | null>(null);

  const clearVisualRefs = useCallback(() => {
    if (rafId.current !== null) {
      cancelAnimationFrame(rafId.current);
      rafId.current = null;
    }
    pendingTip.current = null;
    pendingGhost.current = null;
    if (liveTipPathRef.current) {
      liveTipPathRef.current.setAttribute("d", "");
      liveTipPathRef.current.style.opacity = "0";
    }
    if (liveTipDotRef.current) {
      liveTipDotRef.current.style.opacity = "0";
    }
    if (dragGhostRef.current) {
      dragGhostRef.current.style.opacity = "0";
    }
  }, [dragGhostRef, liveTipDotRef, liveTipPathRef]);

  const flushVisualFrame = useCallback(() => {
    rafId.current = null;
    const tip = pendingTip.current;
    if (tip && liveTipPathRef.current && liveTipDotRef.current) {
      const ax = Math.round(tip.anchor.x * 10) / 10;
      const ay = Math.round(tip.anchor.y * 10) / 10;
      const tx = Math.round(tip.tip.x * 10) / 10;
      const ty = Math.round(tip.tip.y * 10) / 10;
      liveTipPathRef.current.setAttribute("d", `M${ax} ${ay} L${tx} ${ty}`);
      liveTipPathRef.current.style.opacity = "1";
      liveTipDotRef.current.setAttribute("cx", String(tx));
      liveTipDotRef.current.setAttribute("cy", String(ty));
      liveTipDotRef.current.style.opacity = "1";
    }
    const ghost = pendingGhost.current;
    if (ghost && dragGhostRef.current) {
      const lift = ghost.isTouch ? 52 : 12;
      const xPct = (ghost.svgPoint.x / 800) * 100;
      const yPct = ((ghost.svgPoint.y - lift) / 800) * 100;
      dragGhostRef.current.style.left = `${xPct}%`;
      dragGhostRef.current.style.top = `${yPct}%`;
      dragGhostRef.current.style.opacity = "1";
    }
  }, [dragGhostRef, liveTipDotRef, liveTipPathRef]);

  const scheduleVisualFrame = useCallback(() => {
    if (rafId.current === null) {
      rafId.current = requestAnimationFrame(flushVisualFrame);
    }
  }, [flushVisualFrame]);

  const cancelActive = useCallback((notifyTraceCancel: boolean) => {
    const active = gesture.current;
    if (!active) return;
    gesture.current = null;
    clearVisualRefs();
    if (active.kind === "trace") {
      suppressClick.current = true;
      if (notifyTraceCancel) drawingRef.current?.onCancel();
    } else {
      if (active.moved) suppressClick.current = true;
      setActiveDrag(null);
    }
    const board = boardRef.current;
    if (board && board.hasPointerCapture(active.id)) {
      try { board.releasePointerCapture(active.id); } catch { /* ignore already released */ }
    }
  }, [boardRef, clearVisualRefs]);

  useEffect(() => {
    if (done) cancelActive(false);
  }, [done, cancelActive]);

  useEffect(() => {
    const handleCancelWindow = () => cancelActive(true);
    const handleKey = (e: globalThis.KeyboardEvent) => {
      if (e.key === "Escape") cancelActive(true);
    };
    window.addEventListener("blur", handleCancelWindow);
    window.addEventListener("orientationchange", handleCancelWindow);
    window.addEventListener("keydown", handleKey);
    return () => {
      window.removeEventListener("blur", handleCancelWindow);
      window.removeEventListener("orientationchange", handleCancelWindow);
      window.removeEventListener("keydown", handleKey);
      clearVisualRefs();
    };
  }, [cancelActive, clearVisualRefs]);

  function onPointerDown(e: PointerEvent<HTMLDivElement>) {
    suppressClick.current = false;
    if (done) return;
    if (gesture.current && (!e.isPrimary || e.pointerId !== gesture.current.id)) {
      cancelActive(true);
      return;
    }
    if (!e.isPrimary || e.button !== 0 || !(e.target instanceof Element)) return;
    const square = e.target.closest<HTMLButtonElement>("[data-square]")?.dataset.square;
    if (!square) return;

    if (drawing && square === actorSquare) {
      onInteract?.();
      e.preventDefault();
      focusSquareNode(square);
      const board = e.currentTarget;
      const cell = clientToCellPoint(e.clientX, e.clientY, innerBoardRect(board));
      if (!cell) return;
      gesture.current = {
        kind: "trace",
        id: e.pointerId,
        cell,
        clientX: e.clientX,
        clientY: e.clientY,
        path: [square],
        moved: false,
      };
      drawing.onChange([square]);
      board.setPointerCapture(e.pointerId);
      return;
    }

    if (dragging && dragging.canDrag(square)) {
      const piece = dragging.pieceAt(square);
      if (!piece) return;
      const board = e.currentTarget;
      const cell = clientToCellPoint(e.clientX, e.clientY, innerBoardRect(board));
      if (!cell) return;
      onInteract?.();
      gesture.current = {
        kind: "drag",
        id: e.pointerId,
        from: square,
        piece,
        startClientX: e.clientX,
        startClientY: e.clientY,
        cell,
        isTouch: e.pointerType === "touch",
        moved: false,
        hoverSquare: square,
      };
    }
  }

  function onPointerMove(e: PointerEvent<HTMLDivElement>) {
    const active = gesture.current;
    if (!active || active.id !== e.pointerId || done) return;
    const board = e.currentTarget;

    if (active.kind === "trace") {
      if (!drawing) return;
      const distance = Math.hypot(e.clientX - active.clientX, e.clientY - active.clientY);
      if (distance === 0 || (!active.moved && distance <= 4)) return;
      const cell = clientToCellPoint(e.clientX, e.clientY, innerBoardRect(board));
      if (!cell) {
        cancelActive(true);
        return;
      }
      active.moved = true;
      // Sample in board space so status-text reflow or scroll never shifts the preceding point.
      const sampled = sampleTraceSegment(active.path, active.cell, cell, orientation);
      active.cell = cell;
      active.clientX = e.clientX;
      active.clientY = e.clientY;
      if (sampled.changed) {
        active.path = sampled.path;
        drawing.onChange([...active.path]);
      }
      const lastSquare = active.path[active.path.length - 1];
      pendingTip.current = {
        anchor: squareCenter(lastSquare, orientation),
        tip: cellToSvgPoint(cell),
      };
      scheduleVisualFrame();
      return;
    }

    if (active.kind === "drag") {
      if (!dragging) return;
      const distance = Math.hypot(e.clientX - active.startClientX, e.clientY - active.startClientY);
      if (!active.moved && distance <= 6) return;
      const rect = innerBoardRect(board);
      const cell = clientToCellPoint(e.clientX, e.clientY, rect);
      if (!active.moved) {
        active.moved = true;
        dragging.onSelectStart?.(active.from);
        if (!board.hasPointerCapture(e.pointerId)) {
          try { board.setPointerCapture(e.pointerId); } catch { /* ignore */ }
        }
        setActiveDrag({
          from: active.from,
          piece: active.piece,
          hoverSquare: active.from,
          isTouch: active.isTouch,
        });
      }
      const clampedX = Math.max(0.05, Math.min(7.95, ((e.clientX - rect.left) / rect.width) * 8));
      const clampedY = Math.max(0.05, Math.min(7.95, ((e.clientY - rect.top) / rect.height) * 8));
      active.cell = cell ?? { x: clampedX, y: clampedY };
      const nextHover = cell ? cellPointToSquare(cell, orientation) : null;
      if (nextHover !== active.hoverSquare) {
        active.hoverSquare = nextHover;
        setActiveDrag(prev => (prev ? { ...prev, hoverSquare: nextHover } : null));
      }
      pendingGhost.current = {
        svgPoint: cellToSvgPoint({ x: clampedX, y: clampedY }),
        isTouch: active.isTouch,
      };
      scheduleVisualFrame();
    }
  }

  function onPointerUp(e: PointerEvent<HTMLDivElement>) {
    const active = gesture.current;
    if (!active || active.id !== e.pointerId) return;
    const board = e.currentTarget;

    if (active.kind === "trace") {
      onPointerMove(e);
      clearVisualRefs();
      suppressClick.current = true;
      gesture.current = null;
      if (board.hasPointerCapture(e.pointerId)) {
        try { board.releasePointerCapture(e.pointerId); } catch { /* ignore */ }
      }
      return;
    }

    if (active.kind === "drag") {
      const moved = active.moved;
      const from = active.from;
      const cell = clientToCellPoint(e.clientX, e.clientY, innerBoardRect(board));
      clearVisualRefs();
      gesture.current = null;
      setActiveDrag(null);
      if (board.hasPointerCapture(e.pointerId)) {
        try { board.releasePointerCapture(e.pointerId); } catch { /* ignore */ }
      }
      if (!moved) {
        // Let the native button click handle a stationary tap.
        return;
      }
      suppressClick.current = true;
      const target = cell ? cellPointToSquare(cell, orientation) : null;
      if (target && target !== from && dragging) {
        dragging.onDrop(from, target, cellToSvgPoint(cell!));
      }
    }
  }

  function onPointerCancel(e: PointerEvent<HTMLDivElement>) {
    if (gesture.current?.id === e.pointerId) {
      cancelActive(true);
    }
  }

  function onLostPointerCapture(e: PointerEvent<HTMLDivElement>) {
    if (gesture.current?.id === e.pointerId) {
      cancelActive(true);
    }
  }

  function consumeSuppressedClick(): boolean {
    if (!suppressClick.current) return false;
    suppressClick.current = false;
    return true;
  }

  return {
    activeDrag,
    handlers: {
      onPointerDown,
      onPointerMove,
      onPointerUp,
      onPointerCancel,
      onLostPointerCapture,
    },
    cancelActive,
    consumeSuppressedClick,
  };
}
