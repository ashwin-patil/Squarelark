# Keep historical saves independent of current writers

Deleting new fields from a freshly exported profile can hide a compatibility break. If both the writer and the reader switch a skill mapping or reorder a route, a round trip can pass while the original backup no longer loads or resumes the wrong activity.

Build [synthetic wire records](../../tests/fixtures/progress.ts) from fixed historical IDs, event links and route positions. Exercise both the storage reader and backup importer, check the original evidence **before** rewriting, then save and reload. When the live route changes, keep the old fixture and test the migration rather than regenerating its positions from the new route.
