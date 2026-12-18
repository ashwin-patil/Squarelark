# Mini Chess League

Open **Practice → Play: Mini Chess League**. Choose any stage. Take turns on one device or play both colors yourself. The board stays White-facing. White pawns head for rank 8, Black pawns for rank 1. Each side's move uses **one turn**. No timer, computer opponent or rating.

Tap a piece and its new square, drag, or use the arrow keys and Enter. **Get a hint** shows one possible move, not necessarily the best one. **Listen** uses a local English voice when available. An illegal move leaves the board and turn unchanged.

| Stage | Rules | First turn | Goal | Turn limit |
|---|---|---|---|---|
| 1. Pawn crossing | Simplified drill | White | Step forward or capture diagonally. Reach the far edge or take the last opposing pawn. | 10 |
| 2. Knight picnic | Simplified drill | White | Collect two stars by landing on them with L jumps. No captures. | 12 |
| 3. Rook patrol | Simplified drill | White | The rook tries to take all the pawns. The pawns try to reach rank 1 or take the rook. | 16 |
| 4. Bishop or knight? | Simplified drill | Black | Collect two stars without capturing. Compare a diagonal slide with an L jump. Which star can the bishop never reach? | 14 |
| 5. Royal escorts | Legal chess | Black | Help a pawn through. Choose queen, rook, bishop or knight to promote. | 16 |
| 6. The rook net | Legal chess | White | Checkmate with help from your king. What changes if you block the last pawn without giving check? | 18 |
| 7. Two little teams | Legal chess | Black | Coordinate a king, rook, knight and two pawns. Try to promote or give mate. | 24 |

**Drills** have no kings, check or en passant. Reaching the edge ends a pawn race without choosing a piece. No move left? The drill stops. A collected star disappears and only counts on this board.

**Legal chess** uses normal legal moves from a small position. Neither side has castling rights. Keep your king safe and never take the other king. In the last stage, try Black's g7–g5 and White's immediate en passant capture f5–g6. Checkmate means check with no legal reply. No check and no legal move is stalemate, a draw. The League also stops for insufficient material and treats threefold repetition and the 50-move rule as claimed draws. A chess result takes priority over a practice goal. Otherwise, promotion ends practice but does **not** win a chess game. Reaching any turn limit without a result is just a stopping point.

**Leaving and replay.** Restart clears the board's moves and hints. After a move, **Leave board** offers a choice to keep playing or leave without saving. Switching profiles, navigating away or reloading also discards the board. Choose **Replay**, **Next stage** where available, or **Done for now** after a result. No League moves, hints or awards enter the journal, Journey, saved practice, Daily activities or backups. A paused explorer cannot start. For offline play, wait for the device's offline-ready notice.

## Review and handoff

- **AC-01:** [Scenarios and turn rules](../src/miniChessLeague.ts) and [behavior fixtures](../tests/app/mini-chess-league.test.ts) cover movement, alternate replies, chess endings and bounds.
- **AC-02:** [Player](../src/components/MiniChessLeague.tsx) and [browser cases](../tests/e2e/mini-chess-league.spec.ts) cover turns, controls, help, interruption, profiles, offline replay and unchanged saved evidence.
- **AC-03 — pending human chess, family and transfer review.** Check both colors, every start and stop, and whether the move from drills to chess feels gradual. Ask the learner to explain the difference between crossing the board, promotion and mate. Later, set up a different position on a physical board and ask whose turn it is and what they would try without the arrow. Record assistance and anonymized observations, not a learning claim.

**SQ-27 boundary:** these are seven open pass-and-play boards, separate from the world catalog. A future approved design could reuse the validated chess start and board input, but would need its own opponent, complete-game draw and interruption decisions. No such mode or placeholder is included here.
