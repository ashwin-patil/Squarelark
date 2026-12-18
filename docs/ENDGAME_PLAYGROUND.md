# Endgame Playground (SQ-24)

Choose **Practice → Explore worlds → Endgame Valley**. All 18 original boards are open. Start with **Walk with a friend**: help the king take one step, then try the black pieces on **A new neighbor**. Stop after a single idea if you like. A solved exercise is not necessarily a won game.

Tap a piece and its destination, drag, or use arrow keys and Enter. The learner's side stays at the bottom. **Listen** can read the prompt using a local voice when available. Select **Stop audio** or interact with the board to stop narration. The first board in each pair shows an example arrow; the second starts without it. **Get a hint** gives a clue and **Show me** gives one answer, not necessarily the only one.

Promotion uses four picture buttons, never an automatic queen. Canceling clears the selection without recording an attempt. With the keyboard, **Cancel** returns focus to the pawn and **Show reply** returns it to the piece you just moved. Keep using the arrow keys without tabbing back through the page.

## Inventory and rules

The [pack](../content/endgame.json) uses the `endgame-` prefix. The left ID in each pair is guided. A reply below is **one possible move**, not best defense or proof of forced play. Choose **Show reply** to take the other side's turn before making the second move yourself. Nothing plays on a timer.

| Guided / new layout | Aim | What to notice |
|---|---|---|
| `friend` / `neighbor` | Active king | Stand next to your pawn. More than one safe step works. |
| `catch` / `run` | Catch a pawn | Get close; after `f4–f3` / `c4–c5`, capture it. Two bare kings draw. |
| `crown` / `door` | Promote safely | A guarded queen or rook works in **A bigger hat**. In **Leave a door open** a queen stalemates; a rook leaves a move. A lone bishop or knight with its king cannot mate a bare king. |
| `escort` / `guide` | Guard the promotion square first | Rushing lets the other king capture. After `d7–d6` / `g2–g3`, finish with a safe queen or rook. This is not a win announcement. |
| `ladder` / `wall` | Check along a row / column | Either rook can give the requested check. After `g7–g8` / `g6–h6`, keep that fence and use the other rook to mate. Other defenses can change the story. |
| `box` / `close` | Shrink the king's space | Stars count legal king steps before the move. Quietly remove at least one with the queen, then exactly one with the king on the new board. Leave a move and keep the queen safe. |
| `corner` / `net` | Queen and king mate | The queen checks from a protected square. Try `g5–g6` in **A corner hug** to see stalemate; retry with `g5–g7` for checkmate. |
| `face` / `across` | Optional: direct opposition | Leave one empty square between the kings on a row or column. Neither king may enter the gap. This alone does not decide the game. |
| `edge` / `side` | Optional: one-rook finish | The king blocks escape from an edge, and the rook checks from a distance. These are finishes, not a complete mating method. |

**Checkmate** means check with no legal reply: a win. **Stalemate** means no check and no legal move: a draw. Never take a king. A legal move that misses the goal shows the resulting board; **Try again** restores the current turn, not a different puzzle.

## Evidence and limits

**AC-01.** [Rules](../src/endgame.ts) start with [SQ-20's legal position boundary](../src/legalPosition.ts) and enumerate legal moves with the bundled `chess.js`. They check each example reply on the resulting board and require a solvable follow-up. No tablebase, general opponent, castling rights, en passant or forced-line search. [Independent fixtures](../tests/app/endgame.test.ts) replay cooperative histories from standard setup to every exact FEN, including clocks and side, and compare full expected move sets, including alternate branches. Histories are reachability witnesses only. Neither the simpler Pawn Race rules nor Read the Move records are extended.

**AC-02.** [Player](../src/components/EndgamePlayer.tsx), [registration and saved evidence](../tests/app/endgame-registration.test.ts), [browser flows](../tests/e2e/endgame.spec.ts). The six practice concepts are `endgame.active-king`, `endgame.safe-promotion`, `endgame.ladder-mate`, `endgame.queen-and-king`, `endgame.opposition` and `endgame.rook-mate`. These are open-world practice and recall, not new journey stops, legacy badge criteria or Daily boards. An intermediate learner move records `progress`, not a solve. A reply submits nothing. Guided moves count as demonstrated; coaching counts as help. As with other boards, leaving restarts the position but preserves recorded help and progress per explorer. Older builds may not recognize these new IDs; retain a pre-upgrade backup.

**AC-03 — needs human review.** On the PR record the full revision, reviewer role, observations and decision; do not collect child identifiers. A chess reviewer should try both rook orders, early and defended promotion, the underpromotion trap and the two corner results, checking that replies and explanations match the board. A caregiver should try a guided pair and a fresh board in silent play with an emerging reader. Can they tell whose turn it is, use the pictures, show the reply, retry, distinguish a draw from a win, and stop before the optional boards? Note where reading or adult help was necessary. Browser emulation cannot establish this or certify real devices.
