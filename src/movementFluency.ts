import { z } from "zod";
import { legalMoves, movementPaths, pieceNames, type Piece } from "./engine";

const square = z.string().regex(/^[a-h][1-8]$/);
const type = z.enum(pieceNames);
const color = z.enum(["white", "black"]);
const objective = z.discriminatedUnion("kind", [
  z.strictObject({ kind: z.literal("trace"), to: square }),
  z.strictObject({ kind: z.literal("legal"), to: square, answer: z.enum(["yes", "no"]) }),
  z.strictObject({ kind: z.literal("identify"), mode: z.enum(["one", "all"]), reaches: z.array(square).min(1), misses: z.array(square) }),
  z.strictObject({ kind: z.literal("blocker"), toward: square }),
  z.strictObject({ kind: z.literal("open"), to: square }),
  z.strictObject({ kind: z.literal("paint") }),
  z.strictObject({ kind: z.literal("route"), to: square }),
]);
const drill = z.strictObject({
  id: z.string().regex(/^fluency-[a-z0-9-]+$/),
  title: z.string().trim().min(1),
  instruction: z.string().trim().min(1),
  hint: z.string().trim().min(1),
  piece: type,
  side: color,
  from: square,
  stage: z.enum(["copy", "choose", "transfer"]),
  pieces: z.array(z.strictObject({ square, type, color })),
  objective,
});
export type FluencyDrill = z.infer<typeof drill>;

export function fluencyActor(m: FluencyDrill): Piece {
  return { type: m.piece, color: m.side, square: m.from };
}

function move(pieces: Piece[], actor: Piece, to: string) {
  return pieces.filter(p => p.square !== to).map(p => p.square === actor.square ? { ...actor, square: to } : p);
}

function trace(actor: Piece, to: string): string[][] {
  if (actor.type !== "pawn") return movementPaths({ from: actor.square, piece: actor.type }, to);
  const start = Number(actor.square[1]), end = Number(to[1]);
  return Math.abs(start - end) === 2
    ? [[actor.square, `${actor.square[0]}${(start + end) / 2}`, to]]
    : [[actor.square, to]];
}

// These are movement drills: occupancy applies, but check, special moves and opponent replies do not.
export function fluencyAnswers(m: FluencyDrill): string[][] {
  const actor = fluencyActor(m);
  const board = [actor, ...m.pieces];
  const moves = legalMoves(actor, board);
  const o = m.objective;
  switch (o.kind) {
    case "legal": return [[moves.includes(o.to) ? "yes" : "no"]];
    case "paint": return moves.length ? [moves] : [];
    case "trace": return moves.includes(o.to) ? trace(actor, o.to) : [];
    case "identify": {
      const candidates = pieceNames.filter(type => {
        const candidate = { ...actor, type };
        const destinations = legalMoves(candidate, [candidate, ...m.pieces]);
        return o.reaches.every(s => destinations.includes(s)) && o.misses.every(s => !destinations.includes(s));
      });
      return candidates.length ? [candidates] : [];
    }
    case "blocker": {
      if (actor.type !== "bishop" && actor.type !== "rook" && actor.type !== "queen") return [];
      const ray = trace(actor, o.toward)[0];
      const first = ray?.slice(1).find(s => m.pieces.some(p => p.square === s));
      return first ? [[first]] : [];
    }
    case "open":
      if (moves.includes(o.to) || (actor.type !== "bishop" && actor.type !== "rook" && actor.type !== "queen")) return [];
      return m.pieces.filter(p => p.color === m.side).flatMap(friend =>
        legalMoves(friend, board)
          .filter(to => legalMoves(actor, move(board, friend, to)).includes(o.to))
          .map(to => [friend.square, to]));
    case "route":
      if (o.to === m.from || moves.includes(o.to)) return [];
      return moves
        .filter(to => actor.type !== "pawn" || to[1] !== (m.side === "white" ? "8" : "1"))
        .filter(to => legalMoves({ ...actor, square: to }, move(board, actor, to)).includes(o.to))
        .map(to => [m.from, to, o.to]);
  }
}

export function matchesFluencyAnswer(m: FluencyDrill, input: readonly string[]): boolean {
  const unordered = m.objective.kind === "paint" || m.objective.kind === "identify";
  const selection = unordered ? [...input].sort() : input;
  return fluencyAnswers(m).some(answer => {
    const expected = unordered ? answer.toSorted() : answer;
    return expected.length === selection.length && expected.every((value, i) => value === selection[i]);
  });
}

export function validateFluencyPack(input: unknown): FluencyDrill[] {
  const missions = z.array(drill).parse(input);
  const ids = new Set<string>(), positions = new Set<string>();
  for (const m of missions) {
    const o = m.objective;
    if (ids.has(m.id)) throw new Error(`Duplicate fluency activity: ${m.id}`);
    ids.add(m.id);
    if (new Set([m.from, ...m.pieces.map(p => p.square)]).size !== m.pieces.length + 1) {
      throw new Error(`Overlapping pieces: ${m.id}`);
    }
    if ((m.stage === "copy") !== (o.kind === "trace")) throw new Error(`Only copy drills have a trace to show: ${m.id}`);
    const solutions = fluencyAnswers(m);
    if (o.kind === "identify") {
      const { reaches, misses } = o;
      if (new Set([...reaches, ...misses]).size !== reaches.length + misses.length || [...reaches, ...misses].includes(m.from)) {
        throw new Error(`Invalid identity clues: ${m.id}`);
      }
      if (!solutions[0]?.includes(m.piece)) throw new Error(`Expected identity does not fit the clues: ${m.id}`);
      if (o.mode === "one" && solutions[0].length !== 1) throw new Error(`Ambiguous single-answer prompt: ${m.id}`);
      if (o.mode === "all" && solutions[0].length < 2) throw new Error(`Expected multiple identities: ${m.id}`);
    }
    if (o.kind === "legal" && (o.to === m.from || solutions[0][0] !== o.answer)) {
      throw new Error(`Wrong verdict or target: ${m.id}`);
    }
    if (!solutions.length) throw new Error(o.kind === "route" ? `Route must take exactly two moves: ${m.id}` : `Unsolvable fluency drill: ${m.id}`);
    const task = o.kind === "identify" ? { ...o, reaches: o.reaches.toSorted(), misses: o.misses.toSorted() } : o;
    const pawnDirectionMatters = m.piece === "pawn" || o.kind === "identify" ||
      o.kind === "open" && m.pieces.some(p => p.type === "pawn" && p.color === m.side);
    const position = JSON.stringify([
      o.kind === "identify" ? null : m.piece, m.from, pawnDirectionMatters ? m.side : null,
      m.pieces.map(p => [p.square, p.type, p.color === m.side]).sort(), task,
    ]);
    if (positions.has(position)) throw new Error(`Duplicate fluency position: ${m.id}`);
    positions.add(position);
  }
  return missions;
}
