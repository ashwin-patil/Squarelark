# Teaching chess through games: twelve proposals

AC-06/11. Priorities refer to [the implementation backlog](07_IMPLEMENTATION_BACKLOG.md), not approval to build now. Age ranges are design targets, not certification. A child's prerequisite stage matters more than age.

**Design test:** remove the prize at the end. Is the action itself still interesting, and does learning a chess rule help achieve a visible goal? If not, the design may only gamify an exercise. Themed objects must not blur ordinary chess rules: apples are visit goals, enemy pieces are captures, and these are taught separately.

Effort: S = local content/presentation extension using an existing interaction; M = new typed input or guided sequence plus tests; L = editing/validation/accessibility/persistence capability. These are relative estimates for one polished vertical slice, not dates. Every game needs silent/keyboard alternatives, untimed learning and a human playtest.

| Rank / game | Age / stage / prerequisites | Learning objective and interaction | Example | Progression | Reward tied to action | Effort / reuse |
|---|---|---|---|---|---|---|
| G01 Tower garden beams | 4-7 / 0->1; tap/match | Discover rook straight lines by tapping a flower; preview and fire an orthogonal beam. | Rook a1 lights a4; diagonal flower b2 cannot be reached in one beam. | One guided target -> vertical/horizontal -> blocker -> choose a new route. | Lit garden remains visible; first flower keepsake. | M; rook geometry, Board, goals, PieceArt; guided preview/feedback new. B01/B02/B07. |
| G02 Horse's apple picnic | 4-7 / 1->2; basic jump | Move knight to collect apples without conflating them with enemy captures. | a1 -> c2 -> d4, initially only one apple. | Watch/copy -> orientation change -> optional blocker -> two-step choice. | Basket fills during play, then picnic placement. | M; knight legal moves, existing multi-goals; jump animation and goal art. B07/B08. |
| G03 Reachable-square painter | 4-7 / 1->2; one movement rule | Paint reachable squares; selectable set, undo each mark, no speed requirement. | Rook d4: paint straight rays; blocker limits one ray. | A short visible patch -> full ray -> multiple rays -> contrast a bishop. | Completed mural is the legal movement pattern. | M; existing coordinate/danger selection, attacks; overlay and explanation feedback. B12. |
| G04 Crystal diagonal cave | 4-7 / 1->2; visual adjacency | Aim bishop beam through diagonal crystals; crossing lines stay same color. | c1 -> e3 -> h6; b2 rock blocks the other branch. | One diagonal -> turn -> occlusion -> choose treasure route. | Lit crystals form a route constellation. | S-M; bishop routes/treasure goals; scene reacts to path. B07/B12. |
| G05 Draw the tower's route | 5-7 / 2; rook/blocker rules | Draw a path with pointer or tap successive corners; validate segments, not drawing neatness. | a1 to d1 to d4 around a3 blocker. | One straight segment -> bend -> multiple equivalent solutions -> planned preview. | Route becomes a garden walkway. | M; legalMoves, goals, Board; pointer capture/undo/path validation new. B12. |
| G06 Safety painter and rescue | 5-7 / 3; capture/threat | Paint threatened squares orange with hatch icon, safe choices green with shield; then move a teammate. | Black rook d8 threatens d3; show the ray before a safe relocation. | One attacker -> blocker -> multiple threats -> choose safety without paint. | Rescue changes teammate's pose/home, not a score for avoiding mistakes. | M; attacks and multi-select reusable; safe-move objective new. B09/B12. |
| G07 Pawn superhero journey | 4-7 / 1->2; forward then capture | Move pawn to a visible far edge; promotion changes costume after rule teaching. | White a6 -> a7 -> a8 solo before an opponent appears. | Straight step -> capture -> blocked route -> starting double step -> untimed race. | Transformation represents promotion, not unlimited superpowers. | M; pawn geometry; solo objective and motion sequence needed. B09. |
| G08 Treasure map coordinates | 5-7 / 1; row/column and symbols | Follow a spoken/visual map to a coordinate; treasure depends on correct intersection. | Find column e and row 5; remove one cue next round. | 2x2 patch -> short row -> letter/number crossing -> full board. | Add a map tile; no currency economy. | S-M; coordinate regions/checks; staged cues and narrative goal. B05/B12. |
| G09 Guard the treasure | 5-7 / 3; attack/protection | Arrange one guard so it protects a treasure; see rays and blocker effects. | Treasure d4, place a rook on d1 with clear file; alternate c4 also valid. | One guard -> blocked line -> two guards -> explain a different construction. | Flag rises only when the guard actually covers treasure. | M; attacks, PieceArt; arrangement action/validation new. B13. |
| G10 Pattern twins | 5-7 / 3->4; simple threat pattern | Match two small board scenes by relation rather than piece location. | Match two knight double threats among three scenes. | Identical orientation -> translation -> rotation where rule-preserving -> distractor. | Pair becomes a page in a pattern book. | M; small Board previews and attack checks; matching UI new. B13. |
| G11 Wake the sleeping army | 6-7 / 5; movement, threats, safety | Choose a useful developing move and see which teammate gains room. | A simplified legal position offers a developing knight move versus a purposeless repeat. | One piece -> compare two plans -> protect king while developing. | Team wakes through coordinated movement. | L; current engine has no full legality/check; new bounded curriculum and validator required. B14, defer. |
| G12 Build a puzzle for a grown-up | 5-7 with adult / 3+; objective knowledge | Construct a small legal drill, validate solvability and swap roles. | Place rook, one blocker and one treasure; parent finds a route. | Fixed templates -> choose two positions -> explain alternate solution. | Save a local challenge card as authorship, not social ranking. | L; bounded solver/schema reuse; editor, validation, versioned storage and access paths new. B14, defer. |

## Why these are not twelve reskins

G01/G04 preview a ray without necessarily moving a piece; G02 is locomotion/collection; G03 paints a set; G05 authors a route; G06 combines diagnosis with rescue; G09 constructs a relation; G10 recognizes invariant patterns; G12 authors a problem. Rook and bishop route variants remain related mechanics and should not be marketed as independent game systems merely because their scenery differs.

First implement **G01 or a comparably small G02 slice**, not both. A rook's straight line reduces first-task prerequisites; a horse may have stronger appeal. The audit supports the simpler teaching structure, not a proven character preference. Observe before choosing the permanent first character.

## Reusable capability assessment

| Capability | Current support | Smallest extension / cost |
|---|---|---|
| Move piece | `actions`, `play`, Board source/destination; keyboard/tap. | Reuse. Avoid a new full chess library for kingless drills. |
| Tap target / select multiple | Coordinate and danger exact sets. | Extract reusable selection presentation only when a second new objective needs it (S). |
| Color squares | Target/selection CSS exists, no persisted paint action. | Typed selection overlay, non-color cues, clear/undo and exact-set evaluation (M). |
| Draw path | No drag/path state. | Pointer capture with cancellation and equivalent tap controls; segment validation (M). |
| Arrange pieces / create position | Authored positions only. | Bounded palette, occupancy checks, solvability and content versioning (M-L). |
| Match / predict | Can render multiple boards; no match response type. | Typed response/validation and deliberate feedback (M). |
| Watch / guided sequence | Static path/destination cue, not animated demo. | Explicit steps, replay, skip/reduced-motion, help provenance, distinct transfer content (M). |
| Character dialogue | Avatar art, static strings. | Short contextual lines plus icon/action cue; no branching dialogue engine initially (S-M). |
| Speech / sounds | Local English TTS requested by button. | Optional licensed/local short cues and silent equivalents; cannot rely on OS voice availability (M). |
| Mission variation | 50 fixed validated records. | Author a few new transfer layouts; no runtime generation needed (S). |
| Prerequisites | Introduced kinds + scoring. | Explicit concept graph and ordered teaching state with migration/tests (M). |
| Rewards | Evidence-backed badges and participation state. | Reuse award transaction; surface new award in success UI without new economy (S-M). |
| Local/offline | IndexedDB, backups, service worker already implemented. | Preserve transactional/profile/update invariants; cache new local assets explicitly (S-M). |
| Printable activities | None in current catalog delivery. | Separate accessible print view/parent option later, not core first-success scope (M). |

## Minimal interaction model, not a rewrite

Keep the learning objective and chess position authoritative. A future typed mission extension may specify an interaction such as `move`, `tap`, `select-set` or `guided-sequence`; do not force new creative responses into fake moves or fake FEN. Later add `draw-path`, `match` and `arrange` only as an approved game requires them.

Validate response shape per interaction and rule geometry per objective. A presentation adapter renders the same canonical board and reports evaluated responses to the existing learning-event path. Preserve independent/hinted/demonstrated status, profile attribution, duplicate-event protection and content-version history. Existing events only carry outcome/assistance, so any richer diagnostic attempt data needs explicit schema/migration decisions; it must not be silently overloaded into "practice".

The current architecture supports an incremental change. No evidence justifies replacing Next.js, local storage, the move geometry or the entire mission player.
