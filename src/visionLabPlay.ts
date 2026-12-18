import type { Assistance } from "./learning";
import { relocateFluencyPiece } from "./movementFluency";
import { squareSchema, type Piece } from "./movementGeometry";
import { matchesVisionAnswer, visionAnswers, visionBoard, type VisionAnswer, type VisionCard } from "./visionLab";

type LabHelp = Exclude<Assistance, "independent">;
type PatternId = Extract<VisionAnswer, { kind: "pattern" }>["value"];
type PieceChoice = Omit<Piece, "square"> | "erase";
export type VisionLabState = {
  phase: "ready" | "observe" | "answer" | "show" | "complete";
  help: Assistance;
  pieces: Piece[];
  square: string | null;
  pattern: PatternId | null;
};
type Input =
  | { type: "look" | "hide" | "return-to-answer" | "replay" | "clear" | "completed" }
  | { type: "square"; square: string; piece?: PieceChoice }
  | { type: "pattern"; id: PatternId }
  | { type: "acknowledged-help"; mode: LabHelp };

export function strongerVisionHelp(previous: Assistance, incoming: Assistance): Assistance {
  if (previous === "demonstrated" || incoming === "demonstrated") return "demonstrated";
  return previous === "hinted" || incoming === "hinted" ? "hinted" : "independent";
}

export function beginVisionLab(card: VisionCard, help: Assistance = "independent"): VisionLabState {
  return {
    phase: card.kind === "rebuild" || card.kind === "change" ? "ready" : "answer",
    help, pieces: [], square: null, pattern: null,
  };
}

export function visionLabTransition(card: VisionCard, state: VisionLabState, input: Input): VisionLabState {
  switch (input.type) {
    case "look":
      return state.phase === "ready" ? { ...state, phase: "observe" } : state;
    case "hide":
      return state.phase === "observe" ? { ...state, phase: "answer" } : state;
    case "return-to-answer":
      return state.phase === "show" ? { ...state, phase: "answer" } : state;
    case "acknowledged-help":
      return state.phase === "answer" ? {
        ...state, help: strongerVisionHelp(state.help, input.mode),
        phase: input.mode === "demonstrated" ? "show" : "answer",
      } : state;
    case "completed":
      return evaluateVisionLab(card, state)?.outcome === "completed" ? { ...state, phase: "complete" } : state;
    case "replay":
      return state.phase === "complete" ? beginVisionLab(card, state.help) : state;
    case "clear":
      return state.phase === "answer" ? { ...state, pieces: [], square: null, pattern: null } : state;
    case "pattern":
      return state.phase === "answer" && card.kind === "pattern" && card.choices.some(choice => choice.id === input.id)
        ? { ...state, pattern: input.id } : state;
    case "square": {
      if (state.phase !== "answer" || card.kind === "pattern" || !squareSchema.safeParse(input.square).success) return state;
      if (card.kind === "rebuild") {
        if (!input.piece) return state;
        const remaining = state.pieces.filter(piece => piece.square !== input.square);
        const pieces = input.piece === "erase" ? remaining : [...remaining, { ...input.piece, square: input.square }];
        return { ...state, pieces };
      }
      if (card.kind !== "change" && !card.choices.includes(input.square)) return state;
      return { ...state, square: state.square === input.square ? null : input.square };
    }
  }
}

function labAnswer(card: VisionCard, state: VisionLabState): VisionAnswer | null {
  if (card.kind === "rebuild") return state.pieces.length ? { kind: "placement", pieces: state.pieces } : null;
  if (card.kind === "pattern") return state.pattern ? { kind: "pattern", value: state.pattern } : null;
  return state.square ? { kind: "square", value: state.square } : null;
}

export function evaluateVisionLab(card: VisionCard, state: VisionLabState, savedHelp: Assistance = "independent") {
  const answer = state.phase === "answer" ? labAnswer(card, state) : null;
  if (!answer) return null;
  return {
    outcome: matchesVisionAnswer(card, answer) ? "completed" as const : "wrong-answer" as const,
    assistance: strongerVisionHelp(state.help, savedHelp),
  };
}

export function visionLabView(card: VisionCard, state: VisionLabState) {
  const { phase, square, pieces, pattern } = state;
  const show = phase === "show";
  const answers = show ? visionAnswers(card) : [];
  const shownSquares = answers.flatMap(answer => answer.kind === "square" ? [answer.value] : []);
  const shownPatterns = answers.flatMap(answer => answer.kind === "pattern" ? [answer.value] : []);
  let board = phase === "ready" ? [] : phase === "observe" || (show && card.kind === "rebuild")
    ? visionBoard(card, "observe") : card.kind === "rebuild" ? pieces : visionBoard(card, "answer");
  if (phase === "complete" && square) {
    if (card.kind === "defender") board = [...board, { ...card.missing, square }];
    if (card.kind === "ghost" || card.kind === "safe") {
      const actor = card.board.find(piece => piece.square === card.actor);
      if (!actor) throw new Error(`Unknown actor: ${card.id}`);
      board = relocateFluencyPiece(card.board, actor, square);
    }
  }
  const selected = show ? shownSquares : square ? [square] : [];
  const marked = "choices" in card && card.kind !== "pattern" ? card.choices : [];
  return {
    phase, board: [...board], selected, marked, pattern, shownPatterns, shownSquares,
    hasAnswer: labAnswer(card, state) !== null,
  };
}
