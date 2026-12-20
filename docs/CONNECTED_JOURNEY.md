# Connected learning journey

New explorers start a 40-stop route in **Chess Playground**. Recognize the pawn, watch and copy its arrow, try a path without the guide, then apply it on another board. The same sequence applies to each piece. The destination-choice games remain open alongside these traces. Files, ranks, colors and coordinates join the pawn games before the rook and bishop, knight, queen and king. After Vision, spot danger, attack, defend and trade, then keep the king safe before giving check. The route ends there. Notation, forks, mate and other advanced challenges are optional, not requirements for replay.

| Readiness suggestion | Open worlds | Registered for future content; not shown |
|---|---|---|
| Little Explorer | Chess Playground, Straight & Diagonal Kingdom, Jumping Island, Royal Village | None |
| Chess Adventurer | Vision Valley, Treasure Traders, Guardian Forest, King Rescue | None |
| Chess Detective | Pattern Academy, Tactics Mountain, [Thinking Island](STRATEGY_KINGDOM.md), [Endgame Valley](ENDGAME_PLAYGROUND.md) (optional) | None |
| Chess Champion | [Opening Academy](OPENING_ACADEMY.md) (optional), [Strategy Kingdom](STRATEGY_KINGDOM.md), [Puzzle Masters](PUZZLE_MASTERS.md) | Championship Castle |

These are recommendations, not ranks. All published activities remain available. The [registry](../src/engine.ts) maps whole missions, not just their kinds: for example, a rook trace and a knight trace go to different worlds. Treasure Traders introduces danger and attack. Guardian Forest follows with defense and then fair trades, so the next crossing leads straight to King Rescue. Atlas headings describe the challenges in the selected world; only King Rescue lists king safety. Castle credit still groups the original catalog by the six [classic trails](CONTENT_AND_RULES.md#open-world-organization); a new destination is not a seventh tower.

The numbered preview on the profile picker describes a new explorer's trail. Choosing a returning explorer resumes their saved route, position and outing count. Finishing a journey stop saves the following place with the learning event; playing the same activity from a world or another mode does not move that cursor. The grown-up outing length offers a stopping point, not a lock. A Vision round remains one route stop and retains its own round evidence. Read the Move keeps its notation rules and records. Unfinished Journey boards restart with saved help. Outside the route, Puzzle Masters also restores a line after its first correct move.

Adventure shows one **Play** or **Continue** action (**Continue anyway** at the outing limit), alongside the **Journey map**. A different recommendation is labeled **Side practice** under **Practice**; replaying from Explore worlds remains available. In a journey Vision round, markers 1–3 name the next marker; only marker 4 moves the route to the next stop. Standalone and parent-called Vision do not advance the journey.

## World trails (SQ-39)

Choose **Explore worlds** from the **Journey map** or **Practice**. Use **Choose a world** at the top to see an illustrated map, nearby numbered stops and a named next activity in any published world. Completed stops can be replayed, and upcoming stops are open. **All stops** and **Browse the activity catalog** keep other choices close. **Next world** changes the map, not the board; the final trail offers finish and revisit actions.

After a trail board, choose the named next activity or **Done for now** to return to that world's trail. Vision is one trail stop: finish all four markers, or resume the same round later. Selecting **Vision Valley** in the activity catalog brings its **Open Vision practice** and **Open Read the Move** choices into view. Read the Move is optional, as are the advanced endgame and stretch puzzle stops. A paused Puzzle Masters line still uses its existing saved move; an optional line doesn't hide finish or revisit after the warm-ups are complete. On very short landscape screens, scroll to the board and prompt instead of shrinking the board out of view.

Trail progress comes from each explorer's earned activity evidence, including activity played outside the trail. It is available after reload and offline. The trails don't change the saved beginner or classic Journey, Daily or Practice checkpoints, or award rules. Use **Back to Journey map** to return to the saved Adventure stop.

| [SQ-39](https://github.com/ashwin-patil/Squarelark/issues/100) | Evidence |
|---|---|
| AC-01 | [Projection and markup tests](../tests/app/world-trails.test.ts) and [browser flows](../tests/e2e/world-trails.spec.ts): published choices, artwork, named next, stop status and catalog access. |
| AC-02 | [World trail browser flows](../tests/e2e/world-trails.spec.ts): continue, return, explicit crossing, offline reload, separate explorers, Vision and Read the Move access. Projection tests cover guided pairs, paused Masters and the final-world boundary. |
| AC-03 | [World trail browser flows](../tests/e2e/world-trails.spec.ts) and [Journey regressions](../tests/e2e/journey.spec.ts): unchanged checkpoints and route progress, keyboard and touch, reduced motion and narrow viewports. |
| AC-04 | **Needs human review.** Compare matched phone and tablet captures in the PR. Record whether an emerging reader changes worlds, finds the next board and returns to the saved Adventure stop without help. Record the observer role, tested revision and decision. |

## Reading the illustrated map (SQ-33)

**Journey map** opens at the saved stop with the play action and **Done for now** above five nearby stops. Follow the numbered trail: round checkmarks and growing flowers mark finished stops, dashed squares mark upcoming stops, and the buddy and double ring mark your spot. Bridges connect different worlds. The small castle reflects earned Treasure towers and only flies the golden flag if you've earned the first knight trophy. It isn't an extra stop, prize, or gate.

When you return directly from completing a stop, the buddy takes one short trip to the newly saved spot. With reduced motion, it appears there immediately; changing the motion preference never restarts the trip. Opening or reloading the map doesn't replay it. At the end, the buddy stays at the last number with a finish flag. No motion starts an activity or changes the saved route.

Choose **All stops** for every stop's number, title, world and written status, then **Back to my stop** to focus the saved place. Nearby markers also announce their full titles and status to assistive technology. The finished route offers **Back to the finish**, replay and open exploration. Picking an earlier or later stop is a side activity, not a way to move the saved place.

At the outing limit, both map views explain the choice beside **Continue anyway** and **Done for now**. The explanation also describes **Continue anyway** for assistive technology.

**Art credits:** Squarelark’s original [inline SVG scenery and landmarks](../src/components/journey-map/JourneyArt.tsx) reuse the field guide’s local buddy portraits. The illustrations are decorative, use no external assets, and render offline with the app. **World landmarks** includes only published worlds (or the six classic trails on a restored classic run). When publishing a new playable world, add its landmark in the same change.

| [SQ-33](https://github.com/ashwin-patil/Squarelark/issues/86) | Evidence |
|---|---|
| AC-01 | [Map browser tests](../tests/e2e/journey-map.spec.ts): numbered markers and play/replay at six phone and tablet viewports, including 568 × 320 landscape, covering start, middle, crossing and finish. |
| AC-02 | [Map browser tests](../tests/e2e/journey-map.spec.ts) and [journey flow tests](../tests/e2e/journey.spec.ts): earned decoration, one-shot and reduced-motion return, status and focus order, offline touch, replay, pause, profile isolation, and Vision's four markers. |
| AC-03 | **Needs human review.** Compare the paired PR captures. Observe an emerging reader finding the next stop and returning without direction. Record the observer role, tested revision, anonymized observation and decision. |

## Restoring an explorer (SQ-07)

State v6 stores the last classic run number (`journey.classicThroughRun`) for each migrated explorer. [Route lookup](../src/journey.ts) uses the event's run for validation and the current run for Today, the map, completion and next actions. Never use a current list index to decode a previous run.

- V1–v3 have no journey cursor. Keep the original first-unfinished classic prefix as `start` and `cursor` on run 0. This is a starting place, not synthetic journey events.
- V4–v5 keep the exact stored start, cursor, run, outing count and evidence. All runs through that run use the frozen 39 IDs in `classicStops`: zero-based 0–3 board clues, 4 Vision, 5–8 notation, 9–20 piece/guide pairs, 21–25 routes/race/danger, 26–29 interactions, 30 fork, 31–38 tactics. Only marker four of an ordered round finishes Vision. Cursor 39 is still finished; a repeated run at 1 still resumes the lantern row. This also applies without Daily.
- **Replay adventure** starts the new sequence in a later run without changing any prior entries. New and explicitly reset explorers have no classic boundary. Old help, diagnostic codes (including absent codes), badge evidence and activity versions are not remapped. Daily and Vision retain separate cursors.
- After a save conflict, **Read latest saved progress** returns to Today if another tab reset the journey or changed its route, run or position. Each explicit reset creates a fresh `journey.resetId` so even a reset at the first pawn stop discards the old answer and hint. New and migrated journeys need no reset ID. Ordinary edits preserve it and allow retries.

The backup envelope and IndexedDB version remain 1. The next successful write commits [v7](LARK_STARS.md) with the v6 route mapping intact. **No downgrade or merge:** keep a private pre-upgrade backup; only restore that copy with an older build in a separate browser profile. It cannot include later play. See [backup safety](CONTENT_AND_RULES.md#backup-safety).

| [SQ-07](https://github.com/ashwin-patil/Squarelark/issues/24) | Evidence |
|---|---|
| AC-01 | [Content](../tests/app/content.test.ts) and [learning](../tests/app/learning.test.ts): prerequisite order, transfer boards, catalog coverage, finite end, detours and replay. |
| AC-02 | [Independent wire records](../tests/fixtures/progress.ts) and [restore tests](../tests/app/learning.test.ts): IndexedDB, backups, run boundaries, tampering, partial Vision, diagnostics and badge links. |
| AC-03 | [Journey](../tests/e2e/journey.spec.ts), [cross-tab resets](../tests/e2e/learning.spec.ts) and [worlds](../tests/e2e/foundations.spec.ts): first moves, transitions, deliberate swipe, outing, paused return, classic route and towers. |
| AC-04 | **Needs independent educator/parent review.** Try the opening without prompts, a world crossing, the safety-to-check sequence and a classic return. Record the tested revision, confusing language and decision on the PR. |

For the SQ-01 compatibility checks, known exceptions and integration owners, see the [regression baseline](REGRESSION_BASELINE.md). The acceptance IDs below refer to the original connected journey.

## Acceptance evidence map

| Criterion | Implementation | Automated evidence | Human evidence still required |
|---|---|---|---|
| AC-01 | `src/learning.ts`, `src/journey.ts`, `src/app/page.tsx` | `tests/app/learning.test.ts` (migration, profile isolation, detours, reloadable state); `tests/e2e/journey.spec.ts` | Confirm return/resume wording with learners and grown-ups. |
| AC-02 | `src/components/journey-map/` via `src/components/ExplorerPages.tsx` | `tests/app/learning.test.ts` (route order/world coverage); `tests/e2e/journey-map.spec.ts`, `tests/e2e/journey.spec.ts` (map selection, focus and responsive layout) | Review map clarity/continuity on phone and tablet; capture observations/screenshots. |
| AC-03 | `src/components/MissionPlayer.tsx`, `src/components/NotationPlayer.tsx`, `src/components/board/Board.tsx`, `src/components/board/useBoardGesture.ts`, `src/components/board/BoardOverlay.tsx`, `src/components/board/geometry.ts`, `src/app/page.tsx` | `tests/app/board-geometry.test.ts`; `tests/e2e/journey.spec.ts` (named cross-world next, keyboard/touch alternatives, swipe, scroll/control interference); `tests/e2e/board-input.spec.ts` (board-led phone/tablet layout, tap-to-replay, all-piece trace and drag visual mistake cues, drag-and-drop move/capture/promotion parity, sequential pawn reply, reduced motion); existing `tests/e2e/movement.spec.ts` and `tests/e2e/notation.spec.ts` | Test gesture discoverability, drag/trace comfort, and visual clarity on physical touch devices. |
| AC-04 | `src/journey.ts`, `src/components/ExplorerPages.tsx` | `tests/app/learning.test.ts` (finite route and world sequence); `tests/e2e/journey.spec.ts` (transition and deliberate completion) | Review curriculum ordering and transition wording. |
| AC-05 | `src/learning.ts`, `src/components/MissionPlayer.tsx`, `src/components/NotationPlayer.tsx`, `src/components/GrownUps.tsx` | `tests/app/learning.test.ts` (outing length and no implicit advancement); `tests/e2e/journey.spec.ts` (Done for now / Continue anyway) | Review celebrations and stopping opportunities for supportive, non-coercive tone. |
| AC-06 | `src/learning.ts`, `src/app/page.tsx`, `src/components/MissionPlayer.tsx`, `src/components/NotationPlayer.tsx` | `tests/app/learning.test.ts`; existing `tests/e2e/foundations.spec.ts` (recommended foundation route and review), `tests/e2e/learning.spec.ts`, `tests/e2e/notation.spec.ts`, `tests/e2e/offline.spec.ts` | None claimed beyond the automated cases; unfinished board state is explicitly not resumed. |
| AC-07 | `src/app/globals.css`, `src/components/FieldGuide.tsx`, `src/components/ExplorerPages.tsx`, `src/components/MissionPlayer.tsx`, `src/components/NotationPlayer.tsx`, `src/components/board/` | `tests/e2e/journey.spec.ts`; `tests/e2e/board-input.spec.ts` (Today route cleanup, scroll-0 viewport fit on `360×800` and `1024×768`, reduced motion); existing `tests/e2e/foundations.spec.ts`, `tests/e2e/offline.spec.ts`, and keyboard cases in `tests/e2e/first-adventure.spec.ts` | Assistive-technology, physical-device, visual focus, motion comfort and reduced-motion review remains outstanding. |

Automated browser results do not establish age suitability, physical touch comfort, assistive-technology support or accessibility conformance. Independent human review is required before merge.
