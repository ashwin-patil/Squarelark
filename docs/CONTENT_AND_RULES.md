# Squarelark content and mini-game rules

See [Practice questions](PRACTICE_VARIANTS.md#live-selection-138) for the authored baseline, fixed examples and live selection results. Practice can vary an eligible board offline without changing the activity, curriculum credit or recall schedule.

The curriculum has **342 world activities**, 12 app-chosen Vision targets and 64 possible grown-up-selected Vision targets. The PDFs informed the learning sequence but none of their cards, text or artwork is republished. Existing activity IDs retain their original setups; `content/worlds.json`, `content/foundations.json`, `content/movement.json`, `content/movement-fluency.json`, `content/deferred.json`, `content/notation.json`, `content/treasure-traders.json`, `content/defense.json`, `content/endgame.json`, `content/mixed-tactics.json`, `content/strategy.json` and `content/masters.json` hold authored activities beyond the first trail, with [Opening Academy](OPENING_ACADEMY.md) in `src/openingAcademy.ts`. Activity content version is 1. Asset/cache and storage versions are independent.

| Source mechanic | Digital kind | IDs / count | Success rule |
|---|---|---|---|
| G07 Meet the Pieces | `piece` | piece-01..06 / 6 | Correct piece identity; both colors represent the same identity. |
| Original movement games | `movement` | move-pawn/rook/knight/bishop/queen/king-01..04 / 24 | Trace a complete movement pattern, or select exactly the reachable offered stars on an empty board. |
| Movement fluency | `movement` | `fluency-*` / 24 | Copy a path, choose without arrows, then apply movement rules in two crowded positions per piece. |
| G08 Board Explorer | `coordinate` | square-01..06, file-01..03, rank-01..03, shade-01..02, place-01..02 / 16 | Four distinct tasks each for files, ranks, light/dark and intersections. Select the exact set (or tap a single guided intersection). |
| Vision practice | `coordinate` | `vision-<square>` / 12 | Tap the prompted canonical square to place a marker; no chess move geometry. Either orientation gives the same answer. |
| Grown-up Vision prompt | `coordinate` | `parent-vision-<square>` / 64 | A grown-up selects and says a coordinate; the learner sees only a generic prompt, then places a marker. A successful placement reveals the square. |
| Interaction games | `interaction` | attack/defend/trade/gambit / 12 | Three distinct positions per concept. Evaluate attacks, newly defended targets, equal-value captures with a safe recapture, and pawn offers that create a threat. |
| [Treasure Traders](TREASURE_TRADERS.md) | `treasure` | `treasure-*` / 18 | Match or compare pictured token piles, find safe or tempting captures, or judge a trade after showing the legal reply. |
| [Guardian Forest and King Rescue](#defense-and-king-safety-sq-20) | `defense` | `defense-*` / 18 | Protect a piece (6), escape check or recognize mate (5), or decide whether castling is legal (7). Both colors play. |
| [Pattern Academy and Tactics Mountain](#mixed-tactics-sq-21) | `mixed` | `climb-*` / 34 | Find a relationship (8 guided, 8 independent); play 18 unnamed move puzzles, including defense and quiet choices. |
| [Endgame Playground](ENDGAME_PLAYGROUND.md) | `endgame` | `endgame-*` / 18 | Help or catch pawns, promote safely, reduce king steps and distinguish mate from a draw. Six boards include a legal example reply and a second learner turn. |
| [Thinking Island and Strategy Kingdom](STRATEGY_KINGDOM.md) | `strategy` | `strategy-*` / 18 | Compare two plans and one possible legal reply per plan, then apply the same idea on a different board. |
| [Puzzle Masters](PUZZLE_MASTERS.md) | `masters` | `masters-01..30` / 30 | Solve an unnamed tactic, rescue a piece, improve its position or give mate. Five include a reply and a second learner move. |
| Tactics and king safety | `tactic` | pin/skewer/battery/discovered/check/checkmate/stalemate/king-safety / 24 | Three distinct positions per concept. Solve by legal moves, with self-check prevention and local check, mate and stalemate evaluation. |
| Free-board Vision | UI-only | one unscored board | Move a marker and flip orientation without creating learning or mastery evidence. |
| [Mini Chess League](MINI_CHESS_LEAGUE.md) | `league` screen, not a world activity | 7 pass-and-play boards and 3 local opponent modes | Four simplified drills and three short chess positions keep their practice stops. Stages 8–10 start from full setup, continue after promotion and have no turn cap. No scores or saved games. |
| Read the Move | `notation` | `notation-<topic>-<number>` / 44 | Play the exact legal SAN move, including any promotion choice, then identify record metadata where requested. Four open stages; 3-5 tasks per teaching section. |
| G01 Hungry Knight | `knight` | knight-01..08 / 8 | Capture required pawns within the declared move limit; decoys are not required. Final two activities require sequential captures. |
| G02 Rook Treasure Hunt | `rook` | rook-01..06 / 6 | Visit all empty treasure squares or capture every required pawn within the move limit; never jump blockers. |
| G03 Bishop Maze | `bishop` | bishop-01..06 / 6 | Visit/capture all declared goals by unblocked diagonals within the move limit. |
| G04 Danger Detective | `danger` | danger-01..06 / 6 | Select every attacked white piece, and no others, without moving. Black attack geometry observes blockers and pawn direction. |
| G05 Double Trouble | `fork` | fork-01..06 / 6 | One legal white knight move attacks at least two remaining black pieces. Any valid alternative counts. |
| G06 Pawn Race | `pawn` | pawn-01..06 / 6 | White promotes before the published deterministic black opponent; draws/losses are practice, not wins. |

## Explicit simplified rules

Original catalog missions and pawn races retain their documented simplified rules. The `interaction` and `tactic` challenges require both kings and use a bounded local legal-move evaluator: the learner cannot move a king into check, leave their king in check, capture a king, or move a pinned piece so its king is exposed. Checkmate means the black king is in check with no safe legal move; stalemate means it is not in check and has no safe legal move. These calculations do not include castling, en passant, promotion choice, repetition, fifty-move rules or a full-game opponent. The app does not play an opponent response in these single-move challenges.

Attack and defense objectives are checked against the resulting position. A trade is a same-value capture that can safely be recaptured; a gambit offers a pawn that is attacked while a white piece creates pressure on a valuable target. Pin, skewer, battery and discovered-attack tasks test their line geometry, not merely a visual alignment. All authored challenge attempts preserve help provenance; independent mastery labels remain separate from the existing badges.

White pawns move toward rank 8, black toward rank 1. An initial two-square move is permitted only from rank 2/7 with both squares empty. Captures are one square diagonally. Reaching the last rank immediately ends the exercise; no promoted piece selection is needed. White starts. Black prioritizes promotion, then capture, then the most advanced destination; lexical from/to ordering resolves ties. A side passes only if it has no move. Two consecutive passes or the declared half-turn cap is a draw, never a win.

The solver establishes a winning route against **this deterministic opponent**, not a forced win against every legal opponent. Its 30,000-state bound is explicit: exceeding it fails validation rather than accepting unchecked content. Tests also check rule geometry and known alternatives independently of solver output.

## Defense and king safety (SQ-20)

These [18 original positions](../content/defense.json) use bundled `chess.js`, not the simplified evaluator. Ask **What is in danger? What could you do? What could they do next?** Players can use the board without reading notation. A demonstration shows one example, not the only solution.

| World and concept | IDs after `defense-` | What counts |
|---|---|---|
| Guardian Forest · `defense.protect-a-piece` | `hop`, `leaves` | Move the marked piece where the opponent has no legal immediate capture of it. |
| Same | `helper`, `pin` | Keep the piece in place and under attack. Every legal capture of it must allow a legal recapture. Freeing a pinned helper counts. Trading can still cost material. |
| Same | `shield`, `hunter` | Interpose another piece to stop the sliding attack, or, on the capture card, take the attacker without an immediate recapture. A shield can itself be attacked. |
| King Rescue · `defense.escape-check` | `step`, `crossroads`, `knight`, `double`, `corner` | Any legal reply to check: move the king, take the checker or interpose. A jump cannot be blocked. Double check requires a king move. **No escape** means checkmate, not stalemate. |
| King Rescue · `defense.castling` | `rook`, `doors`, `crowded`, `start`, `cross`, `land`, `return` | Either legal castle counts. **Cannot castle** means neither works. Neither king nor chosen rook may have moved. Every square between them must be empty. Only the king's start, crossing and landing squares must be free of attack. Compare pawn shelter; legal is not necessarily best. |

These are one-move decisions, not a best-move search. The player never captures a king or plays an opponent. [Legal position boundaries for authors](learnings/legal-replies.md) explain how to preserve rights and distinguish attacked squares from legal replies.

The three concepts have separate Practice and recall evidence. Guided examples (`hop`, `step`, `rook`) and **Show me** are demonstrated. An illegal move or a legal move missing the goal records a different diagnostic; selection alone records neither. Rule-specific coaching after a miss saves hint-level support before revealing the clue. A new board can be tried without that help. No changes to either Daily pool, published Journey routes, or legacy badge criteria. Backups containing new IDs require a build that knows these activities.

If the move saves but its clue does not, **Retry saving help** saves just the help, without counting the move twice. The explanation and board cues wait for that save. For an attacked castling route, follow the dashed line from the attacker to the cross on the unsafe square. The square's accessible name also identifies the attack.

**Evidence:** [Move sets and registration](../tests/app/defense.test.ts) cover AC-01/02 and saved evidence; [production browser scenarios](../tests/e2e/defense.spec.ts) cover AC-03, including offline replay and failed saves. Human chess and caregiver review are still required: compare the legal escapes, check that a child can distinguish guarding from ending check, and review the castle paths, shelter advice, wording and visual cues on both sides.

## Mixed tactics (SQ-21)

These [original full positions](../content/mixed-tactics.json) start with a piece to spot, not a move to memorize. Pattern Academy shows arrows on the guide only. On a different board, tap the piece that fits the same description. Tactics Mountain gives a goal without naming a pattern. A demonstration shows one example; the [rules](../src/mixedTactics.ts) accept every qualifying move. No move by the opponent is played for the child.

| Concept after `mixed.` | Guide, match (IDs after `climb-`) | Mountain and review focus |
| --- | --- | --- |
| hanging | pocket, leaf | acorn: a legal capture without a legal recapture |
| trapped | nook, tent | rock: attack the knight and cover both jumps; either rook route or the king works |
| forks | two, pair | brook, pond, fir: knight, pawn and queen forks; a rook can also block the queen check |
| pins | still, string | cloud: a knight points at the rook but cannot leave its king exposed |
| skewers | tail, line | bend: king in front, queen behind; contrast with a pin |
| discoveries | hide, curtain | fern: uncover a check and attack the rook; bells: two checkers give mate |
| guards | watch, buddy | moon: deflect the king; cave: take the knight that guards the rook |
| mates | door, wings | rain, dawn: trapped on the back rank versus a protected queen |
| rescue | No recognition prerequisite | pine, dusk: allow **no** mate on the opponent's next turn, including after an interposition or a counter-check |
| calculation | No recognition prerequisite | moss, stream: no gain (the bishop catches the fork; the pawn takes back); snow: a guarded rook is worth the pawn |

**Limits.** Use the Treasure Traders values, not a game score. A gain must be positive after every legal reply, or allow a capture on the learner's next turn that stays positive through the opponent's next reply. Test captures elsewhere and counter-checks, not just recaptures. Immediate mate counts; stalemate is not mate. **No trick** means no qualifying gain or mate for the stated goal within this window, not that all moves are equally good. No opening rights, en passant setup, learner promotion choices, deeper search or best-play claims. A trapped piece here is under legal attack with no safe move of its own; a teammate might still help.

**Evidence.** Guides are demonstrated. Academy matches can supply independent recognition but never enter Daily Puzzles. New linked moves require that recognition for recommendations; manual world play stays open. Only an independent first attempt after the linked match can count as transfer. Repeats can support recall. Clues persist; neither the original Daily adventure nor Journey stops change.

**AC-01:** [fixture matrix and legal reply checks](../tests/app/mixed-tactics.test.ts). **AC-02:** [browser scenarios](../tests/e2e/mixed-tactics.spec.ts). **AC-03 remains human review:** compare each theme, distractor and explanation against the board, try both orientations without clues, check repeated squares and color cues, and observe whether a beginning reader can explain the reply. Automation is not chess educator or caregiver approval.

## Recommended path and review

Today starts new journeys with a pawn. Recognition and movement stops use one journey action. The separate board practice sequence suggests a lantern-guided activity and a less-guided example for each Board Explorer topic, then one short Vision round. All four activities per topic are immediately available in Chess Playground. Vision is also always reachable on its own; its four-prompt rounds rotate among three sets of activity IDs. Fresh Practice rounds can change the target attached to each ID. The board turns 180° without renaming any square. A hint outlines the matching edge labels; **Show me** also marks the target square. Listen can only use an available local voice.

After the first round, side practice suggests each piece's recognition and four movement games in pawn, rook, knight, bishop, queen, king order, then the original knight activities, alternating with board review. Review considers each topic's latest recorded completion (Vision also counts as coordinates). A topic is due in a different practice session, or after at least two distinct activities from outside the topic have been completed. Review picks the least recently completed eligible topic; within it, it prefers untried, then assisted, then least-recent independent examples, excluding the permanently guided opener. When no review or new piece/jump is suggested, Vision remains available to replay. This rule uses recorded practice, not time thresholds or validated learning intervals. Daily adventure still uses the original outing pool and schedule; neither route locks any world.

## Open world organization

See the [readiness worlds](CONNECTED_JOURNEY.md) for current destinations. The six classic trails below still determine castle credit and label older saved journeys. Only catalog activities award towers; Vision placements do not.

| Classic trail | Existing subsections | Activity kinds |
|---|---|---|
| Foundation garden | Board Explorer topics, Vision practice and Read the Move | `coordinate`, `notation` |
| Piece Parade | Pawn, rook, knight, bishop, queen and king: recognition plus four movement games each | `piece`, `movement` |
| Movement Forest | Hungry Knight, Rook Treasure Hunt and Bishop Maze | `knight`, `rook`, `bishop` |
| Pawn Paths | Pawn Race | `pawn` |
| Interactions Garden | Danger Detective; Attack, Defend, Trade and Gambit; Treasure Traders | `danger`, `interaction`, `treasure` |
| Tactics Trail | Double Trouble; Pin, Skewer, Battery, Discovered Attack, Check, Checkmate, Stalemate, King Safety, Defense, Endgame Playground, Mixed tactics, Opening Academy, plan comparisons and Puzzle Masters | `fork`, `tactic`, `defense`, `endgame`, `mixed`, `opening`, `strategy`, `masters` |

Every world remains available without a gate. The original activities keep their IDs and objectives; 24 movement and 36 challenge activities add distinct practice. The bounded check/mate/stalemate and king-safety evaluator applies only to the new challenge positions; it is not a complete chess rules engine. The parent chooses a canonical target before handing over and verbally calls it; the board does not display the coordinate or highlight its answer before placement. Parent-target placements are stored per explorer with orientation and a parent-mode marker; they do not advance the app-chosen round. The free board is unscored and ephemeral.

## Meet the Pieces: movement games

Each piece has its original recognition activity followed by four new games: a guided trace with arrows, a less-guided trace in another direction, an exact selection among four offered stars, and a final varied trace. The first knight board shows all eight central L directions. Straight/diagonal traces visit every intermediate square; knight traces accept either orthogonal L order, but not a direct shortcut or a crooked line. The ribbon's intermediate squares visualize one knight jump, not multiple chess moves.

Drag from the piece, tap the squares in order, or use arrow keys and Enter, then **Check path**. A tap back to the previous square undoes one step; tapping the starting piece starts a fresh ribbon. **Clear path** and **Restart board** do not remove requested assistance. Cancelled or off-board drawings clear with feedback. Paths are transient; submitted attempts, help and completion are saved. The world subsection's **Start/Continue** action derives the first unfinished activity from that explorer's record after reload; every individual activity remains selectable.

These are single-white-piece, empty-board movement patterns, not interaction/tactics games. Pawns practice forward movement and the initial two-step; the last-rank task stops at promotion without asking which piece to choose. Basic king movement teaches one neighboring square in any direction; the separate King Safety subsection teaches safe destinations in bounded positions.

### Movement fluency (SQ-17)

The [original pack](../content/movement-fluency.json) has four replayable cards in each piece's world: a guided copy, an independent choice and two crowded transfers. It adds no stops to either saved journey. The cards use both colors; flipping the board changes the view, not the side to move or square names. White pawns move toward rank 8 and Black pawns toward rank 1. They need a clear forward path and capture one diagonal step onto an enemy. Sliders cannot go past the first blocker; they may land on the first enemy, but not a friend. Only the knight's landing square matters, even when its illustrated L crosses an occupied square.

**Mystery Footprints** appears in its own section in each relevant world, away from named piece lessons. New Practice sets for a favorite piece or skill omit mysteries; a favorite world, an unfiltered suggestion or an already saved set can still include one. The board labels and Listen prompt describe the clues without naming the answer before play. Depending on the prompt, choose the only matching piece or *all* matching pieces. **Show me** marks suggestions as **Shown**; **Selected** marks only your choices, which you can still toggle before checking.

**Can it move there?** uses the shown position, not whether the move would be safe in a full game. **First blocker** asks which occupied square comes first on the indicated line. **Open the door** moves one friendly piece so the named slider can reach the goal next; every qualifying move counts. **Paint** uses every reachable destination, including captures. **Two-move routes** accept any two actual landings that reach the goal, applying the first move and any capture before checking the second.

No fluency drill tests check, castling, en passant, promotion choice or opponent replies. The king's visible and spoken fluency cue teaches its one-square steps and says the drill does not test check. King Safety and full chess keep their check-aware rules. Guided copy is always demonstrated; hints and **Show me** retain their existing assistance rules. Results go to that piece's movement concept. Established recall choices stay unchanged until that concept's fluency boards are tried; the pack remains open for replay regardless.

## Deferred-feature amendment: challenge games and Vision modes

Each of the four interaction concepts and eight tactic/king-safety concepts has exactly three authored positions with an introduction, an instruction and a help hint. Learners select the white piece and destination; legal but non-solving moves count as practice and can be retried. King-safe move generation filters destinations attacked by enemy pieces, including adjacent kings and discovered attacks on the learner's king. The checkmate/stalemate puzzles also evaluate every opposing piece's local legal replies.

Parent-selected Vision keeps the target out of the learner-facing title, instruction, hint and pre-placement board. The grown-up chooses from canonical squares on the Vision lobby and calls out the coordinate before handing over. A wrong placement records practice without revealing the target. Correct placement reveals it, records the square with the existing board skill and current orientation, and leaves app-chosen round progress unchanged. Free-board markers and orientation live only in the open page and never affect progress.

Acceptance evidence: AC-14 and AC-15 are covered by `tests/app/engine.test.ts` (3-task inventory and rule-backed solve routes) and `tests/e2e/deferred-curriculum.spec.ts` (interactive concept paths). AC-16 is covered by the same engine tests (pinned-piece/unsafe-king filters and mate-versus-stalemate fixtures) and browser king-safety attempts. AC-17 is covered by `tests/app/learning.test.ts` (per-explorer parent mode, round isolation and backup) and the Vision/free-board browser flow. These checks do not establish learning effectiveness or substitute for human review.

The broad diagram-to-practice/mini-game teaching structure is inspired by the publicly described [ChessKid curriculum](https://www.chesskid.com/learn/articles/chesskidcoms-curriculum). All scenarios, targets, wording, code and artwork here are original; no ChessKid lesson text, worksheets or exercises are copied. This is not an affiliation or a validated equivalent curriculum.

## Chess Vision Lab (SQ-18)

Open **Practice → Vision practice → Chess Vision Lab**. The [24 authored boards](../content/vision-lab.json) start with a single piece and build toward short patterns and relationships:

| Game | What to notice |
|---|---|
| Camera Owl | Rebuild the same pieces, colors and squares after choosing to hide the board. |
| Find the Change | Compare before and after to remember where the piece started, whether it moved or went missing. |
| Pattern Twins | Match a relationship across different squares or a turned board. For a turned pawn pattern, side and direction must match the new position. Every pattern shows written piece names, sides and squares as well as a diagram. |
| Ghost Moves | Predict a landing square from the piece, its route and the pieces already on the board. |
| Missing Defender and Safe Square | Place a defender that guards the named piece, or move to a legal destination not attacked after the move. More than one answer can be correct. |

These are small boards for learning a specific rule, not positions from a full game. A black-facing board changes the view, not how Black's pieces move. Nothing hides on a timer. Tap or use the keyboard; written instructions and board descriptions are available without sound. Hints and **Show me** count as help, including on an immediate replay. Unsubmitted placements are not saved.

A due board may appear in the Lab lobby. Lab and Daily Puzzles revisits use the same rule at no higher difficulty: a pawn's diagonal guard does not send the learner to a rook guard. Unseen transfer needs independent evidence on the linked example, and a board already attempted with or without help can count as later recall, not unseen transfer. Lab results stay with the active explorer and do not move the Adventure or the four-marker round, or expose a parent-called target.

- **AC-01:** [Independent answer fixtures](../tests/app/vision-lab.test.ts) cover occupancy, defined changes, equivalent answers, attacks, directional transforms and invalid distractors. [Integration fixtures](../tests/app/vision-lab-integration.test.ts) cover recall, unseen transfer and saved evidence.
- **AC-02:** [Component tests](../tests/app/vision-lab-player.test.ts) cover phase/privacy and help state. [Browser specs](../tests/e2e/vision-lab.spec.ts) cover keyboard/silent play, help and replay, interruption, pause, offline and profile isolation. Use the originating PR for executed results on its current revision.
- **AC-03:** Independently review an introductory board and a more demanding board. Observe whether a learner can explain what to look for, choose when to stop looking, tell which way the board faces, and solve the same relation through visual or text controls without relying on speed or color alone. Record the reviewer, full SHA and decision on the originating PR; tests do not establish learning effectiveness.

## Staged Read the Move curriculum

| Selectable stage | Teaching sections and counts |
|---|---|
| Basic moves (default) | Pawn moves: 3; piece letters K/Q/R/B/N: 5 |
| Captures and check | Pawn/piece captures: 4; check/mate: 4 |
| Complete notation | File/rank/both disambiguation: 3; Q/R/B/N promotion: 4; both castlings for both colors: 4; en passant: 3 |
| Game-record reading | Move numbers/Black ellipses: 3; all four result tokens: 4; !/?/!!/??: 4; !?/?!/no opinion: 3 |

Each section begins with a visibly guided example; its remaining examples do not reveal a source/destination until help is requested. New explorers start with basics; the saved stage selector, Continue, optional next stage and all replay cards remain unlocked. Basic prompts contain no capture/check/promotion/castling/record symbols. Notation practice has separate topic skills and does not award legacy mastery badges.

`src/notation.ts` uses bundled, pinned `chess.js` only for these bounded examples. Canonical SAN is matched against legal moves, not permissively parsed learner text. Authored FEN includes both kings, side to move, move number and retained castling rights. Special-move history is explicit: en-passant tasks replay the preceding moves and require the immediately preceding adjacent double pawn move. Castling checks rights, blockers and attacked king squares. Promotion requires a deliberate piece choice. Check/mate examples test the actual resulting position and legal replies, never a scripted losing response as proof of forced mate. Simplified games above retain their earlier rules.

After playing a record example, learners identify the move number/side, result or annotation meaning. `1-0`, `0-1`, `1/2-1/2` and `*` are game-result tokens, not moves; the authored results match mate, stalemate or an ongoing position, while the teaching text explains that results alone do not specify a cause. Annotation marks are illustrative editorial opinions, not engine quality assessments. Read the Move provides no PGN parser, arbitrary game editor, unrestricted match or opponent.

AC-19 evidence: `tests/app/learning.test.ts` (stage defaults/migration/backup/profile isolation) and `tests/e2e/notation.spec.ts` (basics, no locks, finite sections, opt-in next stage, help/reload). AC-20 evidence: `tests/app/notation.test.ts` (all 44 independent coordinate fixtures, canonical SAN negatives, castling rights/path safety, immediate/expired/pinned en passant, promotions, check versus mate) and all-example browser flows. AC-21 evidence: notation unit/browser result/number/annotation answers, including wrong-answer retries. AC-22 evidence: saved assistance, keyboard/tap and four-tablet-size browser checks; human education/accessibility qualification remains unclaimed.

## Authoring and provenance

Use the [curriculum author guide](CURRICULUM_MAP.md) to map an approved pack to stable concepts, prerequisites and exercise variants. These recommendations do not change the playable route or saved evidence.

Vision's `showCoordinates` preference hides only visual file/rank edge labels, including label highlights, on app-chosen, parent-target and free boards. App prompts, accessible square names, keyboard navigation, orientation, markers and current round state are unchanged. The preference is stored per explorer; older version-3 saves/backups without the field default to `true`, and new exports retain the choice. This additive visual preference does not reinterpret existing learning evidence or bump activity content versions. AC-18 evidence: `tests/app/learning.test.ts` covers save/load, old-state defaults, backup and profile isolation; `tests/e2e/foundations.spec.ts` exercises both orientations and all three Vision modes, target/keyboard preservation and the four tablet sizes.

Add schema-valid authored records. Vision prompts use stable IDs from the authored target sets, not randomly generated content. Run `npm run validate:content`, which executes the original trail tests and the full catalog/engine suite. Validate target existence, overlaps, correct actor, exact foundation sets, IDs, limits, and objective solvability. The [regression baseline](REGRESSION_BASELINE.md) requires every original ID, skill and guidance setting, not an exact total. An approved addition must pass validation without displacing an existing exercise or silently joining Daily. Run `npm test` for the independent notation moves and saved-evidence checks too.

For focused diagnostics, run `npm test -- tests/app/engine.test.ts`. The [engine suite](../tests/app/engine.test.ts) keeps catalog validation and route replay in separate tests so they do not share one timeout. The first checks that validation returns an equal catalog and that the original Daily pool has 50 entries and no movement activities. The second solves every mission with `pieces` except `danger`, plays every move from the initial position and checks for a win, reporting the mission ID on assertion failure.

Treat IDs, skill associations and content versions as persistence contracts. A materially changed activity needs a new content version and an explicit history migration; do not silently reinterpret old mastery evidence. Version 1 progress without dates retains completion but does not invent practice calendar or mastery records.

Future PDF migration must retain distinct provenance such as `deck-12` versus `week1-p02-a`, original setup, source page/card, rules interpretation and approved corrections. Known ambiguities in cards 12, 14, 18 and 20 remain deferred; they are not solved by these original activities.

## Mastery versus participation

Eight core skills are taught. Each of their badges needs three distinct independently completed variants across at least two sessions. A Castle route planner badge needs the same evidence threshold across rook/bishop routes including both; Tactical explorer combines danger/fork missions including both. Thus the ten badges have distinct criteria, without adding extra new skills to one daily discovery.

The six `movement-<piece>` labels and per-topic `interaction-<topic>` / `tactic-<topic>` practice labels are separate from the ten existing badge skills. New challenge completions cannot award legacy badges. Guided movement tasks are always demonstrated; requested help survives reload until completion. The original 50-activity Daily adventure pool and its eight-kind discovery order remain unchanged.

The first knight trophy, castle decorations and calendar milestones celebrate participation separately. Hints, demonstrations and activities with visible solutions remain welcome and count as assisted practice. New completions of the original guided `square-01` are recorded as demonstrated; older entries and awarded badges remain intact, but a revealed answer cannot qualify toward a new badge. Incorrect submitted attempts and legal moves count as practice, but cannot grant mastery. Duplicate event delivery cannot create a second reward.

Daily selection retains its existing unfinished-practice proxy, **not** a measure of mistakes. It considers up to three practice rows after the latest completion. For equivalent exposure counts only, each new `solved` row has the weight of the two rows the old players wrote, and newly recorded illegal moves do not affect selection or introduce a Daily kind. Unclassified rows count exactly as stored. Do not reuse those weights to count attempts, solves or errors; see the [attempt contract](ARCHITECTURE.md#attempt-contract-for-recall-and-rewards-sq-04). [Learning tests](../tests/app/learning.test.ts) compare equivalent old and new selections and cover subsequent unfinished routes.

## Backup safety

**Upgrade:** Before updating, use **Grown-ups → Download backup** and keep that original file privately. Finish play and close all app windows. The backup envelope and IndexedDB database remain version 1; the learning state inside is now v7. Reading migrates v1-v6 in memory. The next successful write commits v7 after checking the stored revision. V1 keeps undated keepsakes, v2 adds no invented Vision activity, and v1-v3 start at the first unfinished classic stop. V4 and v5 keep the [original route mapping](CONNECTED_JOURNEY.md#restoring-an-explorer-sq-07), replay, outing and partial rounds. V6 keeps its exact classic and piece-first runs. Old history, badge links, pending help and settings survive; no diagnostic or [Lark Star credit](LARK_STARS.md) is inferred. Unsupported versions or inconsistent evidence must not be imported. Compare all explorers, their settings, badges, stars and next stops before discarding any copy.

**Practice compatibility:** V7 reads v6 backups with or without Practice. It preserves `profiles[].practice` (the saved set) and `practiceSetId` on history rows, so an unfinished set resumes without awarding stars for earlier solves. Older strict v6 readers can reject these optional fields. A v6 backup with Practice progress needs a Practice-aware reader; a v7 backup needs a v7-capable reader.

**Board themes:** The optional v7 `profiles[].boardTheme` is `meadow` (also the default when absent), `lake` or `orchard`. It travels with that explorer in backups. Older strict readers may reject a backup containing the field. Reset learning progress keeps this play setting; **Profile → Restore default (Meadow)** changes only the colors. A failed write leaves the previous selection in place. Temporary play keeps the choice in memory only. Neither the current streak nor the personal best needs a new saved field; both use [recorded practice dates](LARK_STARS.md#explorer-profile-119).

**Daily Puzzles compatibility:** Older strict v6 builds can reject Daily Puzzles data (`profiles[].puzzles` or `puzzle` on history rows). Opening Daily Puzzles can save a set before any answer. V7 keeps the selected date, boards, pinned help and cursor. Only sets with all three solves after upgrade earn the set bonus. Use a build that understands all fields present in the backup, including Practice and Daily Puzzles when both are saved.

**Rollback:** Do not change a version number, remove fields, clear site data or open current data with an older writer. Keep the current backup and original storage intact. In a clean browser profile with the previous build, restore the **pre-upgrade** backup and check each explorer before switching back. Confirming replacement affects every explorer in that browser profile; later progress and stars are absent from the old copy. There is no automatic downgrade or merge. Without a compatible pre-upgrade backup, use the intact storage or backup with the build that understands it.

The grown-up area's normal download reads the latest committed IndexedDB snapshot, not the current tab's possibly stale display. It includes saved Practice sets and their history when present. Storage-read failures are explicit and never fall back to an older snapshot. If IndexedDB is unavailable but [caregiver access](PLAY_GUIDE.md#-keep-progress-safe) works, the separate **Download temporary-play backup** action rescues this tab's in-memory explorers, including Practice progress, without reading or overwriting saved profiles. Neither backup contains device PIN or recovery verification data. Restore, reset and deletion never change that data.

Export, import and the file picker share a maximum of 10,000,000 UTF-8 bytes, inclusive. Unicode is measured by encoded bytes rather than JavaScript string length. Oversized exports report an error before offering a file; they do not trim history, delete explorers or claim to have made a usable recovery copy. The limit also applies to temporary-play exports. `tests/app/learning.test.ts` covers the exact byte boundary and Unicode overflow; `tests/e2e/learning.spec.ts` covers stale-tab progress/profiles, temporary-play rescue, and visible oversize errors without replacement (AC-08).
