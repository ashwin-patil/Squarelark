# Squarelark delivery plan

**Outcome:** A phone- and tablet-first, local-first chess adventure that begins with piece and board familiarity, then grows into short tactical missions. **Your first chess moves, at your pace.**

| Milestone | Scope |
|---|---|
| M0 | Owner scope approval, PRD, bounded originating implementation issue. |
| M1–M2 | Static app foundation and first playable slice: profiles, two guided foundations, six knight activities, hints, replay, local rewards and parent summary. |
| M3 | Finish foundations and all eight activity types, targeting 50 validated activities. |
| M4 | Adaptive adventures, history, skill-linked mastery, non-resetting practice calendar, and parent backup/control. |
| M5 | Production offline caching, installability, updates and resilience. |
| M6 | Human UX/learner review, representative real-phone/tablet verification, and separate brand and release approvals. |

The owner expanded [the same originating task](https://github.com/ashwin-patil/Squarelark/issues/2) on December 13, 2026 to include the remaining MVP and authorized a push and PR. [The PRD](https://github.com/ashwin-patil/Squarelark/issues/1) remains the product context. M1-M5 now have implementations and automated checks; M6's human, legal and physical-device judgments remain open. This does not authorize bypassing the standing human merge gate or public deployment.

| Criterion | Evidence to review |
|---|---|
| AC-01 | `tests/e2e/first-adventure.spec.ts`: first trail, completion, reload, profile switch. Initial-readiness delivery diagnosis and preview-server regression are documented in [offline/device evidence](PWA_AND_DEVICE_REVIEW.md). |
| AC-02 | `tests/app/content.test.ts`: orientation; first-adventure browser journey: arrow keys, tap, portrait/landscape. Physical touch accuracy and accessibility judgment need human review. |
| AC-03 | `src/engine.ts`, `tests/app/engine.test.ts`: sliding blockers, captures, jumps, danger sets, alternative forks, pawn replies/passes/promotion/draws. |
| AC-04 | `content/first-adventure.json`, `content/worlds.json`, `tests/app/engine.test.ts`: exact 50 allocation, schema negatives, bounded routes reach the real objective. |
| AC-05 | First trail and extended mission UI; event assistance/idempotency and completed-route versus failed-attempt scoring in `tests/app/learning.test.ts`. Copy judgment needs human review. |
| AC-06 | `ensureAdventure` in `src/learning.ts`; deterministic selection, four/five stops, discovery limit, cursor, midnight, natural-finish and post-completion frustration-window tests. |
| AC-07 | `recordEvent`, badge evidence, `saveLearning`; distinct independent/session evidence, retries and transaction conflict tests. |
| AC-08 | Parent controls, `src/learning.ts`, storage and browser tests: schema migration, backup validation, latest-saved cross-tab export, separate temporary-play rescue, exact UTF-8 byte limit, explicit replacement/reset/delete, pause and settings. |
| AC-09 | `scripts/build.mjs`, `scripts/service-worker.js`, `src/pwa.tsx`, `tests/e2e/offline.spec.ts`: production offline reload/play and waiting-worker upgrade with preserved progress. `scripts/serve.py` and `tests/test_preview_server.py` accommodate concurrent page/cache asset connections in the local preview. |
| AC-10 | Local assets/manifest, optional local speech, first-adventure request capture; no account/analytics/backend. Backups leave the device only through explicit download. |
| AC-11 | UI work requested with `gpt-6.2-astra`, `high`; browser screenshots/keyboard checks are evidence, not visual or comprehension approval. |
| AC-12 | [Device review matrix](PWA_AND_DEVICE_REVIEW.md): all real-device checks remain needs-human-review. |
| AC-13 | Squarelark working name retained; original provisional icon, not final logo approval or trademark clearance. Launch markets and legal review remain open. |
| AC-14 | `project.config.json`, `scripts/verify.py`, hosted Verify and PR Policy; integrates the reviewed explicit application mappings from PR #9 while retaining five app commands. `playwright.config.ts` retains failed-test console/network traces in browser evidence. Exact tested revision, policy checkout SHA and live path/criteria counts belong on PR #3/run logs. Human acceptance and merge approval remain open. |
| AC-15 | Six piece identities, six board games, guided first trail, no-mastery introduction overrides; curriculum/content tests. Beginner comprehension needs human review. |
| AC-16 | Captured profile IDs, isolated history/awards/adventures, switching/rename/delete/restore tests. |
| AC-17 | `practice`, `weekKey`, milestone ledger; unique local dates, Monday weeks/year boundary, breaks and restore-deduplication tests. |
| AC-18 | History includes title/skill snapshot and assistance; badges link to validated independent evidence, participation is separate. Parent interpretation needs human review. |

The hosted Verify job retains browser artifacts under `squarelark-browser-evidence`. For a local run, use `test-results/`. No evidence from a prior revision substitutes for a run after the latest commit.

The final PR records exact commands, exit codes, full tested SHA and hosted check links. `needs-human-review` is not an automated pass. No public deployment or merge has been performed by this implementation.
