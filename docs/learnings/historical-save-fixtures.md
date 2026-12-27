# Keep historical saves independent of current writers

Deleting new fields from a freshly exported profile can hide a compatibility break. If both the writer and the reader switch a skill mapping or reorder a route, a round trip can pass while the original backup no longer loads or resumes the wrong activity.

Build [synthetic wire records](../../tests/fixtures/progress.ts) from fixed historical IDs, event links and route positions. Exercise both the storage reader and backup importer, check the original evidence **before** rewriting, then save and reload. When the live route changes, keep the old fixture and test the migration rather than regenerating its positions from the new route.

Current-state validation may require every earned badge to be present. Deleting a badge from a newly generated profile is not a valid way to model an old pending award: restoration can reject the save, enter temporary play, and make navigation locators time out. The fixed version-6 `pendingRookBadge` wire fixture and its storage/import regression model that historical boundary without weakening current validation. The capture-promotion browser test verifies the award after restoration in both device projects.

Check consumers that count rows, too. Collapsing a practice/completion pair into one solve can change which activities appear next even if every badge still matches. Compare equivalent old and new play against a fixed expected selection, including a mixture of old and new entries. Keep any compatibility weighting local to the legacy consumer; never manufacture journal rows or infer mistakes from adjacency. See the [Daily parity test](../../tests/app/learning.test.ts).

When replay retains history, a single current route version cannot interpret every position. Pin the old order by stable ID and carry the version boundary across replay. Test a mixed history where the same numeric position means different activities in different runs, including rejection when the boundary is moved. See the [v5 replay case](../../tests/app/learning.test.ts) and [route mapping](../CONNECTED_JOURNEY.md#restoring-an-explorer-sq-07).

A reset can recreate the same route, run and position while invalidating a pending answer. A storage revision detects the conflicting write but cannot tell a reset from a rename. Test [both changes in a second tab](../../tests/e2e/learning.spec.ts) at the first stop, with and without saved help, and distinguish resets without changing historical run numbers.

For generated questions, compare [the task resolved from the saved event](../../tests/app/practice-baseline.test.ts), not the request seed, activity ID or answer. Exclusions can advance a seed, several seeds can name one board, and the same move can solve different positions. Test a changed opening reply with an unchanged accepted move and a replay that must restore the exact reply. This distinguishes variety from a broken replay without requiring a different answer on every board.
