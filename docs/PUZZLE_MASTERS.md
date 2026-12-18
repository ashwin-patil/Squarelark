# Puzzle Masters

Open **Practice → Explore worlds → Puzzle Masters**. Pick any of 20 warm-ups or 10 stretch puzzles. Read the goal or use **Listen**. Tap a piece and a square, drag, or use arrows and Enter. Ask “What can they do next?” before moving. There is no timer or opponent.

**Get a hint** gives a clue. **Show me** shows one solution, not necessarily the only one. Choose **Not now** to dismiss a suggestion for this atlas visit, **Warm-ups** to step back, **See guided patterns** to visit Pattern Academy, or **Back to Adventure** to return to the same stop. Opening this world does not opt the explorer into harder automatic Practice sets. A world or skill pick is deliberate. Both Daily pools, all 40 Journey stops and the seven unscored League boards stay separate.

## What counts on the board

These [30 original positions](../content/masters.json) use bundled chess.js and standard legal moves, not the simplified games. The side to move faces the learner. Goals describe a local task, not an engine's best move.

| Goal | Try this | Boundary |
|---|---|---|
| Safe captures | **The crooked trail**: compare the two jumps. | Capture a non-pawn with no legal immediate recapture on the landing square. |
| Saving a piece | **Thread the trees**: check the file before jumping. | Move the threatened piece out of immediate capture without checking or capturing. |
| Active pieces | **Through the bustle**: either rook can move to d1. | Quietly move a knight to one of the four central squares or a rook to a different pawn-free file. The moving piece must be safe for the next turn. These three non-mate tasks leave play open. |
| Finding mate | **Two paths home** has two immediate mates. **Twin beacons**, **Shadow steps** and **Firefly watch** need two learner moves. | No mate in one on a two-move board. Each accepted first move has at least one legal defense and a mate after **every** defense, not necessarily the same finish. Play out one example. |
| Checking combinations | **A bend ahead** and **Under the arch**: give check, then take the queen safely in the illustrated line. | An example is not a guarantee. In **Under the arch**, after ...Re8+ and Kd4 the rook can take the queen safely. Kd2 instead lets the king take back. |

**Show reply** illustrates the other side's legal response. Only the learner's moves enter the journal. The first correct move in a line saves progress, not completion. **Pause puzzle** or leave; after reload choose the same explorer and **Resume** in Puzzle Masters to see the reply and play the second move. Help carries through both moves. A miss saves coaching before revealing the clue. A failed write can be retried without a second award. Normal completion, independent and first-world challenge award rules apply; assisted completion can earn participation and challenge stars but not independent credit.

The new `mastersMove` field is required only for these v7 events. Old saves need no new history. Keep a [pre-update backup](CONTENT_AND_RULES.md#backup-safety): an older build cannot read these activities. Use a permanent local profile and wait for offline readiness before disconnecting; temporary play cannot survive reload. After an unrelated edit in another tab, choose **Read latest saved progress** and retry the same move. A changed explorer, reset, pause, different Practice turn, new attempt on this board or changed help closes the stale lesson instead.

## Why suggest a stretch puzzle?

**Grown-ups → Skill progress → Optional Puzzle Masters** shows the counts, dates and journal links per concept. This is a product hypothesis, **not measured proficiency**. It never uses age, stars, rank or badges, grants access or takes rewards away.

- In journal order take the latest classified attempt per distinct piece layout, then the five most recent such layouts per concept. Use today and the previous 29 local calendar dates. Exclude future dates, unclassified legacy records, progress rows and guided cards. A later miss or assisted attempt replaces a success on that layout.
- Require five layouts, at least four independent solves as classified by [recall](../src/recall.ts), and at least two dates among those solves. Help, quick corrections and demonstrations cannot supply independent evidence.
- At least one of those solves must be the first recorded attempt on a linked new layout after an independent source, also in the window. A line's first move fixes its source; a clean finish counts once. Earlier attempts, even outside the window, prevent a repeat from being fresh. After a clock correction, future-dated attempts still mark boards as seen and preserve the order of moves, but cannot supply solves or sources for today's advice. Viewing without an attempt and help given in person are not observable. The app cannot certify unfamiliarity outside its journal.
- The [projection](../src/advanced.ts) groups the four goals above; combinations count with safe captures. It also includes `defense-leaves` and `strategy-protect-a-friend-apply` for rescue, `strategy-knight-room-apply` and `strategy-open-file-apply` for activity, `climb-acorn` for material, and `climb-rain` and `climb-dawn` for mate. Strategy comparisons are guided; even their independent follow-ups alone cannot establish transfer. Only verified transfer links from recall count.
- With sparse evidence or after a long break, try a warm-up. For ready concepts the atlas suggests the first untried stretch puzzle with no pending help and an independent linked example among the five layouts. If none fits, pick a board yourself. Any board remains selectable. Recomputing can change the advice without modifying past evidence.

## Review for [SQ-25](https://github.com/ashwin-patil/Squarelark/issues/43)

| ID | Evidence or decision needed |
|---|---|
| AC-01 | [Controlled histories](../tests/app/advanced.test.ts) and [caregiver browser flow](../tests/e2e/masters.spec.ts): boundary, repeats, help, missing source, breaks and isolation. |
| AC-02 | [Independent first moves](../tests/fixtures/masters.ts), cross-checked with Python chess 1.11.2 during authoring; [legal branch tests](../tests/app/masters.test.ts) enumerate defenses, alternatives, immediate mates and refutations. No Python chess runtime dependency or proof of historical reachability. |
| AC-03 | [Browser flows](../tests/e2e/masters.spec.ts) and [saved move tests](../tests/app/advanced.test.ts): keyboard, touch, reduced motion, offline return, help, pause, failed save and duplicate credit. |
| AC-04 | **Needs human review.** Educator: compare the five examples above, including Kd2, and judge difficulty, cues and explanations. Caregiver: inspect a source and transfer, explain a changed suggestion, try help and find the easier route. Record decisions and any changes needed on the PR. Physical device and assistive technology checks remain separate. |
