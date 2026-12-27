import { SQUARES } from "chess.js";
import { z } from "zod";
import { leagueStages, leagueTurn, type LeagueStage } from "./miniChessLeague";
import { mirrorFile, relocateFen, relocatePieces, relocations, type Relocate } from "./practiceGeometry";

function* arrangements(number: number, stage: LeagueStage): Generator<Relocate> {
  if (stage.kind === "collect") {
    yield* relocations([], true, true, false);
    return;
  }
  // Shift related files together: two crossing pairs, three separated pawns,
  // the sprinting pawn or the rook and its blocking pawn. Keep all ranks.
  const shifts: Record<string, number>[] = number === 1
    ? [-1, 0, 1].flatMap(b => [-1, 0, 1].map(f => ({ b, c: b, f, g: f })))
    : number === 3 ? [0, 1, 2].flatMap(f => [0, 1].filter(d => d <= f).map(d => ({ d, f })))
      : number === 5 ? [-1, 0].map(h => ({ h }))
        : number === 6 ? [-1, 0, 1, 2, 3].map(b => ({ b })) : [{}];
  for (const reflect of [false, true]) for (const shift of shifts) {
    yield square => {
      const file = square.charCodeAt(0) - 97 + (shift[square[0]] ?? 0);
      const moved = SQUARES[(8 - Number(square[1])) * 8 + file];
      return reflect ? mirrorFile(moved) : moved;
    };
  }
}

function relocate(stage: LeagueStage, at: Relocate): LeagueStage {
  if (stage.kind === "chess") return { ...stage, fen: relocateFen(stage.fen, at) };
  const pieces = relocatePieces(stage.pieces, at);
  return stage.kind === "collect" ? { ...stage, pieces, targets: stage.targets.map(at) } : { ...stage, pieces };
}

function startKey(stage: LeagueStage) {
  const { position, targets } = leagueTurn(stage, []);
  return JSON.stringify([stage.kind, position.turn, stage.limit,
    position.pieces.map(p => `${p.square}:${p.color}:${p.type}`).sort(), targets.toSorted()]);
}

const pools = new Map<number, { stage: LeagueStage; key: string }[]>();

// Only fresh entries advance this cycle. Replay and Restart keep the chosen stage.
export function leaguePicker() {
  const seen = new Map<number, Set<string>>();
  return (number: number) => {
    const previous = seen.get(number);
    if (!previous) {
      const stage = leagueStages[number - 1];
      seen.set(number, new Set());
      return { kind: "original", stage, key: startKey(stage) } as const;
    }
    const choice = generateLeagueStart(number, previous.size, previous);
    if (choice.kind === "authored") previous.clear();
    else previous.add(choice.key);
    return choice;
  };
}

/** One-based pass-and-play stages only. Keep the returned start for every turn and restart. */
export function generateLeagueStart(stageNumber: number, seed: number, excludedKeys?: ReadonlySet<string>) {
  const number = z.int().min(1).max(7).parse(stageNumber);
  z.uint32().parse(seed);
  const base = leagueStages[number - 1];
  const original = startKey(base);
  let pool = pools.get(number);
  if (!pool) {
    pool = [];
    const seen = new Set([original]);
    for (const at of arrangements(number, base)) {
      const stage = relocate(base, at);
      const key = startKey(stage);
      if (!seen.has(key)) pool.push({ stage, key });
      seen.add(key);
    }
    pools.set(number, pool);
  }
  for (let offset = 0; offset < pool.length; offset++) {
    const index = (seed + offset) % pool.length;
    const { stage, key } = pool[index];
    if (!excludedKeys?.has(key)) return {
      kind: "generated", generatorVersion: 1, stage: structuredClone(stage), key, seed: offset ? index : seed,
    } as const;
  }
  return { kind: "authored", reason: pool.length ? "pool-exhausted" : "no-safe-variant",
    key: original, stage: structuredClone(base) } as const;
}
