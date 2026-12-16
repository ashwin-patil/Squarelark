# Evidence, reproduction and limits

Application/content observed: `70dd2bacd7e3a2dcca2a2d34286d9260a7b25e90`. The application was not changed during this audit. New evaluation tooling was uncommitted during initial capture; [manifest.json](manifest.json) records the historical app revision, source hashes, browser/viewport observations and screenshot hashes. This is **not** a claim that the final PR revision was tested before it existed. Final-head commands/results are recorded in the PR and issue evidence.

## Reproduce

From the repository root with installed locked dependencies:

```powershell
npm run build
npx playwright test --config tests\evaluation\playwright.config.ts
python scripts\collect_evaluation.py
python -m unittest tests.test_evaluation -v
python scripts\verify.py
```

The evaluation runner owns a bounded production-preview server on 127.0.0.1:3140 and stops it after the run. Do not run it simultaneously with the standard browser suite, which uses the same port. Use the existing browser install command if binaries are missing. The collector deliberately updates curated historical evidence only when explicitly invoked; do not invoke it merely to rerun verification of the committed artifact.

The evaluation suite is separate from the default browser matrix to avoid adding 96 scenario cells to every small application change. It must be run explicitly for this evaluation. Four consistency checks run under the standard Python verifier. They validate this captured report against its own snapshot, not against an evolving future catalog; historical audit evidence should not block later approved content additions.

## Executed initial results

| Exact command | Result at capture |
|---|---|
| `python scripts\verify.py` before dependency restoration | Exit 1: 31 scaffold tests passed; all five application commands failed with missing Node modules. |
| `npm ci --no-audit --no-fund` | Exit 0; locked dependencies restored, no manifest edit. |
| `python scripts\verify.py` after restoration | Exit 0; 31 Python tests, 24 unit tests, 22 browser cases; all five configured commands passed. |
| `node node_modules/eslint/bin/eslint.js .` | Exit 0 as configured verifier command. |
| `node node_modules/typescript/bin/tsc --noEmit` | Exit 0 as configured verifier command. |
| `node node_modules/vitest/vitest.mjs run` | Exit 0; 24 tests. |
| `node scripts/build.mjs` | Exit 0; static production output. |
| `node node_modules/@playwright/test/cli.js test` | Exit 0; 22 baseline cases. |
| `npm run typecheck` on the first new audit-script draft | Exit 2; untyped inventory array in audit tooling. Fixed with an explicit record type; no app defect. |
| `npm run typecheck` after that correction | Exit 0. |
| `npx playwright test --config tests\evaluation\playwright.config.ts` | Exit 0; 9 passed, 7 intentional redundant-catalog exclusions, no failed scenario cells. |
| `python scripts\collect_evaluation.py` on its first draft | Exit 1: JSON reporter path resolved under the config directory rather than the repository root. Corrected the report destination; no product issue. |
| `python scripts\collect_evaluation.py` after corrected capture | Exit 0; 8 project records, 23 screenshots and 50 mission records collected. |
| `python -m unittest tests.test_evaluation -v` | Exit 0; 4 consistency checks passed. |
| `npm run lint` and `npm run typecheck` on the completed audit tooling | Both exit 0. |

The first development shell invoked typecheck and the evaluation sequentially, so its final exit code reflected the evaluation runner; the typecheck failure is explicitly retained above rather than hidden by that shell result.

## Coverage

Eight touch-enabled contexts: Chromium and WebKit at 768x1024, 1024x768, 820x1180 and 1180x820. Each executes S01-S12 in a stateful synthetic journey with a fresh browser context. Cases are not 96 independent child observations. Fixed browser clocks and synthetic explorers are used; no real learner data or operating-system clock changes.

| Scenario | Implemented observation | Limit |
|---|---|---|
| S01 | Default-name new explorer, entry screenshot, six navigation destinations. | No child comprehension measured. |
| S02 | Identity -> highlighted coordinate -> knight board; measured geometry and scripted first-success latency. | Knowing selectors is not novice reading/decision speed. |
| S03 | Familiar rook topic skips introduction without a mastery badge. | No estimate of actual prior knowledge. |
| S04 | Reload returns to correct active explorer with earned badge intact. | Not long-term storage eviction testing. |
| S05 | Three illegal knight moves, identical text, no automatic destination clue. | Other failure types also covered in baseline tests, not exhaustive error paths here. |
| S06 | Hint -> Show me -> assisted first trophy. | Static demonstration, not animated explanation or observed understanding. |
| S07 | One rook move, leave, reopen: board resets to initial state. | Documented cursor-only resume, not proof of corruption. |
| S08 | Date changes, one completed daily stop, eight-day absence, outing/rewards retained. | Simulated time; no eight-day real device soak. |
| S09 | First trophy plus mastery earned through UI in two sessions; castle evidence. | No reward fixture/pre-awarded state; child meaning unverified. |
| S10 | All eight mechanics entered/solved; horizontal overflow checked. | Does not enumerate every possible orientation/zoom/error combination. |
| S11 | Local voice inventory recorded; missing-voice branch explicitly forced; fallback inspected. | Heuristic independent-play assessment, no child or real audio listening. |
| S12 | Adult gate, outing length, pause, journal and resume. | Synthetic adult/child roles; actual cooperative play unobserved. |

The separate catalog tour runs only at Chromium 820x1180 and completes all 50 missions through real UI actions. The other seven catalog invocations are intentionally skipped; their scenario walkthroughs still execute. [catalog.json](catalog.json) records each initial piece count, legal-action count, objective targets, shortest learner route and cap.

`learnerMoves=0` for piece/coordinate/danger means no chess move, not no task decision. Piece `visiblePieces=6` counts choice images and excludes the separate guide model. Pawn caps count half-turns, while learner route length counts white actions including a pass if required.

## Screenshot selection

The manifest records 23 curated screenshots. Additional raw captures and the JSON Playwright run report are generated under ignored `test-results/`; they are not required to interpret the committed findings. Images show only synthetic profile names and deterministic practice dates. Portrait and landscape examples retain their original CSS viewport dimensions; most are full-page, so consult measured viewport/fold positions rather than assuming everything was initially visible.

Entry/Today, identity/coordinate/knight, wrong/help/trophy, rook/bishop/danger/fork/pawn, worlds, castle/mastery evidence, daily completion, return/reset, no-voice branch, journal and grown-up settings are represented.

No subjective criterion becomes an automated pass because a screenshot exists. Physical iPad, assistive technology, real speech quality, first-30-second/two/five-minute child behavior and one-week motivation remain unverified. Benchmark public pages were inspected on 2026-12-14 UTC; competitor applications were not played.
