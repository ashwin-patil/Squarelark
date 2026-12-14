# Squarelark content and mini-game rules

The curriculum has **84 original world activities** and **12 reusable Vision targets**, not standard chess games. The PDFs informed the learning sequence but none of their cards, text or artwork is republished. Existing activity IDs retain their original setups; `content/worlds.json`, `content/foundations.json` and `content/movement.json` hold the authored world activities beyond the first trail. Activity content version is 1. Asset/cache and storage versions are independent.

| Source mechanic | Digital kind | IDs / count | Success rule |
|---|---|---|---|
| G07 Meet the Pieces | `piece` | piece-01..06 / 6 | Correct piece identity; both colors represent the same identity. |
| Original movement games | `movement` | move-pawn/rook/knight/bishop/queen/king-01..04 / 24 | Trace a complete movement pattern, or select exactly the reachable offered stars on an empty board. |
| G08 Board Explorer | `coordinate` | square-01..06, file-01..03, rank-01..03, shade-01..02, place-01..02 / 16 | Four distinct tasks each for files, ranks, light/dark and intersections. Select the exact set (or tap a single guided intersection). |
| Vision practice | `coordinate` | `vision-<square>` / 12 | Tap the prompted canonical square to place a marker; no chess move geometry. Either orientation gives the same answer. |
| G01 Hungry Knight | `knight` | knight-01..08 / 8 | Capture required pawns within the declared move limit; decoys are not required. Final two activities require sequential captures. |
| G02 Rook Treasure Hunt | `rook` | rook-01..06 / 6 | Visit all empty treasure squares or capture every required pawn within the move limit; never jump blockers. |
| G03 Bishop Maze | `bishop` | bishop-01..06 / 6 | Visit/capture all declared goals by unblocked diagonals within the move limit. |
| G04 Danger Detective | `danger` | danger-01..06 / 6 | Select every attacked white piece, and no others, without moving. Black attack geometry observes blockers and pawn direction. |
| G05 Double Trouble | `fork` | fork-01..06 / 6 | One legal white knight move attacks at least two remaining black pieces. Any valid alternative counts. |
| G06 Pawn Race | `pawn` | pawn-01..06 / 6 | White promotes before the published deterministic black opponent; draws/losses are practice, not wins. |

## Explicit simplified rules

No check, checkmate, castling or en passant is implied. Kings in identification/attack exercises are ordinary displayed targets; kingless drills must not be sent to a standard-FEN chess engine. Only the designated learner piece moves, except in pawn races where any legal white pawn can move. Friendly pieces block, the first enemy may be captured, and sliding pieces cannot jump. Empty treasure goals stay visible; identifying attacks/forks must not highlight the answer until demonstration.

White pawns move toward rank 8, black toward rank 1. An initial two-square move is permitted only from rank 2/7 with both squares empty. Captures are one square diagonally. Reaching the last rank immediately ends the exercise; no promoted piece selection is needed. White starts. Black prioritizes promotion, then capture, then the most advanced destination; lexical from/to ordering resolves ties. A side passes only if it has no move. Two consecutive passes or the declared half-turn cap is a draw, never a win.

The solver establishes a winning route against **this deterministic opponent**, not a forced win against every legal opponent. Its 30,000-state bound is explicit: exceeding it fails validation rather than accepting unchecked content. Tests also check rule geometry and known alternatives independently of solver output.

## Recommended path and review

Today suggests a lantern-guided activity and a less-guided example for each Board Explorer topic, then one short Vision round. All four activities per topic (including the original Board Explorer activities) are immediately available in Foundation garden. Vision is also always reachable on its own; its four-prompt rounds rotate among three authored sets. The board turns 180° without renaming any square. A hint outlines the matching edge labels; **Show me** also marks the target square. Listen can only use an available local voice.

After the first round, Today recommends each piece's recognition and four movement games in pawn, rook, knight, bishop, queen, king order, then the original knight activities, alternating with board review. Review considers each topic's latest recorded completion (Vision also counts as coordinates). A topic is due in a different practice session, or after at least two distinct activities from outside the topic have been completed. Review picks the least recently completed eligible topic; within it, it prefers untried, then assisted, then least-recent independent examples, excluding the permanently guided opener. When no review or new piece/jump is suggested, Vision remains available to replay. This rule uses recorded practice, not time thresholds or validated learning intervals. Daily adventure still uses the original outing pool and schedule; neither route locks any world.

## Open world organization

The six open worlds group the existing activities without changing their IDs, setups, rules, or learning records:

| World | Existing subsections | Activity kinds |
|---|---|---|
| Foundation garden | Board Explorer topics and Vision practice | `coordinate` |
| Piece Parade | Pawn, rook, knight, bishop, queen and king: recognition plus four movement games each | `piece`, `movement` |
| Movement Forest | Hungry Knight, Rook Treasure Hunt and Bishop Maze | `knight`, `rook`, `bishop` |
| Pawn Paths | Pawn Race | `pawn` |
| Interactions Garden | Danger Detective | `danger` |
| Tactics Trail | Double Trouble | `fork` |

Every world remains available without a gate. The original 60 world activities keep their IDs and objectives; the subsequently approved movement amendment adds 24 separate activities. Attack/defend and trade/gambit games, pin/skewer/battery/discovered attacks, check/checkmate/stalemate and full king-safety rules remain outside this scope. Vision still does not include parent-authored hidden targets or free-board mode.

## Meet the Pieces: movement games

Each piece has its original recognition activity followed by four new games: a guided trace with arrows, a less-guided trace in another direction, an exact selection among four offered stars, and a final varied trace. The first knight board shows all eight central L directions. Straight/diagonal traces visit every intermediate square; knight traces accept either orthogonal L order, but not a direct shortcut or a crooked line. The ribbon's intermediate squares visualize one knight jump, not multiple chess moves.

Drag from the piece, tap the squares in order, or use arrow keys and Enter, then **Check path**. A tap back to the previous square undoes one step; tapping the starting piece starts a fresh ribbon. **Clear path** and **Restart board** do not remove requested assistance. Cancelled or off-board drawings clear with feedback. Paths are transient; submitted attempts, help and completion are saved. The world subsection's **Start/Continue** action derives the first unfinished activity from that explorer's record after reload; every individual activity remains selectable.

These are single-white-piece, empty-board movement patterns, not new interaction/tactics games. Pawns practice forward movement and the initial two-step; the last-rank task stops at promotion without asking which piece to choose. King activities teach one neighboring square in any direction, explicitly not check or king safety.

The broad diagram-to-practice/mini-game teaching structure is inspired by the publicly described [ChessKid curriculum](https://www.chesskid.com/learn/articles/chesskidcoms-curriculum). All scenarios, targets, wording, code and artwork here are original; no ChessKid lesson text, worksheets or exercises are copied. This is not an affiliation or a validated equivalent curriculum.

## Authoring and provenance

Add schema-valid authored records. Vision prompts use stable IDs from the authored target sets, not randomly generated content. Run `npm run validate:content`, which executes the original trail tests and the full catalog/engine suite. Validate target existence, overlaps, correct actor, exact foundation sets, IDs, limits, and objective solvability. The allocation test intentionally fails if content is silently added, removed or padded outside the approved scope.

Treat IDs, skill associations and content versions as persistence contracts. A materially changed activity needs a new content version and an explicit history migration; do not silently reinterpret old mastery evidence. Version 1 progress without dates retains completion but does not invent practice calendar or mastery records.

Future PDF migration must retain distinct provenance such as `deck-12` versus `week1-p02-a`, original setup, source page/card, rules interpretation and approved corrections. Known ambiguities in cards 12, 14, 18 and 20 remain deferred; they are not solved by these original activities.

## Mastery versus participation

Eight core skills are taught. Each of their badges needs three distinct independently completed variants across at least two sessions. A Castle route planner badge needs the same evidence threshold across rook/bishop routes including both; Tactical explorer combines danger/fork missions including both. Thus the ten badges have distinct criteria, without adding extra new skills to one daily discovery.

The six new `movement-<piece>` practice labels are separate from those eight badge skills. Basic movement completions cannot award identity, capture/route, tactics or pawn-race badges. Guided movement tasks are always demonstrated; requested help survives reload until completion. The original 50-activity Daily adventure pool and its eight-kind discovery order remain unchanged.

The first knight trophy, castle decorations and calendar milestones celebrate participation separately. Hints, demonstrations and activities with visible solutions remain welcome and count as assisted practice. New completions of the original guided `square-01` are recorded as demonstrated; older entries and awarded badges remain intact, but a revealed answer cannot qualify toward a new badge. Incorrect submitted attempts and legal moves count as practice, but cannot grant mastery. Duplicate event delivery cannot create a second reward.

Daily selection keeps its exposure count, but its frustration window includes only the last three practice events after that activity's most recent completion. Moves leading to a successful route are not repeated failures; later unfinished attempts still receive the frustration penalty. `tests/app/learning.test.ts` compares completed three-move routes with unsuccessful attempts and subsequent practice (AC-05/AC-06).

## Backup safety

The grown-up area's normal download reads the latest committed IndexedDB snapshot, not the current tab's possibly stale display. Storage-read failures are explicit and never fall back to an older snapshot. When storage is unavailable, the separate **Download temporary-play backup** action rescues this tab's in-memory explorers without reading or overwriting saved profiles.

Export, import and the file picker share a maximum of 10,000,000 UTF-8 bytes, inclusive. Unicode is measured by encoded bytes rather than JavaScript string length. Oversized exports report an error before offering a file; they do not trim history, delete explorers or claim to have made a usable recovery copy. The limit also applies to temporary-play exports. `tests/app/learning.test.ts` covers the exact byte boundary and Unicode overflow; `tests/e2e/learning.spec.ts` covers stale-tab progress/profiles, temporary-play rescue, and visible oversize errors without replacement (AC-08).
