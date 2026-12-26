# 🏗️ Squarelark at a glance

[Project home](../README.md) · [All docs](README.md) · [Non-technical play guide](PLAY_GUIDE.md)

**One static web app; learning happens in the browser.** There is no application backend, account service or runtime AI dependency.

## 1. System boundary

![System map: a static host delivers the UI and production service worker; browser-local components handle game rules and learning, with separate IndexedDB records and cached app files. Backups are explicit user-managed JSON files. Credit: GitHub @ashwin-patil.](images/system-map.svg)

**Local storage:** cached files enable offline delivery; IndexedDB retains explorers. Separate `localStorage` entries hold caregiver verification data and the Listen preference. A normal app-cache update does not delete learning records or settings. Browser data cleanup can remove them all. Explorer backups exclude both device settings and leave the browser only through a user-requested download; no backup-upload service exists.

The [Listen preference](../src/voices.ts) stores one selected voice identifier at `squarelark.listen.voice`, never a voice inventory or an explorer field. After unlock, [Grown-ups](../src/components/VoiceSettings.tsx) refreshes the list on `voiceschanged`. Preview and lessons resolve the choice against the current local English list on each request; they never submit an utterance without an explicit matching voice.

## 2. Component map

| Component | Responsibility | Start reading |
|---|---|---|
| App shell | Active explorer, screen navigation, save guard and visible persistence errors. | [`src/app/page.tsx`](../src/app/page.tsx) |
| Field guide | Buddy selection, Adventure entry, side-practice recommendation, reusable artwork/icons, and local speech. | [`FieldGuide.tsx`](../src/components/FieldGuide.tsx) |
| Recommended journey | Piece-first route, preserved classic runs, responsive winding map and an explicit end state. | [`journey.ts`](../src/journey.ts), [`ExplorerPages.tsx`](../src/components/ExplorerPages.tsx) |
| Shared board | Accessible 8×8 board, pure board-space math, unified pointer tracing and drag-and-drop gestures, SVG ribbon/arrow/error overlays, and piece motion. | [`board/Board.tsx`](../src/components/board/Board.tsx), [`board/useBoardGesture.ts`](../src/components/board/useBoardGesture.ts), [`board/BoardOverlay.tsx`](../src/components/board/BoardOverlay.tsx), [`board/geometry.ts`](../src/components/board/geometry.ts) |
| Mission player | Board-led lesson stage, activity feedback, all-piece trace and move mistake cues, hints/demonstrations and attempt delivery. | [`MissionPlayer.tsx`](../src/components/MissionPlayer.tsx) |
| Notation learning | Four-stage lobby, finite board/record tasks, promotion choices and explanations, reusing the shared board and save boundary. | [`NotationPlayer.tsx`](../src/components/NotationPlayer.tsx), [`notation.ts`](../src/notation.ts) |
| Explorer pages | Daily outings, playable readiness worlds, app-chosen/parent Vision, unscored free board, treasure room and journal. | [`ExplorerPages.tsx`](../src/components/ExplorerPages.tsx) |
| Grown-up area | Device PIN, profile settings, pause, backup/restore and confirmed reset/deletion. | [`CaregiverGate.tsx`](../src/components/CaregiverGate.tsx), [`GrownUps.tsx`](../src/components/GrownUps.tsx) |
| Content + rules | Original first trail/full catalog, schemas, move geometry, objectives and bounded solving. | [`content/`](../content/), [`game.ts`](../src/game.ts), [`engine.ts`](../src/engine.ts) |
| Learning + storage | Foundation recommendations, per-explorer journey cursor/outing count, event validation, assistance, round and adventure continuation, badges/calendar, migration and revision-checked transactions. | [`curriculum.ts`](../src/curriculum.ts), [`journey.ts`](../src/journey.ts), [`learning.ts`](../src/learning.ts) |
| Offline delivery | Cache readiness, update messaging, content-hashed precache and static preview. | [`pwa.tsx`](../src/pwa.tsx), [`build.mjs`](../scripts/build.mjs), [`service-worker.js`](../scripts/service-worker.js) |

The static host is a delivery dependency, not a learning-record API. Shared-browser profiles separate records but are **not an authorization boundary**.

### Caregiver access ([#124](https://github.com/ashwin-patil/Squarelark/issues/124))

[`caregiverGate.ts`](../src/caregiverGate.ts) keeps one versioned record per origin at `squarelark.caregiver`, outside the explorer schema, IndexedDB, export and restore. Each secret has a separate random salt and a Web Crypto PBKDF2-SHA-256 (600,000 iterations) derived, non-extractable HMAC key for signing/verifying a fixed purpose. Only salts, verification tags and retry state persist. The 128-bit random recovery code is shown during confirmation only. Web Locks serialize attempts and replacements; a stale setup or recovery cannot overwrite a newer pair. Storage events revoke open settings in other tabs. Missing capabilities, malformed records and access failures do not grant access. If only IndexedDB fails, temporary-play rescue still requires the gate. This is a casual deterrent, not protection against a device owner, storage removal, clock changes or offline guessing.

| Criterion | Source and review evidence |
|---|---|
| AC-01 | [Gate UI](../src/components/CaregiverGate.tsx), [form, lifecycle and explorer scenarios](../tests/e2e/caregiver-gate.spec.ts), [blank card and retry tests](../tests/app/caregiver-gate.test.ts). Human usability review pending. |
| AC-02 | [Gate storage and verification](../src/caregiverGate.ts), [capability, contention and offline scenarios](../tests/e2e/caregiver-gate.spec.ts), [temporary backup and stale tabs](../tests/e2e/learning.spec.ts). |
| AC-03 | [Real setup and unlock fixture](../tests/fixtures/grownups.ts), [rotation, failure and backup isolation](../tests/app/caregiver-gate.test.ts), [offline recovery with Stars](../tests/e2e/caregiver-gate.spec.ts), [independent confirmations](../tests/e2e/learning.spec.ts). |
| AC-04 | [Family guidance](FAMILY_GUIDE.md), [recovery steps](PLAY_GUIDE.md#-keep-progress-safe), [adult device checklist](PWA_AND_DEVICE_REVIEW.md#needs-human-review-checklist). Requires independent human review. |

The [printable chess card](../public/recovery-card.svg) is a static asset in the [offline build](../scripts/build.mjs), not a generated export. Setup, change and recovery offer it before revealing a code. WebKit can bypass the service worker for direct downloads, so the gate fetches the cached asset and downloads those bytes as a Blob. The [offline scenario](../tests/e2e/caregiver-gate.spec.ts) compares the file with the blank original and checks all eight groups and text fit in print media. Never include credentials or a completed card in evidence.

Record exact commands, results and revision with the change. The [backup illustration](images/backup-flow.svg) now names the PIN. The remaining guide diagrams and [First Trip sequence](media/first-trip.md) do not describe the old prompt. No walkthrough or poster edit is needed for that sequence; full film inspection belongs to [#120](https://github.com/ashwin-patil/Squarelark/issues/120). Historical evaluation captures stay unchanged.

## 3. From an attempt to saved progress

![Progress flow: evaluate an action, apply deduplicated learning events to the captured explorer, then validate and compare the stored revision inside a transaction. Commit history, cursor and awards together, or show an explicit error. Credit: GitHub @ashwin-patil.](images/progress-flow.svg)

| Invariant | Why it matters |
|---|---|
| Completion, journey/daily outing cursor and awards commit together. | A saved reward cannot get ahead of its learning evidence. |
| Duplicate event IDs do not create new history/rewards. | Retrying delivery does not double-count. |
| Hinted/demonstrated work stays marked as assisted. | Participation is not silently promoted to independent mastery. |
| A stale revision cannot overwrite newer progress. | Another tab's committed work is protected; this is conflict detection, not live collaboration. |
| Stable activity IDs, skill mappings and content versions persist. | Content edits must not reinterpret old evidence. |

Vision records canonical target IDs, facing and round-versus-parent mode. Parent targets use stable per-square IDs but generic learner-facing titles and prompts; they do not advance app-chosen round cursors. Orientation changes board order, labels and keyboard travel, not the coordinate passed to the rule engine. Free-board state is ephemeral and emits no progress. Journey detours do not move the cursor, and replay uses a new run identifier so earlier route evidence cannot advance a replay. Only the journey place and outing count resume; in-progress board selections/moves do not.

Learning state v6 [pins migrated runs to the original route](CONNECTED_JOURNEY.md#restoring-an-explorer-sq-07). The cursor is meaningful only with its run and route. World presentation uses the mission's piece or topic; classic tower credit, skill IDs and the attempt contract below do not use readiness world IDs.

### Attempt contract for recall and rewards (SQ-04)

Learning state v5 adds one optional `diagnostic` code to a history row. New submissions have one row, not a practice/completion pair. Use the enclosing explorer and event `id` for deduplication, `activityId` + `contentVersion` (currently 1) for content identity, and the recorded `skills` for evidence. Do not infer a new skill from a title, route position or later curriculum. A session can contain several real replays. Retries reuse the original ID and time.

| `diagnostic` | `outcome` | Recorded action |
|---|---|---|
| `wrong-answer` | `practice` | Submitted choice, set or placement, legal move missing an endgame goal or notation prompt, or incorrect record answer. |
| `bad-trace` | `practice` | Checked ribbon did not match a valid path. |
| `illegal-move` | `practice` | A committed destination failed the applicable move rules. |
| `progress` | `practice` | Legal intermediate action, including a correct notation move awaiting its record answer or the first move on an endgame board with a reply. Not a mistake or a solve. |
| `unsolved` | `practice` | Legal play ended without achieving the objective, including a draw. Not a rule error. |
| `solved` | `completed` | One completed example. Count the completion once, never add the diagnostic as another win. |
| absent | either | Unknown diagnostic. Preserve old completions and assistance; never infer an error from old practice, even beside a completion. |

Help alone updates `pendingHelp`, not history or practice days. The strongest help persists through retries, restarts and reloads until completion. `assistance` is independent of the diagnostic: `hinted` and `demonstrated` are not independent evidence, and guided solutions always count as demonstrated on new attempts. Selection edits, promotion prompts, cancellations, off-board gestures and restarts submit nothing. No pointer tracks, rejected squares, answer strings, device IDs or telemetry are added. Explicit local backup includes the codes; shared-browser profiles are not private from one another.

Both IndexedDB and the [backup importer](CONTENT_AND_RULES.md#backup-safety) validate each explorer's journey even without Daily: only ordered completions can advance a run, and only the fourth marker of a complete ordered Vision round can finish that stop. A save failure leaves committed history, help, cursor and awards together at the prior revision; the player accepts the pending action only after a successful retry. Temporary play is explicitly in memory and separate from committed saves.

Practice adds an optional per-explorer checkpoint and history-row `practiceSetId` to learning state v6 without changing the IndexedDB or backup envelope versions. Both readers validate that the checkpoint uses registered world activities and that its ordered completion IDs refer to matching history rows stamped with that set ID, including profiles without Daily saves. Progress is derived from those completions, and the checkpoint and attempt are saved in one revision-checked write. Older strict v6 readers can reject the added fields; use a [Practice-aware build for recovery](CONTENT_AND_RULES.md#backup-safety).

**Evidence for [#21](https://github.com/ashwin-patil/Squarelark/issues/21):** AC-01 [learning](../tests/app/learning.test.ts), [trace cancellation](../tests/e2e/movement.spec.ts) and [notation](../tests/e2e/notation.spec.ts); AC-02 [wire fixtures](../tests/fixtures/progress.ts) and the saved-explorer and diagnostic suites in learning; AC-03 [failed writes, retry and temporary completion](../tests/e2e/diagnostics.spec.ts), [stale tabs and pause](../tests/e2e/learning.spec.ts), [offline reload](../tests/e2e/offline.spec.ts) and no-Daily validation in learning. AC-04 needs human review of the retained fields, backup contents and rollback instructions; automated checks cannot establish approval.

Movement activities add a discriminated `movement` content kind and distinct `movement-<piece>` practice skills, not new badge evidence. The player validates full square sequences against empty-board geometry and renders SVG movement arrows over the shared keyboard-accessible board. Pointer samples are interpolated in board coordinates; taps and keyboard choices feed the same path check. Existing v3 history/completion/help fields persist the new activities without a storage-shape change; old IDs and skill mappings are untouched. The explicit `dailyKinds`/`dailyCatalog` keep new practice out of the legacy Daily discovery schedule.

Challenge kinds add 12 interaction and 24 tactic/king-safety positions in `content/deferred.json`. Objective predicates check resulting attack/defense/trade/gambit or tactic geometry; challenge-only safe-move generation prevents self-check, king capture and unsafe king destinations. Local mate/stalemate evaluation searches every opposing piece's legal safe move while intentionally omitting castling, en passant and promotion choice. `interaction-<topic>` and `tactic-<topic>` evidence is independent from legacy badges and the original Daily pool.

Notation adds 44 authored `notation` activities, with a pinned `chess.js` dependency bundled locally. It is isolated from the simplified engine: FEN retains turn/castling rights; canonical SAN setup moves establish history, especially the immediate en-passant double move. Legal verbose moves determine SAN, captures, promotion and both castling-piece updates. Checkmate is evaluated from all legal replies in the resulting position, not from an assumed opponent response. No arbitrary position/PGN input or opponent is exposed.

The additive v3 `notationStage` preference defaults to `basics` for older saves/backups. Existing completion records derive section/stage continuation; no transient in-puzzle state is saved. `notation-<topic>` practice cannot earn existing badges or enter the original Daily pool. Guided content always records demonstrated work; explicit help is saved before reveal, and pending attempt retries retain event IDs. Record tasks save completion only after both the board move and metadata answer succeed.

The [defense pack](CONTENT_AND_RULES.md#defense-and-king-safety-sq-20) and [mixed tactics](CONTENT_AND_RULES.md#mixed-tactics-sq-21) use [legalPosition](../src/legalPosition.ts) for authored full FENs. [Defense](../src/defense.ts) checks protective moves; [mixed tactics](../src/mixedTactics.ts) checks relationships, mates and bounded exchanges. Their [position player](../src/components/PositionPlayer.tsx) shares Board input and the saved help, attempt and reward callbacks. It keeps the original position until a successful move is saved, then displays the rules library's resulting position (including both castling pieces). A recognition tap never moves a piece. No new storage fields or opponent are needed.

[Mini Chess League](MINI_CHESS_LEAGUE.md) shares Board input without registering a mission. Its [stage 1–7 turn evaluator](../src/miniChessLeague.ts) uses movement geometry for kingless drills and replays a bounded local move list from `legalPosition` for chess. Replaying rather than retaining just the last FEN preserves en passant and repetition. Only the mounted player owns moves and hints; no save, learning event or award callback is involved.

[Endgame Playground](ENDGAME_PLAYGROUND.md) uses the same legal boundary. The [evaluator](../src/endgame.ts) tests the goal on resulting positions, including all four promotion choices. The [player](../src/components/EndgamePlayer.tsx) shows a legal example reply on request only after the first learner move is saved. The reply is not an attempt, a general opponent or a guaranteed line. An interrupted exercise restarts its board with saved assistance; no position history is added to storage.

[Puzzle Masters](PUZZLE_MASTERS.md) reuses the Endgame player but records `mastersMove` on its own v7 events. The [rules](../src/masters.ts) reconstruct the selected branch from the last unfinished first move and the versioned local reply. Writes and imports check the move against its position and diagnostic. A reply is not an event. [Stretch advice](../src/advanced.ts) reads recall's independent event IDs and source/target links without writing a rank or changing the explorer's route.

### Local full chess

Stages 8–10 share a [separate controller](../src/fullChess.ts) and [player](../src/components/FullChess.tsx). Each move comes from the current legal list. The controller keeps every move, builds the next board from its resulting FEN and compares the first four FEN fields against prior positions, excluding move clocks. The standard start is the only player entry point. No arbitrary game import, persistence, feedback to the learning system or automatic replay.

The [worker](../src/opponent.worker.ts) runs an [original selector](../src/localOpponent.ts) with the already pinned chess.js 1.4.0 ([BSD-2-Clause notice](../public/chess-js-license.txt)). No engine download or new dependency. Stable move ordering breaks ties. Think ahead examines immediate legal replies, not a deep search. At 500 ms the controller can terminate the search and use an already legal candidate. Worker errors offer a retry. Generation, position revision, side and attempt must match before a legal reply can advance the game once. Hiding, pausing or asking to leave invalidates pending work, even when returning to the same position. Unmount ends the worker and drops the game. The existing static build precaches the worker chunks and notice alongside the page.

## 4. Offline and update lifecycle

![Offline lifecycle: build and version app files, precache and confirm readiness, then play offline. A new worker waits until all old windows close before activating; learning records are retained. Credit: GitHub @ashwin-patil.](images/offline-flow.svg)

No forced `skipWaiting` update or mid-lesson reload. Asset-cache version, learning-state schema version and activity content version are separate contracts. Offline caching is production-only; public hosting must serve `out/` at the origin root over HTTPS. Public deployment still requires approval.

## Change safely

| Changing… | Check / read |
|---|---|
| Activity content or objectives | `npm run validate:content`; [content rules and provenance](CONTENT_AND_RULES.md). |
| Progress, help, adventures or awards | [`tests/app/learning.test.ts`](../tests/app/learning.test.ts), [`tests/app/progress.test.ts`](../tests/app/progress.test.ts); [technical decisions](DECISIONS.md). |
| Screens or interaction | [`tests/app/board-geometry.test.ts`](../tests/app/board-geometry.test.ts), [`tests/e2e/board-input.spec.ts`](../tests/e2e/board-input.spec.ts), [`tests/e2e/first-adventure.spec.ts`](../tests/e2e/first-adventure.spec.ts), [`tests/e2e/learning.spec.ts`](../tests/e2e/learning.spec.ts), [`tests/e2e/movement.spec.ts`](../tests/e2e/movement.spec.ts); human review where automated checks cannot establish usability. |
| Offline caching or preview delivery | [`tests/e2e/offline.spec.ts`](../tests/e2e/offline.spec.ts), [`tests/test_preview_server.py`](../tests/test_preview_server.py); [device/hosting notes](PWA_AND_DEVICE_REVIEW.md). |
| Any implementation | `python scripts/verify.py`; preserve issue scope, acceptance IDs and revision-bound evidence. |

**Evidence boundary:** Chromium phone/WebKit tablet emulation is not physical Android/iOS certification. Mastery thresholds are documented heuristics. See the [merged MVP acceptance record](https://github.com/ashwin-patil/Squarelark/pull/3) for the owner's decision and [device checklist](PWA_AND_DEVICE_REVIEW.md#needs-human-review-checklist) for unperformed qualification.
