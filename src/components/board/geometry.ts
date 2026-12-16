import type { Piece } from "../../engine";
import { boardSquares, type Orientation } from "../../game";

export type BoardPoint = { x: number; y: number };
export type BoardRect = { left: number; top: number; width: number; height: number };

export type TraceMistake = {
  badIndex: number;
  badSquare: string;
  ruleCue: string;
  message: string;
};

export const pieceRuleCues: Record<Piece["type"], string> = {
  knight: "Knight moves 2 straight, then 1 sideways in an L",
  rook: "Rook moves in a straight row or column",
  bishop: "Bishop stays on one diagonal",
  queen: "Queen moves straight or diagonally",
  king: "King steps 1 square in any direction",
  pawn: "Pawn moves forward (captures diagonally)",
};

export const pieceTraceMessages: Record<Piece["type"], string> = {
  knight: "That ribbon does not fit — a knight goes two squares straight, then turns one square in an L.",
  rook: "That ribbon does not fit — a rook moves in a straight row or column.",
  bishop: "That ribbon does not fit — a bishop stays on one diagonal line.",
  queen: "That ribbon does not fit — a queen moves in one straight row, column, or diagonal.",
  king: "That ribbon does not fit — a king takes just one step in any direction.",
  pawn: "That ribbon does not fit — a pawn steps straight forward along its file.",
};

/**
 * Converts client pointer coordinates into 0..8 board-cell space.
 * Returns null when the pointer is outside the inner board box.
 */
export function clientToCellPoint(clientX: number, clientY: number, rect: BoardRect): BoardPoint | null {
  if (rect.width <= 0 || rect.height <= 0) return null;
  if (clientX < rect.left || clientY < rect.top || clientX >= rect.left + rect.width || clientY >= rect.top + rect.height) {
    return null;
  }
  return {
    x: ((clientX - rect.left) / rect.width) * 8,
    y: ((clientY - rect.top) / rect.height) * 8,
  };
}

/** Converts 0..8 cell coordinates into 0..800 SVG board coordinates. */
export function cellToSvgPoint(point: BoardPoint): BoardPoint {
  return { x: point.x * 100, y: point.y * 100 };
}

/** Maps a 0..8 cell coordinate to its algebraic square under the given orientation. */
export function cellPointToSquare(point: BoardPoint, orientation: Orientation = "white"): string | null {
  if (point.x < 0 || point.y < 0 || point.x >= 8 || point.y >= 8) return null;
  const col = Math.min(7, Math.floor(point.x));
  const row = Math.min(7, Math.floor(point.y));
  const order = boardSquares(orientation);
  return order[row * 8 + col] ?? null;
}

/** Returns the center of a square in 0..800 SVG board coordinates. */
export function squareCenter(square: string, orientation: Orientation = "white"): BoardPoint {
  const order = boardSquares(orientation);
  const index = order.indexOf(square);
  if (index < 0) return { x: 400, y: 400 };
  return {
    x: (index % 8 + 0.5) * 100,
    y: (Math.floor(index / 8) + 0.5) * 100,
  };
}

/**
 * Samples a segment in 0..8 board-cell space, appending entered squares or backtracking
 * when returning to the penultimate square. Uses the central 70% of each cell so diagonal
 * and L-shaped gestures never clip adjacent corners.
 */
export function sampleTraceSegment(
  path: readonly string[],
  start: BoardPoint,
  end: BoardPoint,
  orientation: Orientation = "white",
): { path: string[]; changed: boolean } {
  const order = boardSquares(orientation);
  const next = [...path];
  let changed = false;
  const steps = Math.max(1, Math.ceil(Math.hypot(end.x - start.x, end.y - start.y) * 4));
  for (let i = 1; i <= steps; i++) {
    const x = start.x + ((end.x - start.x) * i) / steps;
    const y = start.y + ((end.y - start.y) * i) / steps;
    if (x < 0 || y < 0 || x >= 8 || y >= 8) continue;
    if (Math.abs((x % 1) - 0.5) > 0.35 || Math.abs((y % 1) - 0.5) > 0.35) continue;
    const sq = order[Math.floor(y) * 8 + Math.floor(x)];
    if (!sq || sq === next[next.length - 1]) continue;
    if (next.length >= 2 && sq === next[next.length - 2]) {
      next.pop();
    } else {
      next.push(sq);
    }
    changed = true;
  }
  return { path: next, changed };
}

/** Converts an ordered list of SVG points into an SVG polyline `d` attribute. */
export function pointsToSvgPath(points: readonly BoardPoint[]): string {
  if (!points.length) return "";
  return points
    .map((pt, i) => `${i === 0 ? "M" : "L"}${Math.round(pt.x * 10) / 10} ${Math.round(pt.y * 10) / 10}`)
    .join(" ");
}

/**
 * Converts a sequence of squares into an SVG path string, optionally trimming the final
 * segment so arrowheads stop cleanly before target piece or star artwork.
 */
export function squaresToSvgPath(
  squaresPath: readonly string[],
  orientation: Orientation = "white",
  trimEnd = 0,
  trimStart = 0,
): string {
  if (squaresPath.length < 2) return "";
  const pts = squaresPath.map(sq => squareCenter(sq, orientation));
  if (trimStart > 0 && pts.length >= 2) {
    const dx = pts[1].x - pts[0].x;
    const dy = pts[1].y - pts[0].y;
    const len = Math.hypot(dx, dy);
    if (len > trimStart + 4) {
      pts[0] = { x: pts[0].x + (dx / len) * trimStart, y: pts[0].y + (dy / len) * trimStart };
    }
  }
  if (trimEnd > 0 && pts.length >= 2) {
    const last = pts.length - 1;
    const dx = pts[last].x - pts[last - 1].x;
    const dy = pts[last].y - pts[last - 1].y;
    const len = Math.hypot(dx, dy);
    if (len > trimEnd + 4) {
      pts[last] = { x: pts[last].x - (dx / len) * trimEnd, y: pts[last].y - (dy / len) * trimEnd };
    }
  }
  return pointsToSvgPath(pts);
}

/** Computes total Euclidean length of a board-space polyline. */
export function polylineLength(points: readonly BoardPoint[]): number {
  let total = 0;
  for (let i = 1; i < points.length; i++) {
    total += Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y);
  }
  return total;
}

/** Linear interpolation between two SVG board points. */
export function lerpPoint(from: BoardPoint, to: BoardPoint, t: number): BoardPoint {
  return { x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t };
}

/** Smooth knight-hop arc lifting upward in SVG board space. */
export function knightHopPoint(from: BoardPoint, to: BoardPoint, t: number, lift = 58): BoardPoint {
  const linear = lerpPoint(from, to, t);
  const arc = Math.sin(Math.PI * t) * lift;
  return { x: linear.x, y: linear.y - arc };
}

/**
 * Classifies an invalid movement trace for any of the six pieces, locating the first square
 * where the trace leaves every legal demonstration path so the board can mark the mistake clearly.
 */
export function classifyTraceMistake(
  piece: Piece["type"],
  trace: readonly string[],
  validPaths: readonly (readonly string[])[],
  actorSquare: string,
): TraceMistake {
  if (!trace.length) {
    return {
      badIndex: 0,
      badSquare: actorSquare,
      ruleCue: pieceRuleCues[piece],
      message: pieceTraceMessages[piece],
    };
  }
  if (trace[0] !== actorSquare) {
    return {
      badIndex: 0,
      badSquare: trace[0],
      ruleCue: `Start at the ${piece} on ${actorSquare}`,
      message: `That ribbon does not fit — start at the ${piece} on ${actorSquare} and follow each square.`,
    };
  }
  let bestPrefix = 0;
  for (const valid of validPaths) {
    let matched = 0;
    while (matched < trace.length && matched < valid.length && trace[matched] === valid[matched]) {
      matched++;
    }
    if (matched > bestPrefix) bestPrefix = matched;
  }
  const badIndex = Math.min(trace.length - 1, Math.max(1, bestPrefix));
  const badSquare = trace[badIndex] ?? trace[trace.length - 1];
  return {
    badIndex,
    badSquare,
    ruleCue: pieceRuleCues[piece],
    message: pieceTraceMessages[piece],
  };
}

/** Finds a revealed guide path containing the tapped square (excluding the starting piece square). */
export function findGuidePathForSquare(
  square: string,
  actorSquare: string,
  answerPaths: readonly (readonly string[])[],
  patterns: readonly (readonly string[])[],
): string[] | null {
  if (square === actorSquare) return null;
  for (const path of answerPaths) {
    if (path.length >= 2 && path.includes(square)) return [...path];
  }
  for (const path of patterns) {
    if (path.length >= 2 && path.includes(square)) return [...path];
  }
  return null;
}
