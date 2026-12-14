# Curriculum: all 50 runtime missions

AC-03/08. Runtime source: [`engine.ts`](../../src/engine.ts), [`first-adventure.json`](../../content/first-adventure.json), [`worlds.json`](../../content/worlds.json). Every ID below completed in the rendered player; [catalog evidence](evidence/catalog.json) records initial legal-action counts, objective targets and shortest engine-solved learner routes. Using the same engine to choose a route verifies UI execution, not independent correctness of the engine; existing geometry/alternative-solution tests provide separate checks.

## Reading the audit

Stages: **0** no chess knowledge; **1** discovering movement; **2** movement confidence; **3** chess detective; **4** tactical explorer; **5** strategic beginner; **6** assisted chess player. Stages are prerequisite descriptions, not age/ability labels.

P = initial board pieces; identity rows show **6 choices + 1 guide model**, not seven board pieces. D = minimum deliberate task decisions on one successful route, excluding selecting the actor, confirmation taps and navigation. M = learner moves; cap is learner moves for routes, **half-turns** for pawns. A one-move fork can demand more thinking than a two-move rook route. Illegal tap options and the 64-square display remain larger than D.

C = count of distinct concepts/demands simultaneously stated or required by this task, an editorial decomposition rather than a psychometric measure. It is not a claim that all C are new to every learner. The prerequisite column identifies what should already be taught; anything there that has not been taught becomes an additional teaching burden.

Complexity L/M/H is relative within this catalog: sparse pieces can still hide high conceptual complexity. All reading-heavy rows may use optional local TTS, but none has a verified universal non-reading substitute. Independence codes: **D** after demonstration; **O** occasional help; **C** continuous-help risk without prerequisites. Actual child independence/fun is unverified.

## Mission-by-mission assessment

Every row inherits its family-specific reading, hint, teaching and fun assessment below; the final column adds mission-specific corrections. Preserve existing IDs/history semantics when implementing a split.

| ID / task | Stage and actual prerequisites | P | D / M / cap | C: simultaneous demands | Complexity / independence | Recommended disposition and reason |
|---|---|---:|---|---|---|---|
| piece-01 Knight | 0; visual matching, tap | 6+1 | 1 / 0 / none | 2: identity, color invariance | L / D | Keep with playable invitation; guide model already shows answer shape. |
| piece-02 Rook | 0; visual matching | 6+1 | 1 / 0 / none | 2: tower identity, two colors | L / D | Keep; pair with immediate tower action, not all six names first. |
| piece-03 Bishop | 0; compare small shape features | 6+1 | 1 / 0 / none | 2: hat/slit identity, two colors | M / D | Enlarge distinguishing feature; avoid relying on word "slit". |
| piece-04 Pawn | 0; size/shape comparison | 6+1 | 1 / 0 / none | 2: round head/short form, two colors | L / D | Keep alongside pawn movement introduction. |
| piece-05 Queen | 0; distinguish crowns | 6+1 | 1 / 0 / none | 2: pointed crown, two colors | M / D | Keep but compare queen/king visually before naming test. |
| piece-06 King | 0; distinguish crown/cross | 6+1 | 1 / 0 / none | 2: cross identity, two colors | M / D | Keep; identification does not teach movement or king safety. |
| square-01 d4 | 0 with star; coordinate understanding not required to pass | 0 | 1 / 0 / none | 3: column letter, row number, intersection | M / D | Split tap-a-star from coordinates; current success cannot prove coordinate skill. |
| square-02 Dark patch | 0; visual contrast, set selection/check convention | 0 | 2 / 0 / none | 2: color pattern, exact-set submission | M / D | Keep after one guided select/unselect example; four active squares inside 64-cell board. |
| square-03 File b | 1; column concept, letters, exact-set input | 0 | 8 / 0 / none | 2: named file, all-eight selection | H / O | Split short column discovery from eight-square completion; high tap burden. |
| square-04 Rank 3 | 1; row concept, numbers, exact-set input | 0 | 8 / 0 / none | 2: named rank, all-eight selection | H / O | Split as above; avoid a second near-identical eight-tap task immediately. |
| square-05 e5 | 1; file/rank intersection without star | 0 | 1 / 0 / none | 2: combine coordinates, explicit check | M / O | Keep as transfer after taught coordinate path, not movement prerequisite. |
| square-06 Light patch | 0; contrast, selection, diagonal adjacency if using hint | 0 | 2 / 0 / none | 3: light color, corner, diagonal neighbor | M / D | Reorder near square-02; simplify hint before diagonal teaching. |
| knight-01 First capture | 2 for independent success; knight rule, actor/destination, capture | 4 | 1 / 1 / 1 | 3: L jump, capture, decoy rejection | H / C | Redesign first teaching task: no capture or decoys until watch/copy/transfer. |
| knight-02 Sideways | 2; knight geometry/capture | 4 | 1 / 1 / 1 | 2: rotated L, decoy choice | M / O | Keep as orientation variation after instruction; show route meaning on mistakes. |
| knight-03 Backward | 2; jumps in multiple directions | 4 | 1 / 1 / 1 | 2: backward movement, decoys | M / O | Keep; contrast with pawn direction only later. |
| knight-04 Over fence | 2; capture, L geometry | 4 | 1 / 1 / 1 | 2: jumping over pieces, legal landing | H / O | Teach jump-over with motion before testing it; current static fence metaphor is thin. |
| knight-05 Edge | 2; knight rule and board boundary | 4 | 1 / 1 / 1 | 2: edge constraints, inward choice | M / O | Keep; edge has four legal destinations, not necessarily easier conceptually. |
| knight-06 Corner | 2; boundary and L geometry | 4 | 1 / 1 / 1 | 2: corner constraints, decoy rejection | M / O | Consider earlier simple corner after teaching; only two legal destinations. |
| knight-07 Two snacks | 2; single jumps/capture | 3 | 2 / 2 / 2 | 2: sequential capture, reset origin | H / O | Split first sequential copy from independent two-jump route. |
| knight-08 Winding picnic | 2; two-jump success | 4 | 3 / 3 / 3 | 2: direction changes, three-step route | H / O | Keep later, soften exact budget during discovery; add route preview if requested. |
| rook-01 Garden wall | 2; straight movement, friendly blocker, goal visit | 2 | 2 / 2 / 3 | 3: line move, blocker, multi-goal turn | H / C | Not a first rook lesson. Precede with one reachable flower and no blocker. |
| rook-02 Castle corner | 2; rook lines/blockers | 2 | 2 / 2 / 3 | 2: corner turn, goal order | M / O | Keep later; make collecting change the environment. |
| rook-03 Open gate | 2; lines and blocked ray | 2 | 2 / 2 / 3 | 2: line occlusion, alternate route | M / O | Keep after blocker demonstration; bishop blocker need not imply bishop rules. |
| rook-04 Watchtower | 2; rook move, enemy capture | 3 | 2 / 2 / 2 | 2: capture stops movement, ordered removal | M / O | Teach first-enemy stop separately, then retain as transfer. |
| rook-05 Bridge | 2; capture and turns | 3 | 2 / 2 / 2 | 2: capture, change axis | M / O | Keep as variation; identical input loop needs a distinct play goal. |
| rook-06 Bells | 2; two-step capture route | 4 | 3 / 3 / 3 | 2: three-goal planning, axis changes | H / O | Keep later; bells should visibly ring if used as game framing. |
| bishop-01 Diagonal path | 2; diagonals, same color, blockers | 2 | 2 / 2 / 3 | 3: diagonal move, same color, two goals | H / C | Precede with one-beam discovery; current first task stacks concepts. |
| bishop-02 Flowers | 2; diagonal movement | 2 | 2 / 2 / 3 | 2: diagonal change, goal order | M / O | Keep after single-diagonal mastery; animate the bend. |
| bishop-03 Mountain | 2; diagonals/blockers | 2 | 2 / 2 / 3 | 2: two legs, friendly blocker | M / O | Retain later; do not imply blocker forces the depicted route when it merely closes another line. |
| bishop-04 Clear diagonal | 2; diagonal capture | 3 | 2 / 2 / 2 | 2: first-enemy occlusion, sequential capture | M / O | Demonstrate stopping at first enemy; then test independently. |
| bishop-05 Zigzag | 2; capture/diagonal turn | 3 | 2 / 2 / 2 | 2: capture, reverse diagonal | M / O | Keep; good contrast with straight-through travel after foundations. |
| bishop-06 Meadow lights | 2; two-step routes | 4 | 3 / 3 / 3 | 2: three-step plan, same-color invariant | H / O | Keep later; lights currently represented by captured pawns, not illuminating scenery. |
| danger-01 Rook threat | 3; enemy rook geometry, attack versus move | 3 | 1 / 0 / none | 2: attack inference, select threatened piece | M / O | Teach with visible ray then hide it; no piece moves. |
| danger-02 Bishop threats | 3; bishop attacks, exact-set input | 4 | 2 / 0 / none | 2: two rays, complete threat set | H / O | Precede with one threatened piece; current feedback does not locate missed/extra item. |
| danger-03 Knight threats | 3; knight attacks from opponent perspective | 4 | 2 / 0 / none | 2: jump threats, exact set | H / O | Keep after demonstrating threat without capture. |
| danger-04 Shield | 3; rook ray, first-piece blocking | 4 | 2 / 0 / none | 2: occlusion, multiple rays | H / O | Valuable contrast; "shield" here means blockage, not friendly protection. Teach distinction. |
| danger-05 Pawn lookout | 3; black pawn capture direction | 4 | 2 / 0 / none | 3: black direction, diagonal attack, no straight attack | H / C | Reorder after pawn capture teaching; kind order currently places danger before pawn. |
| danger-06 Queen + king | 3; queen and king reach, blockers | 5 | 2 / 0 / none | 3: combined queen rays, king neighbors, threat union | H / C | Split into dedicated movement/attack lessons first; identity tasks do not teach these rules. |
| fork-01 Two towers | 4; knight move, attack, two future targets | 3 | 1 / 1 / one attempt | 3: move prediction, next attack set, double threat | H / C | Teach one threat then two; one-move label hides two-ply reasoning. |
| fork-02 Corner | 4; established fork concept | 3 | 1 / 1 / one attempt | 2: different target shapes, future attacks | H / O | Keep as guided variation; hint names landing square rather than explains fork. |
| fork-03 Crossroads | 4; future knight attacks | 3 | 1 / 1 / one attempt | 2: central landing, two target reach | H / O | Keep after explicit mark-two-targets task; six legal first options. |
| fork-04 Backward | 4; forks/backward jumps | 3 | 1 / 1 / one attempt | 2: backward landing, double attack | H / O | Keep later; eight initial options and answer-revealing hint. |
| fork-05 Edge-center | 4; double-threat rule | 3 | 1 / 1 / one attempt | 2: geometric versus visual middle, attack count | H / O | Keep after contrast example; "between" is not sufficient. |
| fork-06 Small fork | 4; alternative legal fork recognition | 3 | 1 / 1 / one attempt | 2: multiple valid solutions, double threat | H / O | Keep; accepting alternatives is a strength, not a bug. |
| pawn-01 Far bank | 2 after pawn foundations; opposing directions/promotion | 2 | 2 / 2 / 20 half-turns | 5: forward motion, opposing turn, promotion, passing, draw cap | H / C | Remove exceptions from first child prompt; teach solo pawn journey first. |
| pawn-02 Diagonal opening | 2; forward versus diagonal capture | 3 | 2 / 2 / 20 half-turns | 3: capture choice, opponent response, promotion | H / O | Split capture lesson from racing; keep race as transfer. |
| pawn-03 Double step | 2; pawn start rank, blocking, race | 3 | 5 / 5 / 30 half-turns | 4: initial double move, blocked pawn, forced pass, promotion | H / C | Split; longest shortest learner route in catalog and several exceptions together. |
| pawn-04 Clear trail | 2; choose movable pawn, blockers | 4 | 2 / 2 / 20 half-turns | 3: pawn choice, blocked file, promotion | M / O | Keep after foundations; only one initial legal action but two white pieces to inspect. |
| pawn-05 Capture finish | 2; diagonal capture and promotion | 3 | 2 / 2 / 12 half-turns | 3: blocked forward, diagonal capture, promotion | H / O | Correct misleading "winning white move" phrasing: engine route takes two learner moves. Defer text edit to implementation. |
| pawn-06 Racing lanes | 3; blockers, pawn planning/opponent policy | 4 | 3 / 3 / 24 half-turns | 3: lane choice, deterministic reply policy, promotion | H / O | Remove opponent-policy prose from child task; preserve rule documentation for adults. |

## Family-level teaching, hints, value and play

These assessments apply to every row in the family unless a row specifies a stricter exception.

| Family | Teaching versus testing / reading | Hints and success dependencies | Educational value / likely fun and repetition | Correction |
|---|---|---|---|---|
| Piece | Modeled visual matching with named text; large model and six choices. | Shape clue often genuinely helps; demo outlines both colors. Passing can be matching, not recall of name. | Useful identity/color invariance; six near-identical naming tasks may feel repetitive. Enjoyment unverified. | Couple identity to one meaningful action; vary presentation only after learning. |
| Coordinate | One star-guided example; others test sets/intersections. Text introduces file/rank and check convention. | Directional text helps readers; demo gives exact squares. Guided d4 does not prove coordinate understanding. | Useful optional board vocabulary; eight repeated selection taps are procedural burden. | Color/paint interactions; coordinate branch optional before movement. |
| Knight | Mostly tests legal capture after a verbal rule/static sketch. | Directional hints help count; Show me marks answer and path dots. Requires capture and source/destination convention. | Meaningful geometry variations; changing direction alone is not a new game. | Watch jump, collect non-piece goals, then explicitly introduce capture; fade help. |
| Rook | First task already combines blockers, turn and multiple goals. | First-leg clues are useful but depend on row vocabulary; demo guides next move. | Route planning is valuable, sparse boards readable; stars provide clearer game goals than abstract capture. | Begin with one line; beams/treasure should react causally. |
| Bishop | Diagonal/color/route test with brief text introduction. | Coordinate-specific hints reveal next step; no separate diagonal-discovery experience. | Useful same-color and blocked-line reasoning; many tasks mirror rook routes. | Crystal beam exploration/paint diagonal before capture path. |
| Danger | Tests attack inference and exact set; no actual rescue action. | Generic failure says reconsider, not which inference failed; demo reveals targets. | Important board vision; highlighting danger without helping may feel incomplete. | Paint threat rays, then rescue; distinguish attack from full-chess legality. |
| Fork | One legal move then win/loss; predicts attacks after moving. | Most hints name a solution; independent explanation of double threat missing. | Tactical value only after threat skills; short move count is not low cognitive load. | Predict/mark two attacks before trying a new fork. |
| Pawn | Combines turn-taking, direction, promotion and exception prose. | Hints help select route; black response occurs as same update with text reporting it. | Only mechanic with opponent response; useful later, potentially opaque without animation. | Teach single pawn, then capture, blocked route, double step, then race. |

No mission directly teaches friendly protection, safe-square movement, queen/king movement through guided action, center control, development, check, checkmate or assisted full games. Danger-04 is blocker occlusion, not a substitute for protection. These are curriculum gaps toward the long-term vision; stages 5-6 were not promised in this MVP's implementation scope.

## Corrected zero-knowledge path

1. Meet one character through a modeled match, with no literacy requirement.
2. Discover one straight movement to a visible goal; watch, copy, then change orientation.
3. Make an unhighlighted choice in a different layout.
4. Add a friendly blocker and show its effect; introduce enemy capture separately.
5. Explore diagonal movement, then knight jumping; retain their real piece silhouettes.
6. Introduce pawn forward movement, capture and promotion individually; race only afterward.
7. Visualize an opponent's attack, then choose safety, then add a protector.
8. Teach one future threat and then two; only now use forks.
9. Combine known concepts with optional familiar practice and creative variations.
10. Later, separately scoped strategic and assisted-game teaching, with complete rule handling.

Coordinates form an optional branch, not a gate to visual movement. Within each concept: **Watch -> Copy -> Discover -> Practice -> Apply independently**. Copy is assisted participation; transfer uses a distinct position/objective record. Do not silently reinterpret existing contentVersion 1 history as evidence of new lessons.

The recommendation is to **add fewer foundational teaching steps and re-sequence existing content**, not replace all fifty missions. Full mission/playability effectiveness remains a human-review question even when catalog completeness and execution are automated passes.
