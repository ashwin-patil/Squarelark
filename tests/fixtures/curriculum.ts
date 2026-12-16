// Published v1 IDs and evidence, independent of the live catalog and registration order.
export const notationMoves = {
  pawns: ["e2e4", "d2d4", "c2c4"],
  pieces: ["g1f3", "f1b5", "f1e1", "d1d2", "g1f2"],
  captures: ["e4d5", "b1b4", "c3f6", "d5e4"],
  checks: ["e1e8", "f1b5", "d8h4", "h5f7"],
  disambiguation: ["b1d2", "a1a2", "a1c3"],
  promotion: ["a7a8q", "h2h1r", "g7h8b", "a7a8n"],
  castling: ["e1g1", "e1c1", "e8g8", "e8c8"],
  "en-passant": ["e5d6", "d4e3", "b5a6"],
  numbers: ["e2e4", "e7e5", "g1f3"],
  results: ["h5f7", "d8h4", "e6f7", "d2d4"],
  annotations: ["e2e4", "a2a3", "g1f3", "f2f3"],
  "annotation-nuance": ["b2b4", "g2g4", "c2c4"],
};

export const recognition = ["knight", "rook", "bishop", "pawn", "queen", "king"];
export const rounds = [["a4", "b4", "h8", "f2"], ["h1", "c6", "a8", "e3"], ["a1", "g7", "d5", "f8"]];

function series(prefix: string, count: number, skill = prefix, guidedFirst = false) {
  return Array.from({ length: count }, (_, i) => ({
    id: `${prefix}-0${i + 1}`, skill, guided: guidedFirst && i === 0,
  }));
}

export const originalDaily = [
  ...series("piece", 6, "pieces"), ...series("square", 6, "board", true), ...series("knight", 8),
  ...["rook", "bishop", "danger", "fork", "pawn"].flatMap(kind => series(kind, 6)),
];

export const originalWorlds = [
  ...originalDaily,
  ...series("file", 3, "board", true), ...series("rank", 3, "board", true),
  ...series("shade", 2, "board", true), ...series("place", 2, "board"),
  ...recognition.flatMap(piece => series(`move-${piece}`, 4, `movement-${piece}`, true)),
  ...["attack", "defend", "trade", "gambit"].flatMap(topic => series(`interaction-${topic}`, 3)),
  ...["pin", "skewer", "battery", "discovered", "check", "checkmate", "stalemate", "king-safety"]
    .flatMap(topic => series(`tactic-${topic}`, 3)),
  ...Object.entries(notationMoves).flatMap(([topic, moves]) => series(`notation-${topic}`, moves.length, `notation-${topic}`, true)),
];
