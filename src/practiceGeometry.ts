import { SQUARES, type Square } from "chess.js";
import { xy, type Piece } from "./movementGeometry";

export type Relocate = (square: string) => Square;

export const mirrorFile: Relocate = square => {
  const [file, rank] = xy(square);
  return SQUARES[(8 - rank) * 8 + (7 - file)];
};

export function relocatePieces(pieces: Piece[], at: Relocate) {
  return pieces.map(p => ({ ...p, square: at(p.square) }));
}

// Translate a whole shape, not individual pieces. Pawns that move or attack keep their direction.
export function* relocations(points: string[], vertical = true, transpose = false, translate = true) {
  for (const swap of transpose ? [false, true] : [false]) {
    for (const dx of [1, -1]) for (const dy of vertical ? [1, -1] : [1]) {
      const orient = (square: string) => {
        const [file, rank] = xy(square);
        const x = swap ? rank - 1 : file, y = swap ? file : rank - 1;
        return [dx === 1 ? x : 7 - x, dy === 1 ? y : 7 - y];
      };
      const shape = points.map(orient);
      const files = shape.map(([x]) => x), ranks = shape.map(([, y]) => y);
      const left = translate ? -Math.min(...files) : 0, right = translate ? 7 - Math.max(...files) : 0;
      const bottom = translate ? -Math.min(...ranks) : 0, top = translate ? 7 - Math.max(...ranks) : 0;
      for (let i = left; i <= right; i++) for (let j = bottom; j <= top; j++) {
        yield (square: string) => {
          const [x, y] = orient(square);
          return SQUARES[(7 - y - j) * 8 + x + i];
        };
      }
    }
  }
}

export function moveCode(code: string, at: Relocate) {
  return at(code.slice(0, 2)) + at(code.slice(2, 4)) + code.slice(4);
}

export function relocateFen(fen: string, at: Relocate) {
  const [layout, side, rights, ep, half, full] = fen.split(" ");
  if (rights !== "-" || ep !== "-") throw new Error("Cannot relocate special rights.");
  const cells = layout.replaceAll("/", "").replace(/[1-8]/g, n => "1".repeat(Number(n)));
  const next = Array<string>(64).fill("1");
  for (const [i, piece] of [...cells].entries()) {
    if (piece === "1") continue;
    const index = SQUARES.indexOf(at(SQUARES[i]));
    if (next[index] !== "1") throw new Error("Invalid Practice piece relocation.");
    next[index] = piece;
  }
  const ranks = Array.from({ length: 8 }, (_, i) =>
    next.slice(8 * i, 8 * i + 8).join("").replace(/1+/g, run => String(run.length)));
  return [ranks.join("/"), side, rights, ep, half, full].join(" ");
}
