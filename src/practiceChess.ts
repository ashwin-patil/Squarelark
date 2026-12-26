import { Chess, SQUARES, type Move } from "chess.js";
import type { Mission, TreasureMission } from "./engine";
import { notationGame, notationMove, notationTopic } from "./notation";
import { mirrorFile, moveCode, relocateFen, relocations } from "./practiceGeometry";
import type { StrategyMission } from "./strategy";
import type { TreasureExample } from "./treasureTraders";

type Notation = Extract<Mission, { kind: "notation" }>;
type Puzzle = Extract<Mission, { kind: "masters" | "defense" | "mixed" | "endgame" | "strategy" }>;

function* setups(m: Notation) {
  if (m.topic === "en-passant" || m.topic === "captures") {
    for (const [i, file] of [..."abcdefgh"].entries()) for (const neighbor of [i - 1, i + 1]) {
      const other = "abcdefgh"[neighbor];
      if (!other) continue;
      const spare = [file, other].includes("a") ? "h" : "a";
      if (m.topic === "captures") yield [`${other}4`, `${file}5`, spare === "h" ? "Nf3" : "Nc3"];
      else if (m.setup.length === 5) yield [`${spare}3`, `${file}5`, `${spare}4`, `${file}4`, `${other}4`];
      else if ("ah".includes(other)) yield [`${file}4`, `${spare}6`, `${file}5`, `${other}5`];
    }
  } else if (m.topic === "checks") {
    for (const reply of ["d6", "d5"]) for (const next of ["Nf6", "e6", "g6", "a6"]) yield ["e4", reply, "d4", next];
  } else if (m.topic === "pieces" && m.setup.length) {
    for (const reply of ["e5", "c5", "e6", "d6", "g6"]) yield m.setup.with(1, reply);
  } else yield m.setup;
}

function sameNotation(move: Move, model: Move) {
  return move.piece === model.piece && move.captured === model.captured && move.promotion === model.promotion &&
    move.isEnPassant() === model.isEnPassant() && move.isBigPawn() === model.isBigPawn() &&
    move.san.replace(/[a-h]/g, "f").replace(/\d/g, "1") === model.san.replace(/[a-h]/g, "f").replace(/\d/g, "1");
}

export function* notationBoards(m: Notation) {
  const model = notationMove(m);
  const title = `Read ${notationTopic(m).name.toLowerCase()}`;
  if (m.topic === "disambiguation" || m.topic === "promotion" || m.topic === "captures" && !m.setup.length) {
    const game = notationGame(m);
    const moving = game.board().flat().filter(p => p && p.type !== "k");
    const points = moving.flatMap(p => p ? [p.square] : []).concat(model.to);
    for (const at of relocations(points, m.topic !== "promotion")) {
      if (m.topic === "promotion" && at(model.to)[1] !== model.to[1]) continue;
      if (moving.some(p => p && (game.get(at(p.square))?.type === "k" || p.type === "p" && /[18]$/.test(at(p.square))))) continue;
      const next = new Chess(m.fen);
      for (const p of moving) if (p) next.remove(p.square);
      for (const p of moving) if (p) next.put(p, at(p.square));
      if (next.inCheck() || next.isAttacked(next.findPiece({ type: "k", color: game.turn() === "w" ? "b" : "w" })[0], game.turn())) continue;
      const move = next.moves({ verbose: true, square: at(model.from) }).find(candidate =>
        candidate.to === at(model.to) && sameNotation(candidate, model));
      if (move) yield { ...m, fen: next.fen(), san: move.san, title, context: m.context.replaceAll(model.to, move.to) };
    }
  } else for (const setup of setups(m)) {
    const game = notationGame({ ...m, setup });
    for (const move of game.moves({ verbose: true })) {
      if (sameNotation(move, model)) yield { ...m, setup, san: move.san, title };
    }
  }
}

function mirrorText(text: string) {
  return text.replace(/\b[a-h](?=[1-8]\b|-file\b|-pawn\b)/g, file => mirrorFile(file + "1")[0]);
}

function mirrorPlan(plan: StrategyMission["plans"][number]) {
  return { move: moveCode(plan.move, mirrorFile), reply: moveCode(plan.reply, mirrorFile),
    label: mirrorText(plan.label), explanation: mirrorText(plan.explanation) };
}

export function* puzzleBoards(m: Puzzle) {
  if (m.kind === "defense" && m.goal === "castle") {
    const game = new Chess(m.fen);
    const rook = game.findPiece({ type: "r", color: game.turn() === "w" ? "b" : "w" })[0];
    if (rook) {
      for (const square of SQUARES) {
        if (square[0] !== rook[0] || game.get(square) || /[18]$/.test(square)) continue;
        const next = new Chess(m.fen);
        next.put(next.remove(rook)!, square);
        yield { ...m, fen: next.fen() };
      }
    } else if (m.id === "defense-doors") yield { ...m, fen: m.fen.replace("ppp5", "5ppp") };
    else if (m.id === "defense-crowded") yield { ...m, fen: m.fen.replace("RN2K2R", "R3K1NR"),
      hint: "Check every square between the king and each rook." };
    else if (m.id === "defense-return") yield { ...m, fen: m.fen.replace("5PPP/4K2R", "PPP5/R3K3") };
    return;
  }
  // File reflection preserves pawn direction and every legal reply. With no pawns, the other
  // symmetries also work unless the wording specifically teaches a row or a file.
  const symmetric = !/[pP]/.test(m.fen.split(" ")[0]) && m.kind !== "strategy" &&
    !(m.kind === "endgame" && (m.goal === "ladder" || m.goal === "rook"));
  const maps = symmetric ? relocations([], true, true, false) : [mirrorFile];
  for (const at of maps) {
    const fen = relocateFen(m.fen, at);
    switch (m.kind) {
      case "masters": yield { ...m, fen, hint: mirrorText(m.hint), target: m.target && at(m.target),
        replies: m.replies && Object.fromEntries(Object.entries(m.replies).map(([move, reply]) =>
          [moveCode(move, at), moveCode(reply, at)])) }; break;
      case "mixed": yield { ...m, fen, explanation: m.explanation.replace(/\b[a-h][1-8]\b/g, at) }; break;
      case "defense": yield { ...m, fen, target: m.target && at(m.target),
        introduction: m.goal === "capture" ? "Look from the marked knight toward the rook hunting it." : m.introduction }; break;
      case "endgame": yield { ...m, fen, reply: m.reply && moveCode(m.reply, at),
        hint: m.goal === "ladder" ? "Slide a rook left until it sees the king above it."
          : m.goal === "close" ? "Step closer with your king, but do not close both doors."
            : m.goal === "rook" ? "Keep your king still. Give check along the edge." : m.hint }; break;
      case "strategy": yield { ...m, fen, focus: m.focus && at(m.focus),
        plans: [mirrorPlan(m.plans[1]), mirrorPlan(m.plans[0])] } satisfies StrategyMission; break;
    }
  }
}

export function* treasureBoards(m: TreasureMission) {
  const e = m.example;
  if (e.kind === "balance") {
    for (const piece of ["knight", "rook", "pawn"] as const) for (const friend of ["knight", "pawn"] as const) {
      const group = [piece, friend, "pawn"] satisfies typeof e.right;
      for (const [left, right] of [[e.left, group], [group, e.left]]) {
        yield { ...m, example: { ...e, title: "Compare the piles", left, right }, title: "Compare the piles" } satisfies TreasureMission;
      }
    }
  } else if ("fen" in e) {
    const fen = relocateFen(e.fen, mirrorFile);
    const example: TreasureExample = e.kind === "good-deal" ? { ...e, fen, capture: moveCode(e.capture, mirrorFile) }
      : { ...e, fen, choices: e.choices.map(code => moveCode(code, mirrorFile)).reverse() };
    yield { ...m, example };
  }
}
