import { describe, expect, it } from "vitest";
import {
  cellPointToSquare,
  cellToSvgPoint,
  classifyTraceMistake,
  clientToCellPoint,
  findGuidePathForSquare,
  knightHopPoint,
  polylineLength,
  sampleTraceSegment,
  squareCenter,
  squaresToSvgPath,
} from "../../src/components/board/geometry";

const rect = { left: 100, top: 50, width: 400, height: 400 };

describe("board geometry", () => {
  it("maps client points into 0..8 board-cell space and cancels outside the inner box", () => {
    expect(clientToCellPoint(125, 75, rect)).toEqual({ x: 0.5, y: 0.5 });
    expect(clientToCellPoint(99, 75, rect)).toBeNull();
    expect(clientToCellPoint(500, 75, rect)).toBeNull();
    expect(clientToCellPoint(125, 49, rect)).toBeNull();
    expect(clientToCellPoint(125, 450, rect)).toBeNull();
  });

  it("maps squares and centers symmetrically for white and black orientations", () => {
    expect(cellPointToSquare({ x: 0.5, y: 0.5 }, "white")).toBe("a8");
    expect(cellPointToSquare({ x: 7.5, y: 7.5 }, "white")).toBe("h1");
    expect(cellPointToSquare({ x: 0.5, y: 0.5 }, "black")).toBe("h1");
    expect(cellPointToSquare({ x: 7.5, y: 7.5 }, "black")).toBe("a8");
    expect(squareCenter("d4", "white")).toEqual({ x: 350, y: 450 });
    expect(squareCenter("d4", "black")).toEqual({ x: 450, y: 350 });
  });

  it("samples trace segments in board space, backtracks, and avoids corner clipping", () => {
    const forward = sampleTraceSegment(["d4"], { x: 3.5, y: 4.5 }, { x: 5.5, y: 4.5 }, "white");
    expect(forward.changed).toBe(true);
    expect(forward.path).toEqual(["d4", "e4", "f4"]);

    const back = sampleTraceSegment(["d4", "e4", "f4"], { x: 5.5, y: 4.5 }, { x: 4.5, y: 4.5 }, "white");
    expect(back.changed).toBe(true);
    expect(back.path).toEqual(["d4", "e4"]);

    // Diagonal from d4 to e5 passes near the corner of d5/e4; central 70% zone skips corners.
    const diag = sampleTraceSegment(["d4"], { x: 3.5, y: 4.5 }, { x: 4.5, y: 3.5 }, "white");
    expect(diag.path).toEqual(["d4", "e5"]);
  });

  it("trims SVG arrow endpoints short of target artwork and computes polyline length", () => {
    const path = squaresToSvgPath(["d4", "e4", "f4", "f5"], "white", 24, 14);
    expect(path).toBe("M364 450 L450 450 L550 450 L550 374");
    const len = polylineLength([cellToSvgPoint({ x: 3.5, y: 4.5 }), cellToSvgPoint({ x: 5.5, y: 4.5 })]);
    expect(len).toBe(200);
  });

  it("arcs knight hops above the straight line and lands accurately", () => {
    const from = squareCenter("d4", "white");
    const to = squareCenter("e6", "white");
    expect(knightHopPoint(from, to, 0)).toEqual(from);
    expect(knightHopPoint(from, to, 1)).toEqual(to);
    const mid = knightHopPoint(from, to, 0.5, 60);
    expect(mid.x).toBe((from.x + to.x) / 2);
    expect(mid.y).toBe((from.y + to.y) / 2 - 60);
  });

  it("classifies trace mistakes for all six pieces with the first diverging square", () => {
    const knightBad = classifyTraceMistake("knight", ["d4", "e4", "f4", "g4"], [["d4", "e4", "f4", "f5"]], "d4");
    expect(knightBad.badSquare).toBe("g4");
    expect(knightBad.message).toMatch(/That ribbon does not fit/);
    expect(knightBad.message).toMatch(/L/);

    const wrongStart = classifyTraceMistake("rook", ["e4", "e5"], [["d4", "d5"]], "d4");
    expect(wrongStart.badSquare).toBe("e4");
    expect(wrongStart.message).toMatch(/start at the rook on d4/i);

    for (const piece of ["pawn", "rook", "knight", "bishop", "queen", "king"] as const) {
      const m = classifyTraceMistake(piece, ["d4", "a1"], [["d4", "d5"]], "d4");
      expect(m.badSquare).toBe("a1");
      expect(m.message).toMatch(/That ribbon does not fit/);
      expect(m.ruleCue.length).toBeGreaterThan(5);
    }
  });

  it("matches revealed guide paths for tap-to-replay without hijacking the actor square", () => {
    const answers = [["d4", "e4", "f4", "f5"]];
    const patterns = [["d4", "d5", "d6", "e6"]];
    expect(findGuidePathForSquare("d4", "d4", answers, patterns)).toBeNull();
    expect(findGuidePathForSquare("f5", "d4", answers, patterns)).toEqual(["d4", "e4", "f4", "f5"]);
    expect(findGuidePathForSquare("e6", "d4", answers, patterns)).toEqual(["d4", "d5", "d6", "e6"]);
    expect(findGuidePathForSquare("a1", "d4", answers, patterns)).toBeNull();
  });
});
