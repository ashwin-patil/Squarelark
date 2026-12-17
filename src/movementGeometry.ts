import { z } from "zod";
import { canJump, squares } from "./game";

export const pieceNames = ["king", "queen", "rook", "bishop", "knight", "pawn"] as const;
export const squareSchema = z.string().regex(/^[a-h][1-8]$/);
export const pieceSchema = z.strictObject({
  square: squareSchema, type: z.enum(pieceNames), color: z.enum(["white", "black"]),
});
export type Piece = z.infer<typeof pieceSchema>;
export const xy = (s: string) => [s.charCodeAt(0) - 97, Number(s[1])] as const;

export function clearRay(from: string, to: string, pieces: Piece[]) {
  const [x, y] = xy(from), [tx, ty] = xy(to);
  const dx = Math.sign(tx - x), dy = Math.sign(ty - y);
  for (let a = x + dx, b = y + dy; a !== tx || b !== ty; a += dx, b += dy) {
    if (pieces.some(p => p.square === String.fromCharCode(a + 97) + b)) return false;
  }
  return true;
}

export function attacks(piece: Piece, target: string, pieces: Piece[]): boolean {
  if (piece.square === target || !squares.includes(target)) return false;
  const [x, y] = xy(piece.square), [tx, ty] = xy(target);
  const dx = Math.abs(tx - x), dy = Math.abs(ty - y);
  if (piece.type === "knight") return canJump(piece.square, target);
  if (piece.type === "king") return Math.max(dx, dy) === 1;
  if (piece.type === "pawn") return dx === 1 && ty - y === (piece.color === "white" ? 1 : -1);
  const line = (piece.type !== "bishop" && (dx === 0 || dy === 0)) || (piece.type !== "rook" && dx === dy);
  return line && clearRay(piece.square, target, pieces);
}

export function legalMoves(piece: Piece, pieces: Piece[]): string[] {
  return squares.filter(to => {
    const occupant = pieces.find(p => p.square === to);
    if (occupant?.color === piece.color) return false;
    if (piece.type !== "pawn") return attacks(piece, to, pieces);
    if (occupant) return attacks(piece, to, pieces);
    const [x, y] = xy(piece.square), [tx, ty] = xy(to);
    const direction = piece.color === "white" ? 1 : -1;
    return x === tx && (ty - y === direction ||
      (y === (piece.color === "white" ? 2 : 7) && ty - y === 2 * direction && clearRay(piece.square, to, pieces)));
  });
}

// Call only for a destination already verified against the drill's movement rules.
export function illustratedMove(actor: Piece, to: string): string[][] {
  const from = actor.square;
  const [x, y] = xy(from), [tx, ty] = xy(to);
  const square = (a: number, b: number) => String.fromCharCode(97 + a) + b;
  const dx = Math.sign(tx - x), dy = Math.sign(ty - y);
  if (actor.type === "knight") {
    const horizontal = [from], vertical = [from];
    for (let a = x + dx; a !== tx + dx; a += dx) horizontal.push(square(a, y));
    for (let b = y + dy; b !== ty + dy; b += dy) horizontal.push(square(tx, b));
    for (let b = y + dy; b !== ty + dy; b += dy) vertical.push(square(x, b));
    for (let a = x + dx; a !== tx + dx; a += dx) vertical.push(square(a, ty));
    return Math.abs(tx - x) === 2 ? [horizontal, vertical] : [vertical, horizontal];
  }
  const path = [from];
  for (let i = 1; i <= Math.max(Math.abs(tx - x), Math.abs(ty - y)); i++) path.push(square(x + dx * i, y + dy * i));
  return [path];
}
