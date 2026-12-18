# Record visible solutions as assisted practice

When a lesson shows its solution by design, treat the completion as assisted even if the learner never presses a help button. Enforce this from the activity definition at the point that writes learning evidence, not just in the player. A revealed answer is useful practice but cannot demonstrate independent mastery.

A recall-tracked concept needs an eligible unguided exercise alongside its guided cards. When assisted practice comes due on a return visit, the scheduler excludes guided cards; a guided-only concept has no board to offer. The [Opening Academy copy/return fixture](../../tests/app/opening-academy.test.ts) checks that a copy preserves assisted credit and recommends a principle board without visible solutions.

If older records already awarded a badge under a different rule, keep their original history and badge evidence readable. Apply the corrected rule to new award decisions separately. The [v2 history regression](../../tests/app/learning.test.ts) exercises both paths for the guided Board Explorer square.
