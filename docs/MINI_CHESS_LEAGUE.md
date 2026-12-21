# Mini Chess League

Open **Practice → Play: Mini Chess League**. Choose any stage. No timers, ratings, saved matches or awards.

## Dots and rings

Select a piece by tapping it, starting a drag or pressing Enter. **Dots** mark empty landing squares. **Rings** go around pieces you can take. The square names say which is which, and **Listen** includes the explanation. All choices for the piece count equally, even when only one would win. Try picking a different piece, or select the same one again to clear the marks.

**Only these boards show automatic moves:** pass-and-play stages **1–7** for the side to move, and full chess **8–9** on your turn. Stage **10** has none unless you choose **Switch to help**, which changes the game to stage 9. Lesson boards, movement and identification tasks, Vision, recall, independent attempts and assessed puzzles never use this preview.

The active explorer must have solved a movement activity **independently with that kind of piece**. Recognition, skipping an introduction, copying a guide, using help, a quick correction, points and other explorers' turns don't qualify. This never locks a piece or stage. Seeing the marks counts as guidance in the full-game summary, not evidence of learning.

The marks follow **this board's rules**. In the simplified star drills you can land on a star but never take a piece. In chess, castling marks the king's destination. Promotion shows one destination before you choose a piece. For en passant, the ring goes around the pawn you take, but you land on the empty dot beside it. Both squares are named.

## Stages 1–7: take turns

Take turns on one device or play both colors yourself. The board stays White-facing. White pawns head for rank 8, Black pawns for rank 1. Each side's move uses **one turn**. No computer opponent here.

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

## SQ-26 review and handoff

- **AC-01:** [Scenarios and turn rules](../src/miniChessLeague.ts) and [behavior fixtures](../tests/app/mini-chess-league.test.ts) cover movement, alternate replies, chess endings and bounds.
- **AC-02:** [Player](../src/components/MiniChessLeague.tsx) and [browser cases](../tests/e2e/mini-chess-league.spec.ts) cover turns, controls, help, interruption, profiles, offline replay and unchanged saved evidence.
- **AC-03 — pending human chess, family and transfer review.** Check both colors, every start and stop, and whether the move from drills to chess feels gradual. Ask the learner to explain the difference between crossing the board, promotion and mate. Later, set up a different position on a physical board and ask whose turn it is and what they would try without the arrow. Record assistance and anonymized observations, not a learning claim.

## Stages 8–10: full chess on this device

Choose White or Black. Your pieces start nearest you; White always moves first. **Freddie Frog** (Friendly) likes captures, the center and developing pieces. **Professor Owl** (Think ahead) also looks for immediate mate and checks whether the moved piece can be taken back. Neither promises best play or represents a rating. Wait for the offline-ready notice before disconnecting.

| Stage | How to play |
|---|---|
| 8. Start together | Try any legal move. Look at one idea at a time, with check and attacks first. After your fourth turn, stop or continue from that board with optional help. This is guided play, not a win. |
| 9. Play with help | **What changed?** describes the last move. **Show one move** shows a legal idea and a reason, not the only answer. You still make the move. |
| 10. Play my way | No hints. **Switch to help** enables stage 9 without moving a piece. Seeing move marks or using either help button counts as guidance, even if you choose a different move. |

Tap, drag or use arrows and Enter. Read the turn, last move and check announcement or use **Listen**. To castle, move the king two squares; the rook follows. En passant is only available immediately after the double pawn move. Choose queen, rook, bishop or knight at promotion and keep playing unless the position ends the game. There is no turn limit. Mate wins before any draw. Stalemate and insufficient material draw. Here we automatically claim a draw on the third occurrence of a position (same side, castling rights and legal en passant options) or after 50 moves **each** without a capture or pawn move. This is a teaching convention, not tournament adjudication.

**Pause** keeps the game only in this open page. Hiding it pauses too; choose **Resume** when ready. If the opponent cannot move because of a device error, choose **Retry** or **Done**. Confirm leaving a live game to discard it. Leaving, switching explorer, closing or reloading loses the game, even when paused. No backup includes it. After a result choose **Replay** for a fresh game with the same setup or **Done for now**. The guidance summary is for this game only; it never awards or proves learning.

## SQ-27 evidence

- **AC-01:** [Owner decision on design v1](https://github.com/ashwin-patil/Squarelark/issues/45#issuecomment-7848376828), [technical boundary](ARCHITECTURE.md#local-full-chess) and [distributed chess.js notice](../public/chess-js-license.txt).
- **AC-02:** [Controller and opponent fixtures](../tests/app/full-chess.test.ts) cover legal histories, special moves, draw priority, decisions, interrupted turns and guidance.
- **AC-03:** [Browser scenarios](../tests/e2e/full-chess.spec.ts) cover both orientations, assistance, interruption, offline play, temporary profiles and replay. See the originating PR for revision-bound commands and size change. [Physical measurements](PWA_AND_DEVICE_REVIEW.md#full-chess-device-check) remain a separate gate.
- **AC-04 — needs human review:** Ask a chess reviewer to check legal responses, difficulty, the wording of attack and move explanations, and draw timing. Ask a caregiver to observe whether the learner can identify whose turn it is, request help and stop voluntarily. Record anonymous observations, help needed, date and reviewer role on the issue or PR, not a rating or proficiency claim.

## Guided move review ([#121](https://github.com/ashwin-patil/Squarelark/issues/121))

| Criterion | Implementation and evidence |
|---|---|
| AC-01 | [Recall's independent movement set](../src/recall.ts), [active explorer](../src/app/page.tsx) and [allowlist](../src/guidedMoveCues.ts). [Unit cases](../tests/app/guided-move-cues.test.ts) compare before/after evidence, different pieces and explorers, and guided versus independent games. |
| AC-02 | [Move projection](../src/guidedMoveCues.ts) takes destinations from [League](../src/miniChessLeague.ts) or [Full Chess](../src/fullChess.ts). [Chess fixtures](../tests/app/guided-move-cues.test.ts) compare complete sets, restrictions and special moves. |
| AC-03 | [Board labels and marks](../src/components/board/Board.tsx), [League](../src/components/MiniChessLeague.tsx) and [Full Chess](../src/components/FullChess.tsx). [Browser scenarios](../tests/e2e/guided-move-cues.spec.ts) cover input, resets, orientation, switching help, interruptions, profile isolation and unchanged progress. |
| AC-04 | **Independent chess and visual review pending.** On phone and tablet, check `guided-pawn.png` (Pawn crossing, c5) and `guided-black-pawn.png` (Royal escorts, b7) from the browser run. Repeat with each available palette. Check both square shades, edge labels, focus, selection, star targets, last move and result markers. Ask what each shape means before offering help. |

**Current media:** No changes for these cues. The [guide illustrations](images/) have no selected League board. The [poster](media/first-trip.png) and [walkthrough sequence](media/first-trip.md) show first lessons and Daily Puzzles, not eligible play. The path and tap guides in the film are not move previews. No frame replacement is needed for [#120](https://github.com/ashwin-patil/Squarelark/issues/120); archived evaluation screenshots stay untouched.
