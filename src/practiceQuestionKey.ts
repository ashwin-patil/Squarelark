import { fluencyDrill, isFluency, type Mission, type Piece } from "./engine";
import { fluencyPositionKey } from "./movementFluency";
import { notationGame } from "./notation";
import { academyGame, openingCardFor } from "./openingAcademy";
import type { VisionCard } from "./visionLab";

const layout = (pieces: readonly Piece[]) => pieces.map(p => `${p.square}:${p.type}:${p.color}`).sort();
const shape = (pieces: readonly Piece[]) => pieces.map(p => `${p.square}:${p.type}`).sort();
const position = (fen: string) => fen.split(" ", 4).join(" ");

function labTask(card: VisionCard) {
  switch (card.kind) {
    case "rebuild": return [shape(card.board)];
    case "change": return [shape(card.board), shape(card.after)];
    case "pattern": return [shape(card.board), card.transform, card.choices.map(choice => shape(choice.board)).sort()];
    case "ghost": case "safe": return [layout(card.board), card.actor, card.choices.toSorted()];
    case "defender": return [layout(card.board), card.target, card.missing.type, card.missing.color, card.choices.toSorted()];
  }
}

// Compare what is on the board and what the player has to do, not how it was selected or described.
function boardAndTask(m: Mission) {
  switch (m.kind) {
    case "piece": return [m.answer];
    case "coordinate": return [m.objective, m.value, m.region.toSorted()];
    case "movement":
      if (!isFluency(m)) return [m.objective, m.piece, m.from, m.choices.toSorted()];
      if (m.task.kind === "trace" && !m.occupants.length && (m.piece !== "pawn" || m.side === "white")) {
        return ["trace", m.piece, m.from, [m.task.to]];
      }
      return [fluencyPositionKey(fluencyDrill(m))];
    case "knight": case "rook": case "bishop": return [layout(m.pieces), m.from, m.targets.toSorted(), m.capture, m.maxMoves];
    case "pawn": return [layout(m.pieces), m.maxTurns];
    case "danger": return [layout(m.pieces)];
    case "fork": return [layout(m.pieces), m.from];
    case "interaction": case "tactic": return [layout(m.pieces), m.from, m.topic, m.target];
    case "vision-lab": return [m.card.kind, ...labTask(m.card)];
    case "notation": {
      const game = notationGame(m);
      return [position(game.fen()), m.san, m.annotation, m.result, m.topic === "numbers" ? game.moveNumber() : null,
        m.topic === "annotation-nuance"];
    }
    case "treasure": {
      const e = m.example;
      if (e.kind === "match") return [e.kind, e.piece];
      if (e.kind === "balance") return [e.kind, e.left.toSorted(), e.right.toSorted()];
      return [e.kind, position(e.fen), e.kind === "good-deal" ? e.capture : e.choices.toSorted()];
    }
    case "defense": return [position(m.fen), m.goal, m.target];
    case "endgame": return [position(m.fen), m.goal, m.reply];
    case "mixed": return [position(m.fen), m.goal];
    case "opening": {
      const card = openingCardFor(m.id, m.history);
      if (card.kind === "setup") return [card.task, card.task === "first" ? null : card.squares.toSorted()];
      return [position(academyGame(card.history).fen()), card.introReply,
        card.turns.map(turn => [turn.choices.map(c => c.move).sort(), turn.reply])];
    }
    case "strategy": return [position(m.fen), m.idea, m.focus, m.plans.map(p => [p.move, p.reply]).sort()];
    case "masters": return [position(m.fen), m.goal, m.target, Object.entries(m.replies ?? {}).sort()];
  }
}

export function practiceQuestionKey(mission: Mission): string {
  return JSON.stringify([mission.kind, ...boardAndTask(mission)]);
}
