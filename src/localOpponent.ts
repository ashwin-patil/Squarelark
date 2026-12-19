import { Chess, type Move } from "chess.js";
import { legalCapturesOn } from "./legalPosition";

export type Level = "friendly" | "think";
type Candidate = Pick<Move, "from" | "to" | "piece" | "promotion" | "captured" | "san" | "lan" | "after" | "color">;
export const searchBudget = 500;

export function develops(move: Candidate) {
  return (move.piece === "n" || move.piece === "b") &&
    move.from[1] === (move.color === "w" ? "1" : "8") && move.to[1] !== move.from[1];
}

function preference(move: Candidate) {
  if (move.promotion) return move.promotion === "q" ? 10 : 7;
  if (move.captured) return 8;
  if (move.san.startsWith("O-O")) return 6;
  if (["d4", "e4", "d5", "e5"].includes(move.to)) return 5;
  if (develops(move)) return 4;
  return move.piece === "p" ? 2 : 1;
}

// Only the controller's legal candidates enter the worker. No rule depends on this ranking.
export function selectMove(moves: Candidate[], level: Level, now = () => performance.now()) {
  const deadline = now() + searchBudget;
  const ordered = [...moves].sort((a, b) => preference(b) - preference(a) || (a.lan < b.lan ? -1 : 1));
  const first = ordered[0];
  if (!first) throw new Error("No legal opponent move.");
  if (level === "friendly") return first.lan;
  let choice = first, best = -Infinity;
  const cost = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
  for (const move of ordered) {
    if (now() >= deadline) break;
    if (move.san.endsWith("#")) return move.lan;
    const reply = new Chess(move.after);
    const exposed = legalCapturesOn(reply, move.to).length > 0 ||
      (move.piece === "p" && move.after.split(" ")[3] !== "-");
    const gain = (move.captured ? cost[move.captured] : 0) + (move.promotion ? cost[move.promotion] - 1 : 0);
    const score = preference(move) + 12 * (gain - (exposed ? cost[move.promotion ?? move.piece] : 0));
    if (score > best) { best = score; choice = move; }
  }
  return choice.lan;
}
