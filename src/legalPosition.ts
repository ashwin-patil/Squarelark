import { Chess, type Color, type Square } from "chess.js";

export const opposite = (color: Color) => color === "w" ? "b" : "w";

/** Authored standard chess, with explicit rights. En passant needs separate move history. */
export function legalPosition(fen: string) {
  const fields = fen.split(" ");
  if (fields.length !== 6 || fields[3] !== "-") throw new Error("Expected full FEN without en passant.");
  const game = new Chess(fen);
  if (game.fen().split(" ")[2] !== fields[2]) throw new Error("Invalid castling rights.");
  for (const color of ["w", "b"] as const) {
    const rank = color === "w" ? "1" : "8";
    const rights = game.getCastlingRights(color);
    const home = (file: "a" | "e" | "h", type: "r" | "k") => {
      const piece = game.get(`${file}${rank}`);
      return piece?.color === color && piece.type === type;
    };
    if (((rights.k || rights.q) && !home("e", "k")) || (rights.k && !home("h", "r")) || (rights.q && !home("a", "r"))) {
      throw new Error("Castling rights require the original king and rook at home.");
    }
  }
  const [previousKing] = game.findPiece({ type: "k", color: opposite(game.turn()) });
  if (game.isAttacked(previousKing, game.turn())) throw new Error("Previous side left its king in check.");
  return game;
}

/** Attacked squares alone are not enough: a pinned attacker may have no legal capture. */
export function legalCapturesOn(game: Chess, target: Square) {
  return game.attackers(target, game.turn()).flatMap(square =>
    game.moves({ square, verbose: true }).filter(move => move.to === target && move.isCapture()));
}
