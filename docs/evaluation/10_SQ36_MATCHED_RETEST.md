# SQ-36 matched retest worksheet

**Preparation only.** Use one integrated production revision containing [SQ-35](https://github.com/ashwin-patil/Squarelark/issues/88) and [connected world trails](https://github.com/ashwin-patil/Squarelark/issues/100). The [SQ-36 issue](https://github.com/ashwin-patil/Squarelark/issues/89) carries the finding-level baseline and retest ledger (artifact 1). Follow the existing [device guide](../PWA_AND_DEVICE_REVIEW.md), [family guide](../FAMILY_GUIDE.md) and [observation guide](08_PARENT_OBSERVATION_GUIDE.md); use this worksheet to record comparable results, not to replace those guides.

## AC-01 — Matched route and remaining integration checks

Keep the [original 189 synthetic screens](https://github.com/ashwin-patil/Squarelark/issues/46#issuecomment-7860696809) at `3c924d0e705f649ac2bae2144b71e0d223382792`, the [Wave 14 findings](https://github.com/ashwin-patil/Squarelark/issues/46#issuecomment-7860746964) at `202ecd400092d6f18387aeb9a313e9e3befad79c`, and the final integrated SHA separate. At Wave 14 both Chromium and WebKit emulation recorded 43/43 fully visible headings, 43/43 Next or Replay controls and 43/43 Done controls at 360×800. The overall hosted run was **not green** (583/584); the WebKit offline prize case stopped before Ready, so it did not establish whether the prize survived.

- Reuse the [responsive route](../../tests/e2e/responsive-lessons.spec.ts) on both engines, fresh explorer, 360×800, before scrolling. Match the 40 stops from `piece-04` through `tactic-check-01`, with Vision a4/b4/h8/f2 counted separately (43 results). Record rectangles and visible controls; count every missing or clipped item, including the first choice and board on matched first-board and short-landscape cases. Use artifact 1 for the remaining unchanged side-flow checks rather than adding duplicate cases.
- For **F03**, reproduce the outstanding WebKit offline prize case on the final build. Record whether Ready was reached and whether the unopened prize remained after offline relaunch as separate outcomes. For each qualifying win in the route and side flows, compare the earned award with feedback actually visible; controls in bounds alone are not reward evidence. Include a combined award and compare replay/temporary play against the no-extra-award rules.
- For **F10–F11**, reuse the integrated checks where present. Close any gap in the combined path: Show me → guided refresh on the next eligible visit → independent attempt on a different board on a later eligible visit; compare hint-only, which can lead to a Detective retry. After a missed defense, compare prior independent movement success with the alternative defender against assisted-only or absent evidence (keep the original, or use a starter if unavailable). Check pinned sets across reload/date change and no extra credit.
- For **M01**, enter the same trail from Journey map and Explore worlds, including a world absent from the main 40 stops. Follow a named Next and complete two activities without reselecting the world. Stop and return offline; follow an explicit next-world choice (no auto-start) and return to the original beginner stop. Switch between two test explorers and confirm their trail state stays separate and that Daily/Practice checkpoints and awards are not changed by navigation alone. Reuse #100 coverage; record only gaps or failures that need a focused regression.

On the exact final HEAD, record `npm run validate:content` and `python scripts/verify.py` with exits, counts and limitations, plus any separately executed focused commands. Reproduce unexpected failures before changing tests or product code. Retain durable anonymous evidence or corroborating summaries rather than relying solely on expiring CI artifacts.

### Provisional compatibility preflight (2026-12-19, Windows)

`git merge-tree --write-tree 106d33145f910575716e4d0541b6417207e6362c 4a31dac1c08d0763843dfde66418411d8a2cee00` exited 0 and produced `8d2594a921c05efade9782d1e6bcf3e287885e29`, with shared base `202ecd400092d6f18387aeb9a313e9e3befad79c`. Commands ran in a clean temporary export of that tree, not a merged commit and not this worksheet revision.

| Command | Result |
| --- | --- |
| `npm run validate:content` | Initial exit 1: Vitest missing in the clean export. |
| `npm ci` | Exit 0; installed locked dependencies in the export. |
| `npm run validate:content` | Exit 0; 301/301 in 18 files. |
| `python scripts/verify.py --stage checks` | Exit 1. Governance 45/45; ESLint and TypeScript passed. Vitest: 595/596; `tests/app/engine.test.ts:31`, “validates the world catalog and preserves the original Daily activity pool,” took 5,186 ms against its 5,000 ms timeout. The verifier stopped before the build. |

The failed staged run did not build or reach browser checks. The separately authorized diagnostic below used a fresh export of the **same exact tree**; neither Vitest nor the verifier was rerun.

| Separate diagnostic command | Result |
| --- | --- |
| `npm ci` | Exit 0; installed locked dependencies in the fresh export. |
| `npm run build` | Exit 0; offline generation `8ead6a69a44d3cc648ed` precached 35 resources. Next warned that the enclosing worktree lockfile was selected as its workspace root. |
| `npm run test:e2e -- 'world-trails\.spec\.ts' 'learning\.spec\.ts' 'responsive-lessons\.spec\.ts' 'rewards\.spec\.ts:65' --grep 'world-trails\.spec\.ts\|SQ-35 adaptive outing\|daily outing resumes\|pawn and distractor precede teaching\|both actions fit at all 43 results\|Treasure keeps legacy and interrupted stickers' --retries=0` | Interrupted: this npm invocation did not forward the option flags as intended and selected 92 cases. No suite outcome claimed. Its log was retained separately. |

Confirmed the direct command's selection with `--list` (26 cases), then ran it once on port 3140:

```powershell
$env:SQUARELARK_TEST_PORT = '3140'
node node_modules/@playwright/test/cli.js test 'world-trails\.spec\.ts' 'learning\.spec\.ts' 'responsive-lessons\.spec\.ts' 'rewards\.spec\.ts:65' --grep 'world-trails\.spec\.ts|SQ-35 adaptive outing|daily outing resumes|pawn and distractor precede teaching|both actions fit at all 43 results|Treasure keeps legacy and interrupted stickers' --retries=0 --output=targeted-results
```

Exit 0, **26/26** (13 Chromium, 13 WebKit, 1.4 min), including the offline prize in both engines. Recomputed rectangle counts using positive width/height and all four bounds inside the 360×800 visual viewport:

| Emulated engine | Stops / results | Heading | Next or Replay | Done | Raw JSON SHA-256 |
| --- | --- | --- | --- | --- | --- |
| Chromium | 40 / 43 | 43/43 | 43/43 | 43/43 | `aa13d579f58a81e4782c6dcf96c03fdb0330e6f500c461bd91e1e64dc444c6bb` |
| WebKit | 40 / 43 | 43/43 | 43/43 | 43/43 | `170073edd19c48517d4a913c64410cc7ca38d3063b5c700d777a712d267a68bc` |

Both files span `piece-04` through `tactic-check-01`, with all four Vision markers. Raw rectangle files and both diagnostic logs are retained in session files under `sq36-preflight-8d2594a`. These are partial preflight results, not a full reward audit, device evidence or gate clearance. The preflight staged verifier remains failed; the cause of its timeout was not determined. No physical, caregiver or independent acceptance is recorded.

### Integrated finding-to-evidence ledger

The [RC1 field build](https://github.com/ashwin-patil/Squarelark/issues/105) is [`8860bccfab2074f590c2d788fc645a685fca0fac`](https://github.com/ashwin-patil/Squarelark/commit/8860bccfab2074f590c2d788fc645a685fca0fac), tree `8d2594a921c05efade9782d1e6bcf3e287885e29`, offline cache `squarelark-43f4284d074276ce3946`. Confirm the installed revision and cache before field testing. Neither the temporary export above nor later test commits identify an RC1 install. Match each row to its original observation in the [before tracker](https://github.com/ashwin-patil/Squarelark/issues/46#issuecomment-7860746964). The [SQ-36 evidence PR](https://github.com/ashwin-patil/Squarelark/pull/109) records the executed disposition, exact candidate SHA and run links. A linked fixture alone is not a pass.

| ID | Integrated retest and disposition to record on the PR |
| --- | --- |
| F01 | [Responsive lessons](../../tests/e2e/responsive-lessons.spec.ts): pawn clue and first choices before scrolling. |
| F02 | [Matched route](../../tests/e2e/responsive-lessons.spec.ts): both engines' 43 headings, continuation and Done bounds. |
| F03 | [Matched route](../../tests/e2e/responsive-lessons.spec.ts) for [#111](https://github.com/ashwin-patil/Squarelark/issues/111): check one 5-point completion per versioned board (including each Vision target), compare all new awards with the displayed total and record the Stars row bounds before scrolling. Keep each engine's `43-result-rectangles.json` with the tested SHA. [Rewards](../../tests/e2e/rewards.spec.ts): combined win, offline prize, replay and acknowledgments. |
| F04 | [Movement fluency](../../tests/e2e/movement-fluency.spec.ts): neutral wording on entry and reopening; Practice and favorite paths. |
| F05 | [Movement fluency](../../tests/e2e/movement-fluency.spec.ts): selection vs demonstrated suggestion with keyboard and touch. |
| F06 | [Movement fluency](../../tests/e2e/movement-fluency.spec.ts): movement-only king coaching with and without local voice. |
| F07 | [Rewards](../../tests/e2e/rewards.spec.ts): focus after rejected sticker acknowledgment and successful retry. |
| F08 | [Daily Puzzles](../../tests/e2e/daily-puzzles.spec.ts): rollover focus without replacing the unfinished set. |
| F09 | [Practice Playground](../../tests/e2e/practice-playground.spec.ts): correct singular/plural counts. |
| F10 | [Daily scheduler](../../tests/app/daily-puzzles.test.ts) and [adaptive outing](../../tests/e2e/learning.spec.ts): Show me vs hint, pinned guided review, post-gap different board. |
| F11 | [Daily scheduler](../../tests/app/daily-puzzles.test.ts): independent movement required to switch defenders; otherwise keep familiar option/fallback. |
| F12 | [Daily Puzzles](../../tests/e2e/daily-puzzles.spec.ts) and [Practice Playground](../../tests/e2e/practice-playground.spec.ts): read latest help and save the retried turn exactly once. |
| F13 | [Responsive lessons](../../tests/e2e/responsive-lessons.spec.ts): short landscape trace, keyboard and touch; physical gestures pending. |
| F14 | [Engine tests](../../tests/app/engine.test.ts): catalog and exhaustive play executed separately; record exact staged/monolithic outcomes independently. |
| M01 | [Journey map](../../tests/e2e/journey-map.spec.ts) and [world trails](../../tests/e2e/world-trails.spec.ts): route display, two profiles, offline return and checkpoint isolation; subjective clarity pending. |

## AC-02 — Physical device and adult timing

Use a clean adult test explorer on an authorized test origin; do not clear family storage. Prioritize Android Chrome phones and iPad Safari, then desktop. Inventory intended combinations first, including unavailable hardware, install mode or speech configurations. Follow the device guide for Ready, install, airplane-mode relaunch/reload, saved progress and update. Record old/new SHA and cache generation for update, what happens with an old window left open and after the last old window closes, and any failure before Ready. On the same revision, cover portrait and short landscape, text zoom, tap/drag/trace, undo where offered, pause/exit, keyboard, motion, Listen without a local voice and recovery. Record exact failure and recovery action, or why the combination was not tested.

**Cold start:** Time launch from a closed app (installed icon or fresh browser launch, labeled separately) to the first actionable board. Record Ready separately if its timing differs. State whether this is an offline cached launch or first online visit; do not mix either into the move percentiles.

**Choose positions through play, not a loader.** Open [Mini Chess League](../MINI_CHESS_LEAGUE.md), choose **Play my way** (stage 10), then White or Black and Friendly or Think ahead. Start each game from the normal initial position. Before collecting timings, pilot adult games and freeze checkpoints: for each difficulty, five distinct checkpoints for each color in each of three phases (30 per difficulty per device). Use opening (learner turns 1–5), crowded middlegame (after turn 5, at least 20 total pieces including pawns), and endgame (at most 12 total pieces, including kings and pawns). Keep nonterminal positions with a legal ordinary move that leaves the opponent able to reply. Play additional games if needed; do not count repeat runs of the same position to fill a quota.

Give each checkpoint an ID and save the actual start-to-checkpoint move sequence for **both sides** (coordinate moves such as `e2e4`, with promotion piece if needed), learner color, phase, difficulty and planned learner move. Replay the same learner moves through the UI and compare the opponent replies as they happen. If the opponent diverges, record the ID as unmatched; retry only via a fresh ordinary game or use a predeclared spare for that same color/phase/difficulty. Keep the original failure/coverage gap visible; do not edit storage, inject a position or pool unmatched positions into a matched comparison. If a phase cannot be filled, report the shortfall.

**Measure rendered changes.** Start with physical Android Chrome on Android 12 or later. On an authorized adult test device, connect USB debugging to an authorized computer and follow [Perfetto's Android system trace setup](https://perfetto.dev/docs/getting-started/system-tracing) and [Chrome probe setup](https://perfetto.dev/docs/getting-started/chrome-tracing). Close other tabs/apps; disable screenshots, filmstrips, audio and video. In **Record new trace**, select the Android device and enable Android input, Chrome input/latency and rendering/compositor categories (`input`, `latency`, `cc`, `viz` where offered), and [Frame Timeline](https://perfetto.dev/docs/data-sources/frametimeline) (`android.surfaceflinger.frametimeline`). If a stock device needs the Chrome system tracing flag, follow the Chrome guide and restart before the pilot. Keep the trace and any saved config local; do not upload raw traces.

1. **Pilot before sampling.** Open stage 10 with the intended color, difficulty and orientation. Keep the handset still and leave the board idle for a moment. Start a short trace, tap a piece once, wait briefly so the selection and destination are separate, then tap the destination. Watch for the selected square, learner move and actual opponent move; make no other inputs until the reply. Stop the trace. Repeat the pilot from a fresh game if necessary to see whether isolated events can be identified consistently; do not count pilot data in the sample.
2. **Attribute each endpoint.** In Perfetto, use the recorded input timestamp for the corresponding selection or destination tap (use the same tap event type consistently). Follow the input/renderer and compositor flow for selection, or the opponent board update's renderer paint and compositor submission for reply. Match the board-affecting frame to the Chrome surface's **Actual Timeline** slice, then follow its flow to the matching SurfaceFlinger actual display frame. Use the end of that display slice (presentation), not the app-post time. Check layer/token match and exclude dropped frames. The reply frame must contain the opponent move, not merely the learner move, a thinking indicator or an unrelated frame. If region/flow and frame IDs do not distinguish the board change or cannot tie it to actual presentation, do not use the next frame by proximity.
3. **Verify capabilities.** Log device/OS/browser, trace tool/version, probes or config, input event chosen, refresh rate/timing resolution and which links the pilot could establish on the same monotonic timeline. Only collect the series if both input timestamps and the correct presented frame can be attributed. A handler, DOM mutation, worker message, expected frame, paint end or stopwatch estimate is not a substitute. Keep input mode fixed within each series (two taps on touch; separate mouse/keyboard series). For iPad Safari, desktop or Android combinations without equivalent input-to-presented-frame evidence, still run the functional checklist and mark the timing series **not measured**, with the missing capability. Do not substitute Android or emulation for another device.

| Series | Start | End |
| --- | --- | --- |
| Input feedback | Input that selects the moving piece | First displayed frame showing selection on the intended square |
| Opponent reply | Input that completes the planned legal move (destination tap in the two-tap series) | First displayed frame showing the opponent's actual move on the board |

Record both raw milliseconds, input mode, checkpoint ID and any wrong selection, rejected move, missed target, timeout, retry or trace failure. Do not restart the clock at Retry or silently drop misses. For each device/difficulty, report attempted, matched, timed and failed or missing counts and the reason for each. Compute nearest-rank p95 separately for each timed series (29th sorted value for 30 timed values); compare with 100 ms for feedback and 1,000 ms for replies. Report late values and missing samples separately; do not declare a pass on partial coverage or when the method's resolution cannot distinguish the threshold.

## AC-03 — Caregiver visit and later return

Use the existing observation prompts, with caregiver consent and child willingness. For SQ-36, do not record the child, capture screenshots, or retain names, private histories or identifying notes. A short voluntary visit is enough; stop on request or discomfort and help whenever wanted. Neither the route nor the timing matrix is a child task.

Measure from the first actionable view to a purposeful choice (target under 10 s); note if help preceded it. Count unprompted correct next-stop identifications out of willing opportunities where a next stop was available, with prompted attempts in the denominator but not the numerator. Record declined or unavailable opportunities separately (target at least 90%; report actual counts and small-sample limitations). Note noticing rewards, stopping, returning to the trail or beginner stop, and what the caregiver thinks Stars and practice records mean. If Show me occurs naturally, note the next eligible warm-up and, on a later willing visit, application on a different board. If a defender choice occurs, note familiar movement and help without steering the learner toward a mistake. An absent scenario is not tested, not a failed learner.

## AC-04 — Anonymous findings and decisions

Append one row per finding and environment; split grouped IDs in issue artifact 1. Use a full SHA for every run, with date, OS/browser, hardware or emulation, viewport/orientation, input, motion and install/cache mode as applicable. Keep raw adult timings by checkpoint ID and anonymous caregiver counts in separate evidence linked from the relevant rows. Do not copy private histories or trace payloads.

Raw adult timing columns: `run ID, checkpoint ID, attempt, matched?, input mode, feedback ms, reply ms, error or missing reason`. Use separate columns so a failed reply does not erase a valid feedback measurement.

| AC / finding | Before link and revision | After revision / environment / date | Actual result and counts / evidence link | Disposition / open risk | Reviewer role / date / decision |
| --- | --- | --- | --- | --- | --- |
| AC-01 / F01–F14, M01 | [SQ-28 findings](https://github.com/ashwin-patil/Squarelark/issues/46#issuecomment-7860746964) | `e572b25aa6900315a1e156c64b44e4be385c82e9`, Windows, 2026-12-19; Chromium and WebKit emulation | [PR evidence and per-finding results](https://github.com/ashwin-patil/Squarelark/pull/109): 40 stops / 43 results per engine; 43/43 headings, Next/Replay and Done in bounds at 360×800 reduced motion. All 43 rendered Stars amounts matched persisted awards per engine, but Stars bounds were **not** measured on that SHA. | Full local browser run interrupted at 387/602 passing; separate WebKit scope 28/28. Stronger per-result award and Stars bounds checks require fresh candidate evidence. | Pending |
| AC-02 / physical device or timing combination | [Device evidence boundaries](../PWA_AND_DEVICE_REVIEW.md#evidence-boundaries) | — | No physical evidence; record in [field validation #105](https://github.com/ashwin-patil/Squarelark/issues/105). | Not tested | Pending |
| AC-03 / caregiver observation | [Observation guide](08_PARENT_OBSERVATION_GUIDE.md) | — | No voluntary observations; record in [field validation #105](https://github.com/ashwin-patil/Squarelark/issues/105). | Not tested | Pending |
| AC-04 / independent review | [Historical SQ-28 release gate](https://github.com/ashwin-patil/Squarelark/issues/46) | — | No independent or [release decision #107](https://github.com/ashwin-patil/Squarelark/issues/107). | Pending | Pending |

Keep [SQ-36 #89](https://github.com/ashwin-patil/Squarelark/issues/89) and SQ-28 AC-02/03 as historical provenance. Carry revision-specific findings and open risks from the [technical successor #108](https://github.com/ashwin-patil/Squarelark/issues/108) to #105 and #107 as appropriate. Technical results, physical findings, caregiver observations, independent decisions and release acceptance are separate. Do not infer acceptance from a blank or an agent's review.

Separate verification risk on `e572b25aa6900315a1e156c64b44e4be385c82e9`: [hosted Verify failed](https://github.com/ashwin-patil/Squarelark/actions/runs/50591427187) in Chromium `movement.spec.ts:346` at 1024×768. The “Nicely explored!” result was absent after Check path. This was not a Stars bounds failure and does not identify a root cause.

On the later merge `7c6b8018fc7c538d756f44f64bff05f1f8cbf0af`, [main Verify failed](https://github.com/ashwin-patil/Squarelark/actions/runs/50594483360): 601 browser cases passed, one tablet WebKit case (`learning.spec.ts:101`) timed out waiting for “Ready for offline play”. This separate failure does not establish an offline return or a result for the strengthened route checks.
