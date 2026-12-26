# Practice questions: authored baseline and generator v1

[Task #135](https://github.com/ashwin-patil/Squarelark/issues/135) is the first part of
[the Practice request](https://github.com/ashwin-patil/Squarelark/issues/130). **Live selection still chooses authored boards.**
The player can now [resume pinned questions](#saved-questions-136). Wider coverage and live integration belong to
[#137](https://github.com/ashwin-patil/Squarelark/issues/137) and [#138](https://github.com/ashwin-patil/Squarelark/issues/138), respectively.

## Entry inventory (AC-01)

| Entry | What varies now | Fresh-question policy |
|---|---|---|
| [Daily Puzzles](../src/dailyPuzzles.ts) | Three saved slots. Familiar warm-up, reinforcement, recent difficulty, changed board or earned transfer; starter fill when evidence is thin. | Vary an eligible independent slot only. Keep guided reinforcement, intentional exact retries, pending help, saved sets and replay pinned. Never invent a transfer. |
| [Daily Adventure](../src/learning.ts) | Four or five stops. Introduction order, exposure, mistakes, explorer/date tie-breaks, short reviews and transfers. | Vary eligible stops, not roles, length, preview semantics or saved route. A new date is not permission to reroll unfinished work. |
| [Practice Playground](../src/practice.ts) | Suggested Quick Play / Big Adventure (5/9 activities, about 5/10 minutes), or world, piece and skill picks. Due work, evidence, help and difficulty affect order. Small pools shorten sets. | Keep the selected scope, opt-ins, fluency exposure, mystery restrictions, named sources and easier finish. Vary independent questions, not the curriculum mix. |
| [Side practice](../src/curriculum.ts) and [world trails](../src/worldTrails.ts) | Foundation, review, piece or Vision suggestion; current trail stop, linked follow-up or manual card. A duplicate Journey suggestion can be hidden. | Vary fresh independent practice within the chosen exercise. Keep a requested exact example, paired demonstration, in-progress line, Journey and original Knight Trail fixed. |
| [Vision practice](../src/components/ExplorerPages.tsx) | Four markers per round, cycling through 12 squares. Orientation and labels are presentation. | Later: vary app-chosen targets. Never change a grown-up's spoken square. Free board is unscored and out of scope. |
| [Vision Lab](../src/visionLab.ts) | Choose a card or use Try next / Revisit. Authored rebuild, change, pattern, ghost, defender and safety boards. | Later: vary layouts and choices within the same relation, piece knowledge, stage and answer count. Preserve the observed board through recall. |
| [Read the Move](../src/components/NotationPlayer.tsx) | Four open stages; Continue selects the first unfinished example or the learner chooses one. | Later: independent basic, capture/check and complete-notation positions with canonical legal SAN, including setup history. Keep guided moves, record-reading examples, annotations, results and named/historical games exact. |
| [Mini Chess League](../src/miniChessLeague.ts) | Players choose stages. Pawn crossing, Knight picnic, Rook patrol, Bishop or knight?, Royal escorts, The rook net and Two little teams have fixed starts but variable play. | Later candidates: equivalent starts for drills 1–4 and short legal positions 5–7 only with matching goals, sides, limits and proven playability. Never change a chosen game mid-line or restart it for novelty. [Stages 8–10](../src/components/FullChess.tsx) are full games, not question pools: keep the initial setup, opening tips, optional help, free play and opponent unchanged. |

### World coverage

The [inventory test](../tests/app/practice-baseline.test.ts) walks **all 442 registered missions** (342 world activities, 12 app Vision targets, 64 grown-up targets and 24 Lab cards).
Counts below are **v1 / later candidates / fixed** for *fresh Practice* only. Later means a family needs its own validator-backed variants, equivalent pool or specific review decision; it does not mean every card is interchangeable. Fixed includes every guided card, the named piece introductions, record-reading cards, exact opening setup and grown-up prompts.

| World or separate pool | Counts | What can change within the family |
|---|---:|---|
| Chess Playground | 6 / 18 / 7 | v1 square placement and pawn movement; later file/rank/shade patches, pawn fluency and races against the same deterministic reply policy. |
| Straight & Diagonal Kingdom | 6 / 18 / 6 | Rook and bishop movement; later blocked lines, captures and treasure/maze routes. |
| Jumping Island | 3 / 11 / 3 | Knight movement; later Hungry Knight captures, decoys and sequences. |
| Royal Village | 6 / 6 / 6 | Queen and king movement. Across all four piece worlds, later vary independent fluency: legal choices, blockers, opening a line, reachable squares, two-move routes and Mystery Footprints. Keep copy paths and named recognition fixed; a different piece color is not a new identity. |
| Vision Valley | 0 / 22 / 22 | Read the Move as above. The round and Lab are counted separately. |
| Treasure Traders | 0 / 19 / 8 | Danger sets, attacks, values, balances, safe/poisoned captures and exchanges. Preserve familiar attackers and reply legality. |
| Guardian Forest | 0 / 11 / 1 | Defend, trade, retreat, guard, block and take the attacker. Do not introduce an unfamiliar defender. |
| King Rescue | 0 / 16 / 2 | Check, king safety, escape/mate and castling with actual rights. |
| Pattern Academy | 0 / 20 / 8 | Knight forks, pins, skewers and independent pattern matching; keep guided patterns. |
| Tactics Mountain | 0 / 33 / 0 | Gambits, batteries, discoveries, mate, stalemate and mixed move puzzles, including quiet and defensive answers. |
| Thinking Island and Strategy Kingdom | 0 / 3 / 3 and 0 / 6 / 6 | Keep each two-plan comparison; vary its independent application with both legal replies and the same contrast. |
| Endgame Valley | 0 / 9 / 9 | Keep the demonstration in each pair; vary independent king activity, promotion, opposition and mating tasks including follow-ups. |
| Opening Academy | 0 / 12 / 6 | Fixed home squares, first side and copied sequences. Vary independent principles, adapting to replies and mate defense. |
| Puzzle Masters | 0 / 30 / 0 | Material, rescue, activity and mate; preserve warm-up/stretch choice, evidence gates, reply trees and suspended moves. |
| App Vision / grown-up Vision / Lab | 0 / 12 / 0, 0 / 0 / 64, 0 / 24 / 0 | As above. Championship Castle has no published exercise pool. |

## Reproduce the authored baseline

Run `npm run baseline:practice` with locked dependencies. It prints the inventory and per-mode and per-concept counts and checks the fixed expectations. The [fixture](../tests/fixtures/practiceBaseline.ts) uses the actual selectors, checkpoints, completion events and state validator. The selection code is unchanged from `bcd8b894af5a157048898e4bfdc40038d375ada9`.

Each synthetic explorer uses the same tie-break ID. **New** starts empty. **Progressing** solved a patch and knight trace, then missed a full-board placement the previous day. **Returning** has older movement, route, Lab and copy experience plus a demonstrated rook star choice a week before the window. Play Daily Puzzles then four-stop Adventure each local day, February 28–March 5, 2028, inclusive. Each voluntary row starts separately from that cohort's initial history and plays seven consecutive rounds in one visit. All measured attempts finish successfully; guides stay assisted. No manual retries, same-day replays or pre-window attempts enter the denominator.

| Mode (selections) | New unique / repeats | Progressing | Returning |
|---|---:|---:|---:|
| Daily Puzzles (21) | 5 / 16 | 9 / 12 | 6 / 15 |
| Daily Adventure (28) | 28 / 0 | 28 / 0 | 27 / 1 |
| Both daily modes together (49) | 30 / 19 | 33 / 16 | 31 / 18 |
| Suggested Quick (35) | 6 / 29 | 10 / 25 | 17 / 18 |
| Suggested Big (63) | 21 / 42 | 22 / 41 | 28 / 35 |
| Jumping Island Big (63) | 11 / 52 | 11 / 52 | 13 / 50 |
| Knight Quick (35) | 11 / 24 | 11 / 24 | 13 / 22 |
| Coordinates Big (28) | 4 / 24 | 4 / 24 | 4 / 24 |
| Vision markers (28) | 12 / 16 | 12 / 16 | 12 / 16 |
| Lab recommendations, Basic notation Continue, Jumping Island trail Next (7 each) | 7 / 0 each | 7 / 0 each | 7 / 0 each |

**Constraints and gaps.** Each cohort had three immediate repeats at daily mode boundaries and none inside individual sets. Daily Puzzles used 15/12/12 starter slots. The coordinates skill has only four authored activities, so all seven Big sets shortened to four. All 35 new-explorer Quick choices were fixed (30 guided plus five recognition); varying independent positions alone cannot improve this case. Seven starts per pass-and-play stage gave seven distinct starts and 42 repeats, separate from the journal. The report's fixed, guided, starter and revisit counts overlap. Revisit counts use explicit detective, try-again and revisit roles, not a claim that every repeat was avoidable. There was no generation fallback in authored play. Other manual choices, side suggestions, five-stop outings, free games, mistakes during the window and learner reactions were not simulated.

## Versioned contract (AC-02 and AC-03)

1. Keep `{ activityId, contentVersion: 1 }` authoritative for [curriculum](../src/curriculumMap.ts), prerequisites, assistance, recall and rewards. The caller decides eligibility first. Never invoke generation to unlock a sibling, replace a fixed lesson or replay a saved turn.
2. For a fresh eligible pick, call [`generatePracticeQuestion`](../src/practiceVariants.ts) with `{ activityId, contentVersion: 1, generatorVersion: 1, seed }` (unsigned 32-bit integer) and an optional set of excluded comparison keys. The result contains `mission` and `key`. For `kind: "generated"`, pin **the returned `ref`**: exclusions or validation can advance the seed. For `kind: "authored"`, keep the original activity without a generated ref. Reasons are `guided`, `caregiver-target`, `unsupported`, `pool-exhausted` and `no-safe-variant`. Exclusions are preferences, not permission to change difficulty. Even an exhausted pool returns the original validated exercise.
3. `resolvePracticeQuestion(ref)` takes no history. Malformed fields, unexpected solutions, unknown versions, missing activities and invalid saved candidates fail rather than silently choosing another board. Keep v1 inputs, geometry, candidate ordering, copy and rules stable; dispatch incompatible changes under a new version and retain the old resolver.
4. Use [`practiceQuestionKey`](../src/practiceQuestionKey.ts) on the actual mission, not the ref. Compare starting layout and task including region, actor, goals, offered choices and relevant side/rights or reply. Ignore IDs, prose, enumeration order, view, theme and cosmetic recoloring. Pawn direction, friendly versus enemy occupancy and legal turn are rules, not decoration. Full-board `place-02` and `vision-g7` match; so do the white and black rook traces from f6 to b6. Keys are derived comparison data, not evidence of mastery.

`place-01` and `square-05` vary the target within their nine-square patches; `place-02` uses the full board. The authored answer is omitted. For each of six pieces, `move-<piece>-02/03/04` relocate a trace, four stars including distractors, or transfer trace. At most 64 origins times four reflections are examined. Preserve displacement lengths, trace axes, bishop slopes, pawn direction, starting and final ranks. V1 reserves distinct non-pawn start ranks (odd for practice, even for transfer), separates pawn starts by lesson and excludes conflicting authored starts. For **linked transfers**, integration must retrieve the actual independently solved `-02` instance from the qualifying event (authored if legacy), exclude its key, and compare the piece and `from` square as well: changing the target alone must not reuse the source layout. An ID-only history cannot make that check.

The [seed tests](../tests/app/practice-variants.test.ts) exercise 100 seeds per activity, edge squares, exclusions, exhaustion and validation rejection. They use [mission validation, exact sets, legal moves and both knight paths](../src/engine.ts) and the same demonstration and [feedback](../src/moveFeedback.ts) helpers used by [MissionPlayer](../src/components/MissionPlayer.tsx). Run `npm run validate:content` for the curriculum checks and `python scripts/verify.py` for repository verification.

**AC-04 — independent review pending.** Review v1 `place-01` seed 0 (a3 in the patch), `move-knight-02` seeds 0 and 1 (a7 to c6 or c8; either L order), `move-pawn-03` seed 0 (a2 to a3/a4, not b3/a1) and `move-pawn-04` seed 0 (a7 to a8). Check age, clarity, difficulty, classification and hint timing. Automated counts cannot establish enjoyment, readiness or transfer. Caregiver-led observation belongs to the integrated feature.

## Saved questions (#136)

The optional last argument to [`beginPractice`, `ensureDailyPuzzles`, `ensureAdventure` and `beginVision`](../src/learning.ts)
supplies a generator **result** for an already selected activity and index. `beginStandalone` takes one activity and supplier.
Save the resulting state before opening the player. Do not supply anything on preview, resume or replay.
The [pinning helper](../src/practiceInstances.ts) verifies the returned key and activity and keeps only the returned ref.
No supplier, an omitted choice or an authored fallback means the existing board. Nothing selects fresh seeds in the UI yet.

Learning state v7 adds optional `questions` to each checkpoint (one ref per generated activity), `standaloneQuestions`
to each explorer (one unfinished instance per activity), and `question` to attempts and explicit help. Set-specific help
also carries its puzzle position or `questionSetId`. A generated outing records `openedAfter` like Daily Puzzles, so
later solves cannot qualify an earlier transfer. A transfer used as a familiar daily board must already have been
played at opening. `eventMission` reconstructs historical boards even after a set is
replaced. `recentQuestionKeys` derives comparison keys from the explorer's last 32 attempts, not a second saved log.
No board, answer list, comparison key, transient selection or extra private data is imported as an instruction to play.

The [player](../src/app/page.tsx) resolves the saved turn before rendering, narration, hints, demonstrations and grading.
Help display follows the requesting turn, even when another route uses the same seed. A standalone hint or miss
requires the same unfinished pin through completion. Activity-wide pending help and same-day support prevent a sibling seed
earning independent credit. The normal revision-checked transaction records the event and advances the cursor or clears
the standalone pin. Daily Puzzles replay writes nothing. Replaying a completed Playground set containing generated
questions saves only a `replayCursor`, not another attempt or award. Authored-only Playground replay still starts a
deliberate new set. Journey examples, adult-called squares and League games do not use standalone pins.

**Compatibility and recovery.** The IndexedDB and backup envelope versions remain 1. Missing refs in existing saves
mean authored questions, including during migration. Older strict readers may reject extended v7 saves. Use the same
or a compatible newer build; keep the original backup and device data. Unknown generator/content versions, mismatched
pins or injected answers reject the whole import before replacement. An unreadable local save stays intact while the
app offers separate temporary play. Never remove refs, substitute the current generator or clear storage to recover.

| [#136](https://github.com/ashwin-patil/Squarelark/issues/136) | Evidence and remaining limits |
|---|---|
| AC-01 | [Instance tests](../tests/app/practice-instances.test.ts): returned seed, fixed v5 fixture, exact prompt/answers/help, invalid versions, untouched unreadable IndexedDB and backup round trips. |
| AC-02 | Same suite: midnight, preview, partial Adventure and Vision, linked source, pinned help and sibling credit. The starter resolver cannot generate Vision markers; positive generated-marker and later-family integration is due in #138. |
| AC-03 | Same suite: failed write, stale revision, duplicate action, explorer separation, bounded history, replay, reset and replacement. |
| AC-04 | [Player tests](../tests/e2e/practice-instances.spec.ts) target phone Chromium and tablet WebKit **emulation**, not devices. Independently review the restored b3 patch, hint, goal and feedback, and both a7–c8 knight paths. Human and physical-device review remain pending. |
