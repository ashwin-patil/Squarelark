# Daily Puzzles (SQ-13)

Open **Practice → Daily Puzzles** for three boards, separate from the four- or five-stop Daily adventure. The set can rehearse a familiar board, revisit a recent difficulty, and ask you to apply a learned rule on a new board. When there is not enough evidence for one of those choices, the set shows **Board practice** instead. New explorers can start with one guided square, then try finding squares on a small patch and the full board. No timer or notation is required. Hints are welcome.

The set date is the explorer's local calendar date when the boards were selected, not a 24-hour countdown. Leaving a puzzle preserves solved steps and any saved help; an unfinished board restarts at its prompt. Reloading or playing elsewhere does not change the pinned boards. An unfinished set takes priority over a new date, including after travel. Finish it at your own pace, then open today's set. If you return to a completed local date, the same saved set is still there. **Replay puzzles** lets you try its boards again without changing your journal, progress, or rewards.

The selector uses world activities from the published curriculum and the existing recall projection. A detective revisit needs a current retry or hint-based recall reason from the past seven local calendar days. Transfer requires independently solving the named source and not having seen the authored transfer board. A hint or quick correction is not independent source evidence. A set's date and selection stay fixed, while journal attempts keep the actual visit ID and actual local date at the time of the action. The existing save transaction commits the history row and cursor together; it does not overwrite unsaved progress from another tab.

## Acceptance evidence

| Criterion | Evidence |
|---|---|
| AC-01 | [`daily-puzzles.test.ts`](../tests/app/daily-puzzles.test.ts): cold start, different skills, source/sibling evidence, sparse alternatives, repeat access, timezone travel, and midnight with unfinished work. |
| AC-02 | [`daily-puzzles.spec.ts`](../tests/e2e/daily-puzzles.spec.ts): three boards, hints, saved pause, explorer isolation, offline reload, failed save and retry, and no new credit on replay. [`daily-puzzles.test.ts`](../tests/app/daily-puzzles.test.ts): provenance, same-day solves across two selected dates, backup round trip, and invalid save rejection. |
| AC-03 | [`daily-puzzles.test.ts`](../tests/app/daily-puzzles.test.ts) via `npm run validate:content`: eligible catalog, exact starter answers and both accepted knight trace paths. **Human review pending:** observe whether each prompt communicates one age-appropriate action and whether the explorer recognizes and applies the earlier rule on a different board without being told the answer. |
