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

M1–M2 acceptance IDs retain their plan meanings within the first-slice scope. M3–M6 are not delivered by this implementation. Product scope and first-slice issue are tracked separately in [the PRD](https://github.com/ashwin-patil/Squarelark/issues/1) and [the originating task](https://github.com/ashwin-patil/Squarelark/issues/2).

| Criterion | Evidence to review |
|---|---|
| AC-01, AC-15 | Foundation-to-knight journey and refresh in `tests/e2e/first-adventure.spec.ts`; beginner comprehension requires human review. |
| AC-02 | Orientation test in `tests/app/content.test.ts`; keyboard and phone/tablet emulation in the journey; physical devices require human review. |
| AC-04 | Catalog and validator in `content/first-adventure.json` and `src/game.ts`; negative fixtures in `tests/app/content.test.ts`. |
| AC-05 | Assistance and replay in the journey and `tests/app/progress.test.ts`; feedback tone requires human review. |
| AC-10 | Browser request capture in the journey exercises core play, excluding optional device speech. |
| AC-11 | UI agent explicitly selected for Astra-class high reasoning (`gpt-6.2-astra`, `high`); actual running-app screenshots emitted by the browser journey. Visual quality is subject to human review. |
| AC-14 | `project.config.json` and `.github/workflows/verify.yml`; run `python scripts/verify.py` on the exact revision under review. See the trusted-base mapping prerequisite in [decisions](DECISIONS.md). |
| AC-16 | Profile switching and reload in the journey; persistence, idempotency, and invalid references in `tests/app/progress.test.ts`. |

The hosted Verify job retains browser artifacts under `squarelark-browser-evidence`. For a local run, use `test-results/`. No evidence from a prior revision substitutes for a run after the latest commit.
