# Treasure Traders

Open **Practice → Explore worlds → Treasure Traders**, then look under **Piece values and exchanges**. All 18 examples are open to explore or revisit; they do not move the learner's Journey marker.

| Lesson | Examples | What to notice |
|---|---:|---|
| Match and balance | 7 | Pictures and token piles show the usual material values: pawn 1, knight or bishop 3, rook 5, queen 9. The king is priceless and is never traded. Learners can compare the piles without doing sums. |
| Free Cookie | 4 | Predict which capture can't be taken right back, then watch what happens. A blocked or pinned defender may not be able to reply. |
| Poisoned Cookie | 3 | Predict which tempting capture gives up a bigger pile, then inspect the legal replies before seeing the explanation. |
| Good Deal or Bad Deal | 4 | Watch the capture and reply, then compare the pieces that came off: gain, lose, or trade evenly in material. |

These are approximate values, not scores for pieces and not Lark Stars. A material gain in the illustrated exchange does not mean winning the game or that a capture is safe from every other tactic.

The rook hint points to the pile with five tokens, not to a particular row or arrangement.

## What the boards show

The lesson shows the starting position with file and rank labels readable on light and dark squares in either orientation, marks the chosen capture before the learner reveals it, and shows the actual board after the selected legal reply. Choosing a wrong answer lets the learner retry from the starting position. **Listen** reads the current result and retry guidance aloud. Both colors get examples. Static comparisons never pretend to be chess positions; token piles keep visible outlines in forced-color themes.

The pack uses ordinary captures in positions verified with `chess.js`. The illustrated line stops at one direct reply on the capture square. Authoring validation rejects an example if another capture on that square would extend that line, or if it needs a promotion reply. The activity does not rank unrelated moves, infer safety from the number of defenders, or calculate a best move for the whole game.

## Progress and evidence

The curriculum maps these cards to `treasure.piece-value`, `treasure.safe-capture`, and `treasure.exchange`. Poisoned Cookie and Good Deal or Bad Deal share the exchange concept.

After a saved solve, the result shows newly earned rewards and **Listen** reads them aloud. For a correct capture prediction, Stars and the daily sticker count toward the day you first select **Finish exchange**, even if you retry saving later. You can close a new daily sticker or continue and find it later in Treasure.

Guided cards record demonstrated practice. Free Cookie and Poisoned Cookie lock the chosen capture locally. Leaving before **See what happens** does not change progress for either choice. Selecting **See what happens** records a miss, if any, before revealing the board. Reviewing an independent miss saves hint-level help before showing what happened, so retrying or reloading after that feedback does not count as a fresh independent answer. A correct prediction counts as complete only after the learner sees a legal reply or the no-recapture explanation and selects **Finish exchange**. Leaving before then does not award Stars or advance Practice. Requested hints and demonstrations also persist until completion. Good Deal shows the reply and the pieces taken before asking for a verdict. Treasure Traders is available in Practice and concept recall, but does not change either Daily pool. Replaying a card does not duplicate its existing completion or independent Lark Star award.

| Criterion | Evidence |
|---|---|
| AC-01 | [`treasure-traders.test.ts`](../tests/app/treasure-traders.test.ts) has independent answers and expected legal reply coordinates. |
| AC-02 | [`treasure-play.test.ts`](../tests/app/treasure-play.test.ts) checks reply frames and answer behavior; [`treasure-registration.test.ts`](../tests/app/treasure-registration.test.ts) checks reachability and saved progress; [`treasure-traders.spec.ts`](../tests/e2e/treasure-traders.spec.ts) covers browser interaction and offline replay. See the implementation PR for commands and results at the tested revision. |
| AC-03 | A chess educator and parent/caregiver should review example wording, the visual token comparison, and whether the learner understands that a single material exchange does not decide the game. Automated tests do not establish this. |
