import type { Piece } from "./engine";
import type { Match } from "./fullChess";
import type { leagueTurn } from "./miniChessLeague";

export type KnownMovement = ReadonlySet<Piece["type"]>;
type LeagueTurn = ReturnType<typeof leagueTurn>;
type Destination = "move" | "capture" | "en passant";
export type MoveCues = {
  destinations: ReadonlyMap<string, Destination>;
  enPassant?: { pawn: string; to: string };
  explanation: string;
};

export function guidedMoveCues(
  turn: LeagueTurn | Match, selected: string | undefined, knownMovement: KnownMovement,
): MoveCues | undefined {
  if (!selected || turn.result) return;
  const { pieces, turn: side } = turn.position;
  if ("stage" in turn && (turn.side !== side || (turn.stage !== 8 && turn.stage !== 9))) return;
  const actor = pieces.find(piece => piece.square === selected);
  if (!actor || actor.color !== side || !knownMovement.has(actor.type)) return;

  const destinations = new Map<string, Destination>();
  let enPassant: MoveCues["enPassant"];
  for (const move of turn.moves) {
    const code = typeof move === "string" ? move : move.lan;
    if (!code.startsWith(selected)) continue;
    const to = code.slice(2, 4);
    const occupied = pieces.some(piece => piece.square === to);
    // Among already legal moves, only en passant takes a piece off the landing square.
    if (!occupied && actor.type === "pawn" && selected[0] !== to[0]) {
      enPassant = { pawn: to[0] + selected[1], to };
      destinations.set(to, "en passant");
    } else destinations.set(to, occupied ? "capture" : "move");
  }
  if (!destinations.size) return;
  const second = enPassant
    ? `Land on ${enPassant.to} to take the ringed pawn on ${enPassant.pawn} en passant.`
    : "targets" in turn && turn.targets.length ? "Land on a star to collect it." : "Rings show pieces you can take.";
  const explanation = `Dots show where you can move. ${second}`;
  return { destinations, enPassant, explanation };
}
