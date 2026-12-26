import {
  actions, fluencyCatalog, fluencyDrill, initialPosition, isInCheck, play, solution, targetSquares,
  type FluencyMission, type Mission, type Piece,
} from "./engine";
import { isDark } from "./game";
import { fluencyAnswers } from "./movementFluency";
import { illustratedMove, legalMoves } from "./movementGeometry";
import { relocatePieces, relocations, type Relocate } from "./practiceGeometry";
import { visionAnswers, type VisionCard } from "./visionLab";

type Coordinate = Extract<Mission, { kind: "coordinate" }>;
type BoardDrill = Extract<Mission, { pieces: Piece[] }>;
const corner = (s: string) => /^[ah][18]$/.test(s);
const edge = (s: string) => /^[ah]|[18]$/.test(s);
const backPawn = (p: Piece) => p.type === "pawn" && /[18]$/.test(p.square);

export function* patches(m: Coordinate) {
  const first = targetSquares(m)[0];
  for (const at of relocations(m.region)) {
    const region = m.region.map(at);
    if (m.objective === "file" || m.objective === "rank") {
      const value = at(first)[m.objective === "file" ? 0 : 1];
      if (m.id === "file-03" && !"ah".includes(value) || m.id === "rank-03" && !"18".includes(value)) continue;
      yield { ...m, region, value, title: m.objective === "file" ? "Follow the file" : "Follow the rank",
        instruction: `Mark every square in ${m.objective} ${value} inside the patch, then check.`,
        hint: m.objective === "file" ? `Find ${value} below the board. Follow that column.`
          : `Find ${value} beside the board. Follow that row.` };
    } else {
      if (m.id === "square-06" && !region.some(s => corner(s) && !isDark(s))) continue;
      yield { ...m, region, introduction: m.id === "square-06"
        ? "Each step along a row or column changes the square color." : m.introduction,
        hint: `Find a ${m.objective} square. Look for its diagonal neighbors in the patch.` };
    }
  }
}

function* race(m: Extract<Mission, { kind: "pawn" }>) {
  // Re-space separate lanes without opening a new capture or losing an existing one.
  const files = [...new Set(m.pieces.map(p => p.square[0]))];
  const distance = (a: string, b: string) => Math.abs(a.charCodeAt(0) - b.charCodeAt(0));
  function* lanes(mapped: string): Generator<string> {
    if (mapped.length === files.length) yield mapped;
    else for (const file of "abcdefgh") {
      if (!mapped.includes(file) && [...mapped].every((other, i) =>
        (distance(file, other) === 1) === (distance(files[mapped.length], files[i]) === 1))) yield* lanes(mapped + file);
    }
  }
  for (const mapped of lanes("")) {
    const pieces = m.pieces.map(p => ({ ...p, square: mapped[files.indexOf(p.square[0])] + p.square[1] }));
    const line = solution({ ...m, pieces });
    if (!line || !("from" in line[0])) continue;
    yield { ...m, pieces, hint: `Look at the pawn on ${line[0].from}. Check the way ahead and both slanting steps.` };
  }
}

function wins(m: BoardDrill) {
  const start = initialPosition(m);
  return actions(m, start).filter(move => play(m, start, move).result === "won");
}

function* forks(m: Extract<Mission, { kind: "fork" }>, answers: number) {
  const winning = wins(m);
  if (winning.length !== answers) return;
  const hint = `Count an L from ${m.from}. From that landing, can you reach both black pieces?`;
  yield { ...m, hint };
  if (m.id !== "fork-03" || !("to" in winning[0])) return;
  const knight = m.pieces.find(p => p.square === m.from)!;
  // Keep the landing but change the angle between the two threats.
  const immediate = legalMoves(knight, []);
  for (const square of legalMoves({ ...knight, square: winning[0].to }, [])) {
    if (m.pieces.some(p => p.square === square) || immediate.includes(square)) continue;
    const pieces = m.pieces.map(p => p.type === "queen" ? { ...p, square } : p);
    const candidate = { ...m, pieces, hint };
    if (wins(candidate).length === answers) {
      yield candidate;
      break;
    }
  }
}

export function* boardDrills(m: BoardDrill) {
  if (m.kind === "pawn") return yield* race(m);
  const challenge = m.kind === "interaction" || m.kind === "tactic";
  const directional = (challenge || m.kind === "danger") && m.pieces.some(p => p.type === "pawn" && (challenge || p.color === "black"));
  const backward = m.id === "fork-04" || m.id === "knight-03";
  const points = m.pieces.map(p => p.square);
  if ("targets" in m) points.push(...m.targets);
  const answers = challenge || m.kind === "fork" ? wins(m).length : 0;
  for (const at of relocations(points, !directional && !backward, !directional && !backward)) {
    const pieces = relocatePieces(m.pieces, at);
    if ((challenge || m.kind === "danger") && pieces.some(backPawn)) continue;
    if (m.kind === "danger") {
      yield { ...m, pieces, hint: m.hint.replace(/\b[a-h][1-8]\b/g, at) };
      if (m.id === "danger-04") {
        const swapped = pieces.map((p): Piece => p.color === "black" || p.type === "bishop" ? p
          : { ...p, type: p.type === "pawn" ? "rook" : "pawn" });
        if (!swapped.some(backPawn)) yield { ...m, pieces: swapped, hint: "The white rook shields the pawn behind it." };
      }
      continue;
    }
    const from = at(m.from);
    if (m.kind === "knight" || m.kind === "fork") {
      if (corner(from) !== corner(m.from) || edge(from) !== edge(m.from)) continue;
    }
    if ("targets" in m) {
      const targets = m.targets.map(at);
      const instruction = !m.capture ? `Visit both stars in at most ${m.maxMoves} moves.`
        : m.maxMoves === 1 ? m.instruction
          : `Capture all ${targets.length} pawns in ${m.maxMoves} moves.`;
      yield { ...m, from, pieces, targets, instruction,
        hint: `Start on ${from}. Try reaching ${targets[0]} first.` };
      continue;
    }
    if (m.kind === "fork") {
      yield* forks({ ...m, from, pieces }, answers);
      continue;
    }
    if (isInCheck(pieces, "white") || isInCheck(pieces, "black")) continue;
    const target = m.target && at(m.target);
    const candidate = { ...m, pieces, from, target };
    const winning = wins(candidate);
    if (winning.length !== answers || !("to" in winning[0])) continue;
    const actor = pieces.find(p => p.square === from)!;
    const instruction = m.topic === "gambit" ? `Offer the pawn on ${from} and open a line of attack toward ${target}.`
      : m.topic === "king-safety" ? "Move your king one step to a safe square."
        : m.instruction.replace(/\b[a-h][1-8]\b/g, at);
    yield { ...candidate, title: m.topic === "king-safety" ? "A safe step" : m.topic === "check" ? "Give check"
      : m.id === "tactic-discovered-02" ? "Clear the rook's line" : m.title,
      instruction, hint: `Look at the ${actor.type} on ${from}. What changes if it goes to ${winning[0].to}?` };
  }
}

function fluencyCopy(m: FluencyMission) {
  const { task, from, piece, side } = m;
  const actor = `the ${side} ${piece} on ${from}`;
  switch (task.kind) {
    case "identify": return { instruction: `A hidden piece can reach ${task.reaches.join(" and ")} from ${from} in one move` +
      (task.misses.length ? ` but cannot reach ${task.misses.join(" or ")}` : "") +
      (task.mode === "one" ? ". Who is it?" : ". Choose every piece that fits."),
      hint: "Check each piece's paths. Does it fit every clue?" };
    case "blocker": return { title: "Follow the line", instruction: `Which piece does ${actor} meet first going toward ${task.toward}?` };
    case "open": return { title: "Open the path", instruction: `Move a friend so ${actor} can reach ${task.to} next.`,
      hint: `Follow the line from ${from} to ${task.to}. Which friend could move aside?` };
    case "paint": return { instruction: `Mark every square ${actor} can move to or capture on.` };
    case "route": return { title: `Two moves for the ${piece}`, instruction: `Move ${actor} to ${task.to} in two moves.`,
      hint: `Which square can you reach from ${from} that is one move away from ${task.to}?` };
    case "legal": return { title: `One ${piece} move?`, instruction: `Can ${actor} ${piece === "pawn" ? "capture" : "land"} on ${task.to} in one move?`,
      hint: piece === "pawn" ? "Black pawns capture an enemy one step diagonally toward rank 1. Is one there?"
        : piece === "king" ? "The king can step to a neighbor, but no farther."
          : piece === "bishop" ? "Follow the diagonal. A bishop cannot jump over a friend."
            : "A knight can jump over friends but cannot land on one." };
    case "trace": throw new Error("Copy paths are not fresh questions.");
  }
}

function* decisions(m: FluencyMission): Generator<FluencyMission> {
  yield m;
  const { task, from, occupants } = m;
  if (task.kind === "blocker") {
    const path = illustratedMove({ square: from, type: m.piece, color: m.side }, task.toward)[0];
    const [first, second, other] = occupants;
    // Test the order, not whether the player remembers the color of the first piece.
    yield { ...m, occupants: [{ ...second, square: first.square }, { ...first, square: second.square }, other],
      hint: "Start beside the moving piece. Stop as soon as you meet either color." };
    yield { ...m, occupants: [{ ...first, square: path[1] }, second, other] };
  } else if (task.kind === "legal") {
    const alternate = m.piece === "king" ? { ...m, task: { ...task, to: from[0] + "2" } }
      : m.piece === "pawn" ? { ...m, occupants: [{ ...occupants[0], square: from[0] + task.to[1] }] }
        : { ...m, occupants: [{ ...occupants[0], square: m.piece === "knight" ? task.to : "d3" }, ...occupants.slice(1)] };
    const [answer] = fluencyAnswers(fluencyDrill(alternate))[0];
    if ((answer === "yes" || answer === "no") && answer !== task.answer && alternate.task.kind === "legal") {
      yield { ...alternate, task: { ...alternate.task, answer } };
    }
  }
}

export function* fluencyBoards(m: FluencyMission) {
  const source = fluencyCatalog.find(peer => peer.piece === m.piece && peer.stage === "choose")!;
  const transferStarts = fluencyCatalog.filter(peer => peer.piece === m.piece && peer.stage === "transfer").map(peer => peer.from);
  const sourceStart = (s: string) => s === source.from || (!transferStarts.includes(s) && (m.piece === "knight" ? corner(s) : "aceg".includes(s[0])));
  const options = [...decisions(m)];
  const points = options.flatMap(({ from, occupants, task }) => [from, ...occupants.map(p => p.square),
    ...("to" in task ? [task.to] : task.kind === "identify" ? [...task.reaches, ...task.misses] : task.kind === "blocker" ? [task.toward] : [])]);
  const expected = fluencyAnswers(fluencyDrill(m));
  for (const at of relocations(points, m.piece !== "pawn" && m.task.kind !== "open")) {
    const from = at(m.from);
    if (sourceStart(from) !== (m.stage === "choose")) continue;
    if (m.piece === "pawn" && from[1] !== m.from[1]) continue;
    if (m.task.kind === "open" && from[1] !== m.from[1]) continue;
    if ((m.piece === "king" || m.piece === "knight") && corner(from) !== corner(m.from)) continue;
    for (const option of options) {
      const occupants = relocatePieces(option.occupants, at);
      if (occupants.some(backPawn)) continue;
      const o = option.task;
      const task = o.kind === "identify" ? { ...o, reaches: o.reaches.map(at), misses: o.misses.map(at) }
        : o.kind === "blocker" ? { ...o, toward: at(o.toward) } : "to" in o ? { ...o, to: at(o.to) } : o;
      const candidate = { ...option, from, occupants, task };
      const answers = fluencyAnswers(fluencyDrill(candidate));
      if (!answers.length || answers.length !== expected.length || answers[0].length !== expected[0].length) continue;
      if (task.kind === "identify" && answers[0].join() !== expected[0].join()) continue;
      if (task.kind === "legal" && answers[0][0] !== task.answer) continue;
      yield { ...candidate, ...fluencyCopy(candidate) };
    }
  }
}

function labCard(card: VisionCard, at: Relocate, offset: number): VisionCard {
  // Change which gap to remember, not just the labels under the three candidate boards.
  const board = card.board.map(p => {
    if (card.id === "vision-lab-pattern-01" && p.type === "pawn" && offset % 2) return { ...p, square: at("c3") };
    if (card.id === "vision-lab-rebuild-02" && p.type === "knight" && offset % 2) return { ...p, square: at("d4") };
    return { ...p, square: at(p.square) };
  });
  switch (card.kind) {
    case "rebuild": return { ...card, board };
    case "change": return { ...card, board, after: relocatePieces(card.after, at) };
    case "pattern": return { ...card, board, choices: card.choices.map(({ id }, i) => ({
      id, board: relocatePieces(card.choices[(i + offset) % card.choices.length].board, at),
    })) };
    case "defender": return { ...card, board, target: at(card.target), choices: card.choices.map(at) };
    default: return { ...card, board, actor: at(card.actor), choices: card.choices.map(at) };
  }
}

export function* labBoards(card: VisionCard) {
  const points = card.board.map(p => p.square);
  if (card.kind === "change") points.push(...card.after.map(p => p.square));
  if (card.kind === "pattern") points.push(...card.choices.flatMap(choice => choice.board.map(p => p.square)));
  else if ("choices" in card) points.push(...card.choices);
  const count = visionAnswers(card).length;
  let offset = 0;
  for (const at of relocations(points, card.kind === "pattern" || card.kind === "rebuild" && card.board.length < 3)) {
    const next = labCard(card, at, offset);
    if (next.board.some(backPawn) || next.kind === "pattern" && next.choices.some(choice => choice.board.some(backPawn)) ||
      next.kind === "change" && next.after.some(backPawn) ||
      next.kind === "defender" && next.missing.type === "pawn" && next.choices.some(s => /[18]$/.test(s))) continue;
    if (next.kind === "ghost" && next.board.find(p => p.square === next.actor)?.type === "pawn" && next.actor[1] !== "2") continue;
    if (visionAnswers(next).length !== count) continue;
    offset++;
    yield next;
  }
}
