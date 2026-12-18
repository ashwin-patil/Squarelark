# Spaced recall for one explorer

[SQ-11](https://github.com/ashwin-patil/Squarelark/issues/27) adds a **suggestion**, not a route or a reward. The intervals and level names are proposals for curriculum review, not measurements of learning.

```ts
const { concepts, queue } = recallFor(profile, { today: localDate(now), sessionId: visit });
```

Pass one validated explorer from [learning](../src/learning.ts), a local calendar date and the current session ID. [The projection](../src/recall.ts) replays the journal in saved order. `concepts` includes the evidence and schedule even when nothing is due. `queue` has at most one suggestion per due concept. Each includes a versioned activity, a `selection` code, an explanation and a `reason` pointing to the scheduling event. Resolve evidence IDs **within this explorer only**. No queue, new event or progress field is saved.

The caller can offer the first item, pause or ignore the list. Do not make a child clear a backlog. Today, Daily, the journey, Vision rounds, help, points and badges continue to use their own rules. This module does not start an exercise or change the current UI.

## When to offer another try

| Recorded evidence | Next suggestion |
|---|---|
| Independent `wrong-answer`, `bad-trace`, `illegal-move` or `unsolved` | After two distinct completed activities outside this concept, or on another visit if there was no room. An unsolved game is not necessarily a rule error. |
| Hinted, demonstrated or guided attempt, or visible-answer recognition completion | Next session. Help takes precedence over a miss. Requesting help without submitting does not create a turn. |
| Independent solve | After 1 local day. Each independent solve on or after the due date advances one step: 3, 7, 14, then 30 days repeatedly (an approximation of monthly). |
| Older completion without a diagnostic | Revisit next session; retain completion, but do not manufacture independent recall or transfer. Undated v1 keepsakes cannot start a schedule. |
| Legal intermediate `progress` or unclassified old practice | No schedule, miss, spacing credit or level change. An attempted board is no longer unseen. |

**Daily is a group, not a visit.** Pass the page's `visit`, never the Daily ID. [The player](../src/app/page.tsx) records the adventure ID instead of the visit for Daily, and only the latest adventure is saved. For that group or a possible replaced adventure, a different ID alone cannot show a return. Wait for a later local day, even after a same-day reload. A miss can still return after two other activities.

The queue and the next recorded solve use the same return rule. Ordinary visits can return the same day: reopening can qualify a different board, while midnight alone does not count. If the tab stays open, offer a return after **one whole intervening local date** (for example, Monday to Wednesday). This proposed fallback prevents a session ID from hiding an invitation indefinitely. Time alone never earns independent credit. Merely opening Daily later does not turn individual Worlds attempts into Daily rows.

Only a finished adventure can be replaced. Its start date must differ from the new adventure's, but travel can move the local date backwards. Look for at least one row on a **different** date, in either direction. All rows must be in the Daily pool without journey positions and show exactly four or five completions. Each practice attempt must lead to the same stop under that ID until solved. V5 cannot distinguish a Worlds visit with identical history. Conversely, an outing started earlier but played only on the replacement date looks like same-day Worlds and is not inferred to be Daily.

A fresh miss or immediate correction starts the gap again, not the interval ladder. A supported example on a different board neither counts toward the gap nor erases completed activities: one outside activity on each side of a guide still makes two. The queue then offers a retry in the same visit, citing the original miss. Help on the missed board restarts that gap even on another date. Without a miss, help alone still waits for a return. Reopening the missed board on the same date does not remove the two-activity safeguard.

A same-day replay of a helped answer cannot earn independence, even across sessions. Retain the help and completion history for **each** board and local date, so returning across a timezone boundary cannot hide earlier help or a solved target. A fresh independent solve after help or a miss restarts at one day. Earlier achievements remain visible.

Solving a different board independently before the next visit can start that interval without cancelling the promised review. A later miss can still earn a spaced retry in the same visit. Neither the miss nor its same-visit recovery serves the assisted review. On return, if both the interval and assisted review are due, offer one activity with the help explanation. An early independent review does not count as delayed recall or move the interval.

Dates use each event's captured `localDate`, not its UTC date or the reader's current offset. Calendar boundaries, including short days and travel, are not proof that 24 hours elapsed. Early independent rehearsal does not postpone or advance the due date. A long absence adds no debt, level or penalty: just one invitation per concept, with the next interval measured from the actual return. The least recently addressed due concept comes first; serving it moves it behind untouched ones, even if it needs another try.

## Which board and what the evidence means

Look up `activityId` **and** `contentVersion` in the [curriculum](CURRICULUM_MAP.md). No prerequisite locks. Skip guided solutions and hidden parent targets. The free board has no journal entry. For app-chosen Vision, respect the next saved marker or the first marker of the next round; never jump the cursor for novelty.

The [piece player](../src/components/MissionPlayer.tsx) shows the target and labels every choice. Matching those visible clues is supported practice even when no hint was requested. Recognition can be offered again, but a match reaches at most Learning until an unguided prompt exists. This interpretation is local to recall: it does not rewrite the journal's assistance field or change awards.

Prefer an unseen exercise of the same format, then an unseen alternative in the concept, then the least recently tried different exercise. Break ties in curriculum order. A single-example pool can repeat the last exercise when due. A board with pending help comes last; the player still retains that help. “Unseen” means no recorded exposure or completion here, not that the child has never encountered the board.

An unseen Vision Lab transfer board is suggested for recall or as the lobby's next board only after a qualifying independent solve on its linked source. Earlier misses or supported plays can still lead to a related revisit or repeat, and all Lab boards remain available for manual selection in the lobby.

| Highest evidence reached | Required event links |
|---|---|
| Discovered | First qualifying attempt |
| Learning | A completion, including guided work or a correction |
| Growing | An independent solve, not a quick correction or copied demonstration |
| Remembered | An independent solve due after a prior independent solve |
| Mastered | At least two such delayed recalls and an independent solve of an authored transfer **after** its linked independent source |

For movement traces, solving `move-knight-02` and then `move-knight-04` independently today can show a change of board, but not delayed recall. Only the **first completion** of the target on that local date can qualify. Finishing `-04` first, even as an uncredited correction, rules out a transfer claim for replaying it later today after `-02`. Repeating `-02` tomorrow can show delayed recall, but not transfer.

Vision Lab transfer instead requires the target's **first recorded exposure** to be an independent solve after its linked source. A prior recorded miss or supported attempt disqualifies that target for transfer even on another day; it can still count for delayed recall when due.

Never infer transfer from a new ID, orientation, title or points. The six movement concepts and selected Vision Lab boards have authored source/target pairs. Concepts without a pair need an unguided exercise to reach Remembered and cannot reach Mastered. A recorded solve cannot establish real-world understanding or rule out help outside the app.

## Acceptance evidence

The [controlled-clock cases](../tests/app/recall.test.ts) use [calendar fixtures](../tests/fixtures/recall.ts) and [published saves](../tests/fixtures/progress.ts).

| ID | Review target |
|---|---|
| AC-01 | `spaced recall`: full ladder, early and same-day replay, miss recovery, spacing, sparse fallback, all-concept rotation, offset/year changes, leap day and long absence. Help is also exercised under AC-02. |
| AC-02 | `concept evidence`: linked transfer vs repeated recall, guidance, copying, selection fallbacks, legal progress, explicit diagnostics and old practice. |
| AC-03 | `local replay`: two profiles with saved journeys, adventures and rounds, IndexedDB reload and backup replacement, completed four- and five-stop Daily replacement, hidden targets and unchanged selectors. AC-01 also compares Worlds evidence before and after opening Daily. |
| AC-04 | **Needs human curriculum review.** Try a missed single-example activity, a helped trace, a changed board and a return after a long gap. Check the proposed open-tab return after one intervening date, intervals, evidence thresholds, explanations and optional stopping point. Record reviewer, revision, decision and exceptions on the PR. Automated checks do not establish this. |
