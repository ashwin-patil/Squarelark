# Changelog

## Unreleased

- Add [Chess Vision Lab](docs/CONTENT_AND_RULES.md#chess-vision-lab-sq-18), with 24 untimed boards for memory, scanning, pattern matching, move prediction, defenders and safe squares. Children choose when to hide the board and can play without sound or dragging. Profile-based revisits and Daily Puzzles use saved attempt evidence without changing the four-marker Vision round or parent-called targets.
- Keep Vision Lab clues out of always-visible titles, preserve saved help through retries and replays, and reserve unseen recall boards until their linked examples are independently solved. Grown-up settings show readable Lab skill names without offering a nonexistent Lab introduction.
- Apply the same transfer safeguard to the Lab lobby's next-board suggestion without limiting manual board choice, and remove a safe-square answer clue from its title.
- Expand Treasure with trophies, badge evidence, world progress, Lark Stars ranks, best-ever practice days and a sticker book. A first solve of the day earns a predetermined sticker, even with help. Leaving a lesson never requires viewing it. Lessons show newly saved rewards, including eligible recall and Daily Puzzles bonuses from the existing Stars ledger.
- Refresh Treasure's daily Stars at local midnight and keep a failed sticker acknowledgement visible after leaving a lesson.
- Keep Journey exits and the journal usable while stickers save, hide sticker controls in temporary play, narrate new rewards, and count child Vision boards in Vision Valley.
- Stream verification output with per-command timings and stop after failed prerequisites. Split CI into fast checks/build and four browser shards sharing the same static build, cache npm downloads, and retain a fail-closed `Verify` gate and separate browser evidence without skipping tests on any change.
- Repair the capture-promotion browser test's saved-progress fixture: restore a fixed pre-stars save with a pending badge instead of deleting an earned badge from a current profile. Keep save validation, badge assertions and browser timeouts unchanged.
- Show each explorer's skill readiness, supported and independent examples, and reasons for revisiting a skill in Grown-ups. Open the exact journal entry or a matching Quick Play choice without moving the Adventure stop. Older records are not treated as proof of recall.
- Add [24 movement fluency boards](docs/CONTENT_AND_RULES.md#movement-fluency-sq-17) across all six pieces and both colors. Copy a guided path, choose without arrows, then try mystery footprints, blockers, openings, reachable squares and two-move routes. Turning the board never changes pawn direction. Play or replay any board from its piece's world without changing existing journey stops.
- Explain attacked king squares, notation retries, and the new piece after promotion. Listen includes the first teaching clue, including on reopened guided notation examples, keeps the one-jump explanation on knight traces, and reads newly earned keepsakes, which are also described by the success heading.
- Discard another tab's pending Daily Puzzles work after a confirmed backup replacement, even when the restored puzzle is identical. Previewing a backup leaves saved explorers unchanged.
- Add three [Daily Puzzles](docs/DAILY_PUZZLES.md) under Practice: familiar boards, recent revisits, and learned rules on new boards when the explorer's history supports them, without letting a warm-up crowd out a due revisit when another familiar board is available. Show each board's progress, keep unfinished sets and saved hints across local days, offer today's set after rollover, discard stale answers after a profile reset, and allow unscored replay without moving the Daily adventure, Journey, or Vision.
- Add untimed Practice Playground sets from recent difficulty, due recall or a favorite world, piece or skill. Save an explorer's checkpoint and truthful attempt evidence together without moving Adventure, Daily or Vision. Backups with Practice progress need a Practice-aware build.
- Show what changed after a lesson move with illustrated captures, lit markers and traced paths. Give rule-specific retries, including the starting piece when notation is ambiguous, and read the current hint or demonstration on request. Show new keepsakes only after they are saved; silent and reduced-motion play keep the same result and stopping choices.
- Open the journey map at the saved stop with a winding illustrated trail, world landmarks and bridges, a buddy marking the current place, and flowers and lanterns for progress. Browse the full numbered route and return directly to the saved stop without changing progress.
- Give piece discovery and movement practice six original chess companions that show the rule, encourage a retry, and celebrate success without covering the board. Reuse optional local speech with a stop control and keep the instructions visible during silent, reduced-motion and offline play.
- Put buddy choice and optional nickname first, then make Play or Continue the main Adventure action. Keep the map and grown-up settings easy to reach, group side activities under Practice, and put the journal under Treasure without changing saved routes or activity rules.

- Start the recommended journey and its new-explorer preview with finding and moving a pawn. Group playable destinations by readiness and keep notation optional. Atlas headings reflect the challenges available in each world. Preserve saved routes, diagnostics and six-tower credit; replay starts the new sequence. Reading updated progress after a reset in another tab discards the old journey answer and hint, even at the very first pawn stop.
- Give Read the Move reusable lesson prompts, progress and companion cues, clear retry and completion feedback, and a single large next action. Keep the same text and board outcome with sound off or reduced motion.
- Give the multi-stop foundation journey browser test enough time to complete on the tablet WebKit runner without changing its assertions.
- Give Today one progression action when practice matches the journey, show the next Vision marker until the round is finished, and draw a distinct tower for each of the six explored worlds.
- Protect the Squarelark baseline with per-ID curriculum and badge checks, synthetic v1-v4 explorer saves, failed-write and replay cases, and a journey detour/reload browser test. Document shared-file ownership and known navigation and castle defects separately; no application behavior changed.
- Map published activities and Vision targets to stable curriculum concepts, recommended prerequisites and exercise variants. Document how to add a pack without changing the live journey, replay access, saved skills or badges.
- Add a [spaced recall queue](docs/SPACED_RECALL.md) derived from each explorer's recorded attempts. Separate help, independent recall and different-board evidence without changing Today, Daily, saved progress or rewards.
- Save [Lark Stars and ranks](docs/LARK_STARS.md) per explorer with the attempts that earned them. Version 7 keeps older journeys, Practice sets, Daily Puzzles and badges without backdating credit. Three post-upgrade Daily Puzzle solves earn 15 stars once per selected day, even if finished later. Hints and demonstrations keep their request day for recall without counting as practice. No new screen or readiness rule.
- Extract the shared accessible board into `src/components/board/` (`Board`, `BoardOverlay`, `useBoardGesture`, `geometry`) with a meadow-inspired visual palette, framed board-led lesson layout fitting phone (`360×800`) and tablet (`1024×768`) viewports at scroll 0, and tightened piece art proportions.
- Add unified pointer tracing and drag-and-drop movement with tap and keyboard parity across missions and Read the Move (including promotion drag), tap-to-replay golden guide ribbons, piece hop/glide/capture and sequential pawn-reply motion, a three-miss hint nudge, and `prefers-reduced-motion` support.
- Add all-piece interactive trace and illegal-move visual feedback on the board (dashed error path, `×` marker, and per-piece rule cue) when a learner traces or moves outside a piece's rule, while keeping scoring, assistance provenance, progression, explicit Check/Next behavior, and offline IndexedDB storage unchanged.
- Route Today's **View journey map** button directly to the journey map and remove the duplicate next-stop heading when the journey and practice recommendation share a title, restoring the single-heading foundation browser assertion.
- Add board-geometry unit tests (`tests/app/board-geometry.test.ts`) and phone/tablet Chromium + WebKit board-input browser tests (`tests/e2e/board-input.spec.ts`).
- Record one local result per submitted action, distinguishing wrong answers, checked traces, illegal moves, progress, unsolved endings and solves without retaining gestures. Migrate v1-v4 explorers to v5 without guessing older results, preserve Daily selection, validate journey evidence without Daily, and avoid promising a save during temporary play.
- Add a per-explorer connected 39-stop journey with a responsive winding map, cross-world named next actions, deliberate swipe continuation, outing-length stopping choices, replay/exploration end state and v1-v3 progress migration; side activities preserve the journey cursor.
- Document the journey acceptance evidence map, migration/resume boundary and the human visual, gesture and accessibility reviews still required before merge.
- Add a step-by-step local human-review checklist with isolated preview setup, adult reproduction checks, all eleven finding/backlog links, voluntary child and return observations, physical-device limitations, and acceptance/triage/sign-off templates; no application behavior changed.

- Evaluate the shipped Squarelark experience with a 50-mission curriculum audit, four-size touch-browser scenario matrix, curated screenshots, twelve learning-through-games proposals, and a dependency-linked redesign backlog; compare Practice/Adventure alternatives without implementing new modes or changing application behavior. Include an ethical parent observation guide and explicitly separate automated/source evidence from unverified child outcomes.

- Keep notation controls ahead of expanded move history on tablet screens and allow the multi-activity curriculum browser test enough time to finish.
- Add Read the Move: 44 original board-based notation examples in four unlocked, selectable stages, starting with basics. Save stage/continuation and assistance per explorer; teach complete SAN, legal special moves and game-record numbers/results/annotations using a pinned local chess.js rules library, without changing existing simplified games or Daily/mastery rules.
- Add a default-on, per-explorer file/rank label toggle to Vision rounds, grown-up prompts and free-board exploration. Hiding visual edge labels preserves target prompts, canonical squares, keyboard access and progress; older backups keep labels on.
- Recommend Foundation garden after profile creation and expand Board Explorer to four activities each for files, ranks, light/dark squares and coordinates. Revisit taught concepts across later practice without locking any world or removing the original Knight Trail or Daily adventure.
- Add reusable four-target Vision practice with White-facing and Black-facing views, optional local Listen, and per-explorer round continuation. Guided activities and requested help count as assisted practice; existing histories, badges and backups are preserved.
- Reorganize the curriculum into six open worlds, retaining existing activity IDs, records and the original Daily pool.
- Extend Meet the Pieces with 24 original movement games and add 36 bounded attack, defense, exchange, gambit, tactical-pattern and king-safety challenges. Add per-topic continuation, saved help provenance, safe king moves and local check/mate/stalemate evaluation without castling or en passant.
- Expand Vision with grown-up-selected hidden coordinate prompts and an unscored, orientation-aware free board. Parent prompts retain the same per-explorer local evidence; free-board exploration does not change mastery or journal history.

- Replace the bootstrap-led README with Squarelark's vision, existing provisional project mark, current features and actionable setup; add child/parent skill guidance and visual learner/recovery/architecture guides, with GitHub icon and @ashwin-patil credits embedded in documentation images and contribution references retained in the documentation hub.
- Accommodate concurrent production-page/PWA asset connections in the local preview server and retain failed browser traces; add a queued-connection regression without changing application persistence or weakening browser assertions.
- Integrate the reviewed application-surface mapping repair from main while retaining all five MVP verification commands and the existing Node/Playwright setup; refresh revision-bound PR evidence after a fresh hosted evaluation.
- Export the latest committed explorers across tabs, with a separate temporary-play rescue download; reject backups exceeding the shared 10 MB UTF-8 byte limit before download or restore without discarding history.
- Stop counting practice that led to a completed route as daily-adventure frustration, while retaining subsequent unfinished-attempt penalties and practice history.
- Merge the governance dependency and Copilot setup corrections into the MVP branch, preserving Node/Playwright installation and extending setup regression expectations for the combined workflow.
- Complete the 50-activity catalog across eight beginner activity types, including rule-checked sliding paths, attacks, alternative knight forks and deterministic pawn races.
- Add short daily adventures, per-explorer attempt history, ten evidence-linked mastery badges, permanent practice-day/week milestones, and parent profile/backup controls.
- Migrate legacy progress without inventing mastery or timestamps; reject stale-tab writes and invalid backup references before replacing saved data.
- Add production offline caching, install metadata and local icons, cache-readiness feedback, and waiting-worker updates that preserve saved explorers.
- Expand engine/storage and phone/tablet browser evidence; document real-device, learner, brand and trusted-base policy gates without claiming human approval.
- Start Squarelark with a phone/tablet-friendly chess adventure: guided piece and square recognition, six knight puzzles, and optional local learner profiles with a trophy, castle reward, and parent summary.
- Add static app tooling, validated content, and Chromium/WebKit browser coverage alongside the existing governance verifier.

## 2026-12-14

- Add optional, explicitly declared application-surface mappings across the configuration schema, validator, and metadata policy; preserve scaffold-only compatibility and fail-closed checks. Document reviewed-base merge before a fresh PR #3 policy event.
- Correct the required `copilot-setup-steps` job identifier, exercise installed governance dependencies with the CLI smoke check, and document that the default-branch fix must merge before a Copilot retry.
- Install pinned governance dependencies before PR Policy evaluation, fixing the missing PyYAML import while preserving trusted-base checkout and read-only permissions.

## 2026-10-06

- Replace PR-body verification declarations with linked-issue and changed-file metadata checks; rely on the separate required `Verify` check for executed evidence and human review for acceptance.

## 2026-10-02

- Add the human-supervised, language-neutral GitHub project scaffold, issue forms, acceptance-audit PR template, configuration contract, and lifecycle guidance.
- Add deterministic offline verification, PR metadata policy evaluation, focused tests, and least-privilege workflow examples.
