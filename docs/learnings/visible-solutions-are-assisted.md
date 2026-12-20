# Record visible solutions as assisted practice

When a lesson shows its solution by design, treat the completion as assisted even if the learner never presses a help button. Enforce this from the activity definition at the point that writes learning evidence, not just in the player. A revealed answer is useful practice but cannot demonstrate independent mastery.

A recall-tracked concept needs an eligible unguided exercise alongside its guided cards. Distinguish a demonstrated attempt on an unguided board from completing an authored guide: the former can call for one guided return, while the latter must not loop back into another guide. The [Opening Academy fixture](../../tests/app/opening-academy.test.ts) covers return after a copy; the [Daily Puzzles fixture](../../tests/app/daily-puzzles.test.ts) covers guide-first reinforcement after **Show me** and a later unseen board that doesn't claim transfer credit.

If older records already awarded a badge under a different rule, keep their original history and badge evidence readable. Apply the corrected rule to new award decisions separately. The [v2 history regression](../../tests/app/learning.test.ts) exercises both paths for the guided Board Explorer square.

A write can preserve assisted credit while the screen still shows stale help. If a background save conflicts, check that the same turn is still current before comparing its effective saved help. When it changed, reset the player's draft so the authoritative clue is visible before a new answer. If it did not change, keep the deliberate retry. The [Daily Puzzles conflict regressions](../../tests/e2e/daily-puzzles.spec.ts) exercise both paths.
