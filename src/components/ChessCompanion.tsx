import type { Piece } from "../engine";
import styles from "./ChessCompanion.module.css";

const cast = {
  rook: {
    name: "Rolly the rook",
    cue: "Rolly rolls straight along a row or column and cannot turn or jump over pieces.",
    color: "#bfe0bf",
    shape: "M20 14h6v5h5v-5h6v5h5v-5h6v12l-5 5v13H25V31l-5-5Z",
    flourish: "M24 43h20m-16-3h12",
  },
  bishop: {
    name: "Benny the bishop",
    cue: "Benny takes the diagonal and cannot jump over pieces.",
    color: "#eed1ed",
    shape: "M34 10c6 7 15 13 13 21-1 5-6 7-8 9l5 4H24l5-4c-2-2-7-4-8-9-2-8 7-14 13-21Z",
    flourish: "m34 15 6 6M28 39h12",
  },
  knight: {
    name: "Nibbles the knight",
    cue: "Nibbles makes one L-shaped jump: two squares one way and one sideways, even over other pieces.",
    color: "#f7d0ac",
    shape: "M24 43c2-7 6-10 9-16l-8 5-8-4 9-11 9-3 3-5 4 7c7 5 7 16 6 27Z",
    flourish: "m42 19 3 5m-2 2 3 5m-25-3 3 1",
  },
  pawn: {
    name: "Pip the pawn",
    cue: "Pip steps to an empty square straight ahead (or two clear squares from the starting row) and captures one square diagonally forward.",
    color: "#f7de99",
    shape: "M25 43c4-5 6-9 5-13a10 10 0 1 1 8 0c-1 4 1 8 5 13Z",
    flourish: "M28 34h12m-9 4h6",
  },
  queen: {
    name: "Queenie the queen",
    cue: "Queenie glides straight or diagonally and cannot turn or jump over pieces.",
    color: "#cfdafb",
    shape: "m25 43 2-8-7-19 9 5 5-11 5 11 9-5-7 19 2 8Z",
    flourish: "M27 39h14m-25-25 1 2m17-10v1m17 7-1 2",
  },
  king: {
    name: "King Wobble",
    cue: "King Wobble takes one square in any direction but never into check.",
    color: "#bfe3e1",
    shape: "M25 43l2-8c-12-10-9-19 0-17 3 1 5 2 7 5 2-3 4-4 7-5 9-2 12 7 0 17l2 8Z",
    flourish: "M34 9v9m-4-5 8 1M28 39h12",
  },
} satisfies Record<Piece["type"], { name: string; cue: string; color: string; shape: string; flourish: string }>;

export type CompanionReaction = "normal" | "encouragement" | "celebration";

const expressions: Record<CompanionReaction, { face: string; accent: string; label?: string }> = {
  normal: { face: "M31 29h.1m6 0h.1m-6 4q3 3 6 0", accent: "M8 41h7m-4-3v6" },
  encouragement: {
    face: "m30 30 2-1m4 0 2 1m-6 4q2-1 4 0",
    accent: "M10 36v8m-4-4h8m42-10q-1-5-5-6",
    label: "Try again",
  },
  celebration: {
    face: "M30 30q1-3 3 0m3 0q1-3 3 0m-8 3h7q-3 6-7 0",
    accent: "M11 33v10m-5-5h10m40-20v10m-5-5h10m-7 15 4 3",
    label: "You did it",
  },
};

export function companionCue(piece: Piece["type"], movementOnly = false) {
  return movementOnly && piece === "king"
    ? "King Wobble takes one square in any direction. This drill does not test check."
    : cast[piece].cue;
}

export function ChessCompanion({ piece, reaction = "normal", movementOnly }: {
  piece: Piece["type"]; reaction?: CompanionReaction; movementOnly?: boolean;
}) {
  const companion = cast[piece];
  const { face, accent, label } = expressions[reaction];
  return <div className={styles.card} data-testid="chess-companion" data-reaction={reaction}>
    <svg aria-hidden="true" focusable="false" viewBox="0 0 68 52" stroke="currentColor"
      strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d={accent} fill="none" />
      <path d={companion.shape} fill={companion.color} />
      <path d="M24 43h20l3 5H21Z" fill={companion.color} />
      <path d={companion.flourish} fill="none" />
      <path d={face} transform={piece === "knight" ? "translate(2 2)" : piece === "pawn" ? "translate(0 -7)" : undefined} fill="none" />
    </svg>
    <p><strong>{companion.name}{label ? `: ${label}` : ""}</strong><br />{companionCue(piece, movementOnly)}</p>
  </div>;
}
