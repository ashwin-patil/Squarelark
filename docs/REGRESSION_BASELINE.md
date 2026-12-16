# Squarelark regression baseline

[SQ-01 #19](https://github.com/ashwin-patil/Squarelark/issues/19) protects [G1 of #18](https://github.com/ashwin-patil/Squarelark/issues/18) as shipped at [e1dcc7e](https://github.com/ashwin-patil/Squarelark/commit/e1dcc7e63592b3a4639f737c406eb5a4c0d37a47). This is a compatibility reference, not a proposed curriculum or a record of human approval.

## Intended behavior and evidence

| ID | Contract | Executable evidence |
|---|---|---|
| AC-01 | Six worlds stay open. All 164 original activities retain their IDs, skills and guidance. The 50 Daily IDs are a separate pool. A validated addition is allowed; replacing a baseline ID at the same count is not. | [Published ID series](../tests/fixtures/curriculum.ts), [content tests](../tests/app/content.test.ts) (extra jump, substitution, duplicate, unsolvable board), [world cards](../tests/e2e/foundations.spec.ts). |
| AC-01 | Preserve [original rules](CONTENT_AND_RULES.md), including exact sets and traces, blockers, move budgets, valid fork alternatives, deterministic pawn replies and bounded king safety. Keep all 44 notation moves by ID, including promotion choice; notation uses legal SAN, not simplified rules. | [Engine](../tests/app/engine.test.ts) replays solutions and tests incorrect moves independently. [Notation](../tests/app/notation.test.ts) checks coordinates and special-move negatives; [browser examples](../tests/e2e/notation.spec.ts) play all stages. |
| AC-01 | Three four-marker Vision rounds use canonical squares from either side. Parent-called targets cover 64 squares without advancing a round. Free board is unscored. Ten badges require three different independent examples across two sessions; combined badges need both skills. Practice alone is not evidence of a mistake or mastery. | [Engine targets](../tests/app/engine.test.ts), [badge evidence and Vision isolation](../tests/app/learning.test.ts), [parent/free board](../tests/e2e/deferred-curriculum.spec.ts), [orientation, help and reload](../tests/e2e/foundations.spec.ts). |
| AC-02 | Load old explorers without inventing evidence. Keep their settings, help, cursors, history and badge links through backup replacement. Pause and reset affect only the selected explorer. A failed or stale write cannot replace committed data. | [Synthetic saves](../tests/fixtures/progress.ts) and the `saved explorer compatibility` suite in [learning](../tests/app/learning.test.ts); existing [v1 storage](../tests/app/progress.test.ts) and [grown-up controls, stale retry and rescue](../tests/e2e/learning.spec.ts). |
| AC-03 | A new explorer can solve a journey stop, stop voluntarily, finish the next lesson as world practice, reload and resume it as the current journey stop. Only journey completion advances the route. The place resumes, not an unfinished board. | New touch/keyboard loop and existing map, outing and swipe checks in [journey](../tests/e2e/journey.spec.ts). Existing [first adventure](../tests/e2e/first-adventure.spec.ts) covers keyboard travel, help, trophy and replay. |
| AC-03 | Reduced motion still allows completing promotion. Offline play resumes saved progress. An updated worker waits for old windows to close and preserves IndexedDB. | Existing [board input UI-04..07](../tests/e2e/board-input.spec.ts) and both [offline tests](../tests/e2e/offline.spec.ts); no duplicate worker simulation. |
| AC-04 | **Needs human review.** Check that the intended contracts above exclude the bugs below and that the ownership boundaries are workable. | Record reviewer, tested SHA, decision and exceptions in the originating PR. Emulation does not establish physical-device comfort, accessibility or learning outcomes; see the [device checklist](PWA_AND_DEVICE_REVIEW.md). |

## Synthetic save cases (AC-02)

The fixtures use fixed IDs, timestamps and offsets, not learner data. Tests seed `squarelark` / `progress` / `local` directly and import the same records inside the version-1 backup envelope. The envelope version is independent of the state version.

| State | What must survive |
|---|---|
| v1 | Two profiles with undated keepsakes; no invented history, milestones or badges. |
| v2 | Knight badge linked to three completions, Daily at 1/4 with pending hint, paused second explorer. Reject changed skill evidence. |
| v3 | Four completed foundations, black-facing Vision at 1/4 and pending demonstration. Missing mode, coordinate labels and notation stage default to round, visible and basics. Start at the first unfinished stop. |
| v4 | Partial journey, Vision and Daily coexist. Only marker four finishes the Vision stop. A quota failure leaves the old revision and help intact; retry and stale reset cannot double-count or lose work. |
| v4 completed and replayed | The second explorer finishes all 39 stops, then resumes a new run after one stop. Old event IDs cannot advance replay. Numeric positions refer to the original route: migrate before reordering. |

## SQ-02 follow-up: navigation and castle presentation

The following [SQ-02 #20](https://github.com/ashwin-patil/Squarelark/issues/20) regressions were excluded from SQ-01's compatibility checks. The browser cases in [journey.spec.ts](../tests/e2e/journey.spec.ts) now cover the corrected outcomes:

- **AC-01:** Today offers one start action for the shared recommendation. Completing **Follow the lanterns** advances once; deliberately replaying from a world does not advance the journey, even after reload.
- **AC-02:** The first three Vision successes name the next marker, including when swiping or resuming after reload. Only the fourth advances the journey. [Foundations](../tests/e2e/foundations.spec.ts) and [parent/free board](../tests/e2e/deferred-curriculum.spec.ts) cover unchanged practice flows.
- **AC-03:** The castle has one visible tower per explored world, up to six, with duplicate completions adding none. Browser checks cover the visible geometry, accessible description, pennant, and badge windows; human phone/tablet legibility review is still required.

Separately, [SQ-04 #21](https://github.com/ashwin-patil/Squarelark/issues/21) owns diagnostics and validation of journey evidence without a Daily adventure. Loading a valid no-Daily save does not prove that malformed ones are rejected.

## Shared-file owners (AC-04)

| Owner | Boundary |
|---|---|
| [SQ-02 #20](https://github.com/ashwin-patil/Squarelark/issues/20) | Today and navigation in `FieldGuide.tsx` and `src/app/page.tsx`, next-action presentation in `MissionPlayer.tsx`, castle rendering in `ExplorerPages.tsx`. No schema or route changes. |
| [SQ-03 #23](https://github.com/ashwin-patil/Squarelark/issues/23) | Curriculum mapping, `src/curriculum.ts`, `src/engine.ts` and content registration. Agree the stable activity/version boundary with SQ-04; do not reinterpret saved skills. |
| [SQ-04 #21](https://github.com/ashwin-patil/Squarelark/issues/21) | Sole writer for `src/learning.ts`, persistence, backup validation and diagnostics. Own event production in the players and shell after SQ-02 releases overlapping files. |
| [SQ-05 #22](https://github.com/ashwin-patil/Squarelark/issues/22) | Reusable visual and feedback components, `globals.css`, local art and motion alternatives. Coordinate any `FieldGuide.tsx` or reference-screen edits with its preceding owner; no board geometry or gesture changes. |

Serialize shared-file edits, registrations and changelog entries. No task above reorders `src/journey.ts`. Run `python scripts/verify.py` from the root at the final commit; attach exact results and hosted checks to the PR, not to this evolving matrix.
