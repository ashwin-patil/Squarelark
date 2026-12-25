# Lark Stars and explorer ranks

Stars celebrate participation. They never buy access, measure ability, change a recommendation or expire after a break. Each explorer has a separate record. Treasure shows today's and lifetime Stars and progress to the next rank; today's count refreshes at local midnight without changing saved awards. Lessons show only newly saved awards; Listen reads the same updates. Vision Valley's progress includes notation and the distinct boards in children's Vision rounds, not adult-called targets. The child-facing presentation needs **human review before exposure**.

## What earns stars?

| Reason | Stars | How often, for one explorer |
|---|---:|---|
| `completion` | 5 | First solve of an activity version. Help and demonstrations count. |
| `independent` | 5 | First solve of that version recorded as independent, including after a helped completion. |
| `recall` | 10 | First evidenced independent recovery of a difficulty in a curriculum concept. Requires the recall hook below. |
| `daily-set` | 15 | Once for finishing all three different puzzles in an explicitly identified set, per assigned local day. Help is welcome. |
| `challenge` | 25 | First solve with [curriculum](CURRICULUM_MAP.md) mode `world` and difficulty `challenge` in each playable world, including with help. The entry screen does not matter. |
| `badge` | 30 | Once per newly earned [mastery badge](CONTENT_AND_RULES.md), on the solve completing its linked evidence. Not a trophy, calendar milestone or rank. |

Different reasons stack. A first independent jump earns 10; a hinted jump earns 5, then 5 more for returning independently. A first independent challenge in another world earns 35 before any badge. Solving the same board again in a different session or from another screen does not renew those awards. Repeating a board can still complete a distinct evidenced achievement, such as finishing a new daily set. A wrong answer, intermediate move, hint alone or opening a suggestion earns nothing.

Lifetime rank starts at **0 Little Explorer**, then **50 Pawn Pioneer**, **150 Rook Ranger**, **300 Bishop Adventurer**, **500 Knight Scout**, **750 Castle Guardian**, **1,000 Royal Explorer**, **1,500 Chess Hero**, **2,500 Squarelark Champion**. These are inclusive minimums, separate from similarly named readiness suggestions.

## Producer contract

Use [learning.ts](../src/learning.ts) with the last committed state and the explorer who started the action:

```ts
const { state, newAwards } = await saveEvent(current, profileId, input);
const profile = state.profiles.find(p => p.id === profileId)!;
const { daily, lifetime, rank, awards } = starsFor(profile, localDate());
```

`saveEvent` accepts the existing `RecordInput`. It saves the attempt, help, cursors, badge evidence and ledger in **one** revision-checked transaction. Only its resolved `newAwards: StarAward[]` is a celebration signal. Each row has `reason`, `subject`, `eventId`, `points` and `localDate`. Resolve the event within that profile. No second save. On rejection show the storage error, do not announce or accept the result, and retain the same ID, time and evidence for retry. On conflict reload and check the explorer and activity are still current before retrying.

The revision check runs first, even on retries. At the current revision, `saveEvent` returns the stored state and no new awards for a matching saved attempt, without writing or advancing the revision. The ID must match the explorer's recorded board, visit, outcome, Journey position and bonus evidence (recall link and set day/position). A solve following a miss is a new action and needs a new ID. A Practice retry must also match the recorded set ID, even after a new set replaces the checkpoint. Only new attempts require the current turn. An ID present only in the caller's draft is not a receipt: reload and retry. New attempts apply to stored progress, not other unsaved edits.

Retain the original `now` Date object for an attempt (or the same input object when `now` is omitted). The first submission captures the instant, local day and offset together for in-memory retries, even if the device changes timezone. Captures are separate for each explorer and event ID, even when two attempts share a Date.

`recordEvent` still ignores ordinary duplicate IDs for legacy replay. It prepares state for callers using `saveLearning`, which can still write and advance the revision on redelivery. Neither a proposed state nor temporary play is a successful write. Do not announce rewards from a history diff, reload or restore.

[Daily Puzzles](DAILY_PUZZLES.md) already supplies `input.puzzle` with the pinned selection day and zero-based position. Its three validated solves earn 15 once for that selection day, counted on the final solve's actual local date. Two different sets can finish on the same date. All three solves must be post-upgrade; a set opened but not started before upgrade can still qualify. Do not supply a second `dailySet` tag. A retry must match the original puzzle, board, visit and outcome.

Live lesson saves opt in with `saveEvent(current, profileId, input, { earnRecall: true })`. The producer selects a qualifying miss using the same evidence rules as restore validation, not a recommendation. A retry preserves the original proof or decision not to claim; it cannot claim a different miss. Unscored replay and temporary play do not opt in.

The following optional `input.starEvidence` fields are validated evidence, not instructions to award a bonus:

- `recallOf: missEventId` on a solved independent return. Name the latest relevant attempt in the same concept: an independent `wrong-answer`, `bad-trace`, `illegal-move` or `unsolved` since upgrade. Ignore `progress` and parent targets. Require two distinct solves outside the concept since that miss, or a different session on a later local date. No visible piece matching, parent target or same-board help on the return date. This narrower bonus does not change the [recall queue](SPACED_RECALL.md). A suggestion alone is not proof.
- `dailySet: { day, position }` on each of three distinct world solves, in order `1`, `2`, `3`. For this standalone hook, `day` is the first solve's captured `YYYY-MM-DD`; keep it across pauses, midnight and timezone changes. The third solve earns the bonus on its actual completion date. Both contracts share the same once-per-day bonus identity. Do not tag pinned Daily Puzzles, ordinary replays, Practice Playground sets, journey stops, Vision or the existing four/five-stop Daily adventure.

Both fields may accompany a matching solve. Omit the entire object if neither applies. Invalid evidence rejects the change; never supply an amount, rank or arbitrary reward ID. V7 marks Daily adventure attempts with `dailyAdventure: true` so their session stays ineligible for puzzle-set credit after the adventure is replaced.

## Storage and migration

Learning state v7 adds `stars: { start, awards, helpRequests? }` to every profile. V1-v6 migrate with `start` equal to the original history length and an empty ledger. No credit for older attempts, including practice/completion pairs, classified solves and existing badges. A real new solve of an old activity can earn its first stars. Original evidence still counts toward the unchanged badge criteria. New and explicitly reset explorers start at zero; deleting one profile does not affect others. [Backup and rollback](CONTENT_AND_RULES.md#backup-safety) replace, never merge.

The [ledger](../src/stars.ts) stores the first `eventId` per `(reason, subject)` in journal order. Subjects are `activityId@contentVersion`, concept ID, set day, world ID or badge ID as appropriate. Dates come from each event's recorded local date and offset, not the viewer's clock. Moving the clock changes the queried day, never the lifetime sum. Totals, points and rank are not imported counters. Loading, saving and restoring replay the rules and reject mismatches, duplicates, missing entries and broken links. This checks consistency, not authenticity of a locally editable file. Changes to point values, identities or qualifying curriculum mappings require explicit versioning so prior awards remain valid.

`retainHelp` saves a hint or demonstration's board version, strength and local day without adding an attempt. Each request's `after` counts **all** preceding history rows, including legacy rows. These counts must be nondecreasing from `start` through `history.length` inclusive. Outstanding help must match or exceed the strongest request even before another attempt. A request on Monday followed by a helped finish on Tuesday still blocks Monday's same-board recall if the clock moves back. A later independent solve can earn ordinary independent credit. Help requested after a valid recall never cancels it.

New Daily Puzzles sets record the history boundary at which they were opened, and requests record the selected day and step. An unstarted v6 set without recorded puzzle attempts is known to be open at upgrade, so it gets that boundary without inferring earlier transfers. Once a step is open, solving that board elsewhere transfers any outstanding activity help to the step before clearing it from the activity. The strongest help stays with the step until its own solve. Restoring a backup checks both the transfer and the eventual solve. A one-off assisted solve elsewhere is not itself a transfer, and older sets without an opening boundary cannot prove when they were selected before their first recorded action.

Post-upgrade attempts cannot drop recorded help on a board until its completion, even across sessions or detours. Older saves without `helpRequests` retain pending strength, but cannot establish the date of an unrecorded request. Classified attempts and helped completions before upgrade still rule out same-board recall on their recorded day. Unclassified legacy practice alone cannot establish help. New badges must include the first qualifying sequence of independent evidence in order; omitting a badge and its stars together or moving both to a later replay is invalid. Historical badge links retain their earlier validation rules.

## Stickers and practice days

[Celebrations](../src/celebrations.ts) project one predetermined sticker per recorded local day from the first qualifying child solve, helped or independent. Practice days and the best consecutive run are derived from child practice, not parent Vision or merely opening the app. Neither uses the Stars ledger or creates another award ledger.

`savePrizeViewed` is a revision-checked acknowledgement of an earned sticker for one explorer. Closing an open sticker acknowledges it; leaving a lesson, opening Treasure or restoring a backup does not. Temporary play cannot collect stickers. A pending acknowledgement does not prevent leaving a journey lesson or opening the journal. A failed write leaves the sticker available and keeps the failed sticker acknowledgement visible even if the outing itself saves. A stale callback after reset or replacement cannot mark the new explorer's prize viewed. Backups preserve earned history and viewed markers. Older profiles without `viewedPrizeIds` fill the sticker book from dated solves with those stickers already marked viewed; an explicit empty array preserves genuinely unviewed prizes.

## Explorer profile (#119)

The current streak counts the run ending today or, if today has no qualifying practice, yesterday. Walk backward over saved local date labels, not elapsed hours. Future dates do not extend or hide the current run. The personal best and sticker book still use the full eligible history. Opening Profile is read-only; only **Close sticker** writes a receipt.

| ID | Implementation and evidence |
|---|---|
| AC-01 | [Navigation](../src/app/page.tsx) and [shared Profile and Treasure sections](../src/components/ExplorerPages.tsx). [Reward scenarios](../tests/e2e/rewards.spec.ts) cover fresh, paused, restored, temporary and switched explorers, journal evidence, and saved state before and after an explicit close. |
| AC-02 | [Streak selector](../src/celebrations.ts), [calendar cases](../tests/app/celebrations.test.ts) and [live rollover scenario](../tests/e2e/rewards.spec.ts). Compare the current run and best after midnight and a break. |
| AC-03 | [Palette rules](../src/app/globals.css), [backup behavior](CONTENT_AND_RULES.md#backup-safety), [save tests](../tests/app/learning.test.ts) and [browser scenarios](../tests/e2e/rewards.spec.ts) for isolation, failure, reload, preview, focus, hints and coordinates. Visually inspect both piece colors, light and dark squares, trace, hints, status and capture rings in both orientations for every theme. |
| AC-04 | The [short-phone check](../tests/e2e/rewards.spec.ts) keeps the lesson header within 60 CSS pixels at 320px wide. The compact buddy switcher retains its full accessible name. **Human review pending:** On phone and tablet, try touch, keyboard and enlarged text. Check long names, board room, preview labels, the separate switcher and settings, and that participation, personal best and mastery feel distinct without pressure. |

The [field guide header](images/field-guide.svg) reflects Profile. The reward diagram still describes the same credit rules. The [walkthrough](media/first-trip.md) crops omit the header and use the original board; no poster, film or archived evaluation screenshots changed for this feature.

## SQ-14 acceptance evidence

| ID | Evidence |
|---|---|
| AC-01 | [Star identity tests](../tests/app/stars.test.ts): rank boundaries, stacking, help, replays and bonus proofs. [Learning tests](../tests/app/learning.test.ts): diagnostics, guided work and old practice pairs. |
| AC-02 | [Saved reward tests](../tests/app/stars.test.ts): IndexedDB failure, retry, stale revision, reload, clock and timezone changes, isolation, reset, restore and invalid credit. [Compatibility tests](../tests/app/learning.test.ts) and [browser journey](../tests/e2e/journey.spec.ts): preserved routes and saved history. |
| AC-03 | [Participation versus readiness](../tests/app/stars.test.ts) compares identical histories with and without stars. [Badge tests](../tests/app/learning.test.ts) retain the independent evidence thresholds. **Needs human review:** can a caregiver explain help, later independence, replay limits and why a rank is not mastery? Record decision and revision on the PR before exposing these rules. |

## SQ-15 acceptance evidence

| ID | Evidence |
|---|---|
| AC-01 | [Celebrations and persistence](../tests/app/celebrations.test.ts) covers helped and first solves, saved dates, midnight, repeat solves and breaks, failed writes, duplicate acknowledgement, interruption, migration, restore, reset and explorer isolation. |
| AC-02 | [Reward projection](../tests/app/reward-progress.test.ts), [Stars persistence](../tests/app/stars.test.ts) and [browser checks](../tests/e2e/rewards.spec.ts) cover actual committed changes, one Daily Puzzles and recall bonus each, rank, separate world progress and unchanged badge evidence. Browser attachments: `treasure-trophies-rank-worlds-and-stickers`, `accepted-daily-puzzle-bonus`, `accepted-recall-bonus`. |
| AC-03 | [Reward browser checks](../tests/e2e/rewards.spec.ts) cover offline play, keyboard Done, static rewards, recovery of an interrupted sticker and leaving during a held write. The [movement](../tests/e2e/move-feedback.spec.ts) and [notation](../tests/e2e/notation-feedback.spec.ts) checks cover spoken reward updates; movement also checks that temporary play has no sticker controls. Browser attachment: `saved-success-with-static-sticker`. **Needs human review:** check that trophies, mastery and participation are distinguishable and that a child can stop without pressure. |
