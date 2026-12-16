# Squarelark: child-centric MVP evaluation

Origin: [#12](https://github.com/ashwin-patil/Squarelark/issues/12). AC-01/02/04/05/07/11/12; EVAL IDs are aliases. **Evaluation, not application implementation.** Product observations apply to app/content revision `70dd2bacd7e3a2dcca2a2d34286d9260a7b25e90`. See [evidence and reproduction](evidence/README.md).

Read next: [02 Journey](02_CHILD_USER_JOURNEY.md) | [03 Curriculum](03_CURRICULUM_AUDIT.md) | [04 Games](04_GAME_MECHANICS_PROPOSALS.md) | [05 Rewards](05_REWARDS_AND_MOTIVATION.md) | [06 UX](06_UX_REDESIGN.md) | [07 Backlog](07_IMPLEMENTATION_BACKLOG.md) | [08 Observation](08_PARENT_OBSERVATION_GUIDE.md).

Ready to review locally? Use [09 Human review checklist](09_HUMAN_REVIEW_CHECKLIST.md) for setup, reproducible adult checks, child-observation steps, issue triage and human sign-off.

## Executive decision

Squarelark is a functioning, carefully bounded **chess practice field guide with game-themed framing**, not yet a dependable non-reading learning adventure. All 50 missions completed through the rendered player. That demonstrates executable content, not that a five-year-old has been taught how to solve it.

The highest-value change is not more worlds or two new mode buttons. Build **one game-led first-success loop**, with optional replay practice using the same learning records. Evaluate an explicit Practice/Adventure split later if children demonstrate two distinct needs. The owner asked us to evaluate the alternatives, not to assume two modes are required.

The distinction is causal: an apple should give a reason to discover a knight jump, and the world should show why a move works. Renaming a pawn "apple," leaving the same text-and-answer test, and awarding a sticker afterward is still a themed exercise. Conversely, practice is valuable once a concept has been taught; it should not be disguised as discovery.

## Method and evidence boundary

Source/content inspection covered the entire catalog, mission/player/board, navigation, daily selection, local records, rewards, parent controls, CSS and existing checks. Runtime: 12 synthetic scenarios in each of eight touch-enabled browser/viewport combinations; a separate Chromium tour completed every catalog mission. No application behavior was altered.

Evidence labels: **R** running automation; **V** inspected screenshot; **S** source/content; **D** educational/design reasoning; **H** real-human observation (none). Confidence in an observed UI state can be high while confidence in its effect on a child remains low. No participant study, physical iPad, assistive-technology qualification or real speech-output listening occurred. Browser audio availability is not speech intelligibility.

Baseline `python scripts\verify.py`: exit 0 after `npm ci --no-audit --no-fund`; 31 Python tests, 24 unit tests, 22 browser cases and all five configured application commands passed. The added evaluation runner passed nine tests, with seven intentional exclusions of a redundant full-catalog tour. All eight scenario-matrix tests ran. Exact commands, earlier failures and revision limits are in the evidence record; final-PR verification is recorded separately in the PR.

## Five strongest aspects

1. **A real, reusable rules/content foundation.** Fifty validated, playable activities; blockers, alternate forks and deterministic pawn responses are handled, not just hard-coded answer buttons (S/R; `engine.ts`, catalog tour).
2. **Help is not punished or mislabeled.** Requested hints/demonstrations are available and remain differentiated from independent mastery (S/R; S06, baseline learning tests).
3. **Healthy continuity.** An unfinished daily outing and earned achievements survived eight simulated missed days; there is no punitive reset or compulsory timer (R; S08).
4. **Meaningful local ownership.** Optional names, separate explorers, backup/restore and clear storage limits; no application account, tracking or runtime AI is required (S/R; S01/S04/S12, baseline tests).
5. **Coherent visual craft and usable input.** Original pieces and a calm field-guide identity, keyboard support, touch targets above the proposed 44-pixel review benchmark in sampled tablet boards, and successful touch operation across all four sizes (V/R/S).

## Ten most important weaknesses and corresponding improvements

Each row separates fact from predicted child impact. Detailed remedies and acceptance criteria are in [the backlog](07_IMPLEMENTATION_BACKLOG.md).

| Finding | Evidence and observed fact | Child hypothesis / confidence | Highest-impact improvement |
|---|---|---|---|
| F-01 Non-reading entry is not established | R S01/S02, V entry; `FieldGuide.tsx:110-159`: form, optional name, Create explorer, Today, Start adventure, then task. No spoken entry guidance. | Child may wait for translation; medium D, not H. | B01: one playable invitation; create local profile with defaults; personalization optional afterward. |
| F-02 First movement assumes too much | S `first-adventure.json`, V knight: piece identity -> d4 coordinate -> knight capture with two decoys and one-move limit. | Capture, two-tap input and L geometry compete for working memory; high D for prerequisite mismatch, unverified frustration. | B02: watch/copy/discover/transfer before capture or decoys. |
| F-03 Help is below the landscape fold | R measurements: hint bottom ~953 at 1024x768, ~965 at 1180x820; V knight. Board also extends below initial viewport. | Child may not find help while stuck; high geometry confidence, medium impact. | B03: fit board and persistent visual help in the initial viewport, without shrinking squares below target size. |
| F-04 Repeated illegal moves do not escalate support | R S05: three identical rejected moves, unchanged text and no destination clue; history remains four prior foundation events. S `chooseSquare` only sets a message. | A struggling child is invisible to attempt-based assistance/selection; high mechanism confidence. | B04: local error classification and opt-in progressive visual guidance, not a negative ability label. |
| F-05 Curriculum exposure is not readiness | S `learning.ts:144-166`: next kind, then exposure/frustration/hash sort, not variant prerequisite order. S `Worlds` allows any trail. | A newly introduced rook learner can get multi-goal planning first; high source confidence. | B05: explicit taught prerequisites and ordered first examples; retain optional supported exploration. |
| F-06 Child and adult navigation compete | R six persistent tabs; V Today/castle/journal. Today is the first Knight Trail, distinct from Daily adventure. | Similar labels imply competing "what next?" answers; medium D. | B06: one Play/Continue, favorites and keepsakes; reporting/settings behind adult entry. |
| F-07 Game names mask similar interaction loops | R all mechanics; S common player: most tasks are read -> select -> move/check -> success. Story does not materially change world state beyond piece removal/goal consumption. | Fifty activities may feel like fewer experiences; medium D. | B07: causal, visible game goals; vary observation, prediction, construction and agency before catalog expansion. |
| F-08 Help demonstrates answers more than reasons | R S06; V marked square/path dots. `Show me` reveals next target with text, not a played movement sequence or independent transfer task. | Copying can complete without understanding; medium D. | B08: watchable replayable rule demonstration, then a different transfer example; retain assistance provenance. |
| F-09 Advanced concepts enter without dedicated teaching | S danger-05/06 use pawn/queen/king attacks; fork assumes two future threats; pawn-01 displays en passant/pass/draw wording. V pawn. | Untaught rules and adult vocabulary overwhelm beginners; high content confidence. | B09: split pawn movement/capture/promotion; teach attack direction, king/queen reach and threat before forks. |
| F-10 Reward meaning is explained mainly in adult prose | R S09 earns a Piece spotter badge but mission completion remains "Nicely explored!"; V castle lists ten badge criteria and evidence links. | Child may miss what changed or why; medium D. | B10: show one earned change in context and offer a deliberate stop; keep evidence detail for adults. |

Additional F-11: R S07 shows a partially completed rook route resets after navigation; daily cursor persistence is not board-position persistence. This is documented behavior, not a newly discovered storage corruption bug. Preview a clear "start this board again" expectation or design an explicit resume/leave choice (B11).

## What is actually present, partial or absent?

| Intended capability | Current result | Assessment |
|---|---|---|
| Welcoming foundations | Piece/square/knight trail, optional nickname, local voice button. | Implemented; non-reader comprehension unverified. |
| Distinct learning games | Eight kinds; four underlying response families: identity, set-selection, routes, pawn turns. | Mechanically narrower than eight themed names suggest. |
| Skill progression | Introduced kinds, history and mastery criteria. | No explicit per-mission prerequisite graph or demonstrated teaching sequence. |
| Daily adventure | Four/five selected stops, cursor, natural finish and no reset after absence. | Useful scheduling; not a new authored story each day. |
| Rewards | Castle towers, pennant, ten badges, five permanent participation milestones. | No XP economy, spendable currency, separate star currency or random rewards found. |
| World access | Four world groups, all freely selectable. | No locked-world curriculum gate; preserve agency while adding scaffolding. |
| Characters/audio | Three avatar buddies, decorative horse/landscape, optional local English TTS. | No recurring interactive dialogue/story system or sampled sound-effect system found. |
| Animation | Button press movement, static art/path dots and DOM state changes. | No instructional motion sequence; lack of continuous distraction is a strength. |
| Full chess/strategic play | Simplified drills only. | Stages 5-6 not implemented; explicitly excluded from shipped scope, not a regression. |
| Offline | Production service worker, ready notice, offline/update browser tests. | Real iPad eviction/install/voice behavior remains unverified. |

## Screenshots and tablet observations

![Fresh entry, WebKit 768x1024: optional personalization still precedes play.](evidence/entry-768x1024.png)

![First knight task, WebKit 1024x768, full page: useful hint appears below the original viewport.](evidence/knight-1024x768.png)

![Castle at WebKit 820x1180, full page: concrete art is followed by extensive badge criteria.](evidence/castle-820x1180.png)

All eight runtime combinations completed S01-S12. No horizontal overflow occurred in the eight sampled mechanic screens. This does not imply all control states, zoom levels or real touch errors were covered.

| Viewport | Board-cell width, Chromium / WebKit | Hint bottom at scroll zero, Chromium / WebKit | Interpretation |
|---|---|---|---|
| 768x1024 | 46.36 / 46.36 | 825.33 / 825.30 | Sampled board/help fit vertically. |
| 1024x768 | 59.25 / 59.25 | 953.12 / 953.11 | Larger targets, but help below fold. |
| 820x1180 | 50.84 / 50.83 | 865.25 / 865.23 | Sampled board/help fit vertically. |
| 1180x820 | 59.25 / 59.25 | 964.73 / 964.72 | Landscape height, not width, is the constraint. |

First scripted identity success was 815-1120 ms from test start in the retained capture, including screenshot overhead. This is **automation throughput, not child time-to-success**. The first-30-second/two-minute/five-minute child assessment is a heuristic timeline in [02](02_CHILD_USER_JOURNEY.md); no actual timed child observation is claimed.

## Scorecards: evidence-bound review judgments

Scale 1-10, higher better: 1-3 severe support gap; 4-6 substantial assistance/gaps; 7-8 strong implementation with limits; 9-10 unusually convincing evidence. Scores are heuristic product judgments, not developmental measurements. Z = zero chess knowledge; M = movement-familiar learner; P = parent supporting learning. Each column is a separate persona assessment under the same weights. Shared technical score avoids pretending the infrastructure changes by persona.

| Dimension | Weight | Z | M | P | Evidence, weakness and recommended improvement | Confidence |
|---|---:|---:|---:|---:|---|---|
| Age appropriateness | 15 | 4 | 6 | 7 | F01/02/09: suitable short drills but adult prose; teach one concept through action. | Medium heuristic |
| Zero-knowledge accessibility | 10 | 3 | 5 | 6 | F02/08/09: assumed geometry/capture; visual watch/copy path. | Medium heuristic |
| Navigation simplicity | 10 | 4 | 5 | 7 | F06: six tabs plus dual adventure entry; one recommended action. | High structure, medium usability |
| Educational progression | 15 | 3 | 5 | 6 | F05/09: introduction != prerequisite; explicit teaching graph. | High source, medium pedagogy |
| Fun and playability | 10 | Unverified | Unverified | Unverified | Functional routes observed; enjoyment/repetition needs child sessions, not agent taste. | Insufficient human evidence |
| Meaningful rewards | 10 | 4 | 5 | 8 | F10: concrete keep but textual meaning; immediate visible change. | Medium heuristic |
| Sustainable daily motivation | 10 | Unverified | Unverified | Unverified | S08 healthy mechanics verified; voluntary return motivation not observed. | Insufficient longitudinal evidence |
| Independent play | 5 | 3 | 5 | 6 | F01/03/04/08 and no-voice branch; non-reading recovery. | Low without child study |
| Visual and sensory experience | 5 | 5 | 6 | 7 | Inspected calm/consistent art, limited character action; purposeful motion and silent fallback. | Medium visual; audio unverified |
| Tablet usability | 5 | 6 | 7 | 7 | 46-59px cells, no sampled overflow; landscape help below fold; fit vertical layout. | Medium emulation only |
| Technical extensibility | 5 | 8 | 8 | 8 | Typed catalog/geometry/storage reusable; UI tied to kinds; small typed interaction extension. | Medium source |
| **Partial weighted assessment** | **80 scored / 100** | **4.06** | **5.56** | **6.81** | Each is weighted sum divided by 80. Unverified 20% is excluded, not assigned zero. | Not a complete MVP score |

The result is not "the MVP scores 4/10." It is evidence that the youngest zero-knowledge path needs more support than the supervised practice use case, with enjoyment and return motivation still unknown.

## Benchmark principles, not copied designs

Sources accessed 2026-12-14 UTC. **No competitor app was played firsthand.** Except the stated Khan search extract, these are fetched public official pages; product claims are not independently validated.

| Benchmark / source | Documented principle and possible transfer | Do not infer or copy |
|---|---|---|
| [Khan Academy Kids](https://us.khanacademy.org/kids) | Official indexed search extract describes character guidance, personalized path and free exploration; compare guided path plus favorites. | Direct fetch returned a load error; exact live UI unverified. |
| [PBS Kids games](https://pbskids.org/games) | Fetched catalog uses illustrated character/game cards; recognizable visual entry points. | Catalog inspection is not evidence that each game teaches well or works without reading. |
| [DragonBox Chess](https://www.dragonboxapp.com/products/learn-chess-with-dragonbox) | Official page describes learning movement through exploration and applying skills in later challenges, ages 5-10. | Do not repeat its grandmaster/learning-effectiveness marketing as proven outcomes. |
| [Thinkrolls 2](https://www.avokiddo.com/thinkrolls2/) | Gradual concepts, trial/error, language-neutral gameplay and separate difficulty bands described. | Do not transfer cognitive-benefit claims or assume all five-year-olds fit one difficulty. |
| [Sago Mini School](https://sagomini.com/school/) | Child-led drawing, mazes, building and interests integrated into learning activities. | No unrelated entertainment hub; chess rules must remain consequential. |
| [Toca Boca World](https://www.tocaboca.com/toca-boca-world) | Tools for character/home creation and self-directed stories suggest authorship and agency. | Reject weekly gift pressure, limited-time offers and a huge content scope. |
| [LEGO Education STEAM Park](https://education.lego.com/en-us/products/steam-park-by-lego-education/45024/) | Retired PreK-K product describes building, observing and solving together; transfer testable constructions. | This is a physical, teacher-supported resource, not a tablet UX comparison. |
| [ChessKid getting started](https://www.chesskid.com/learn/articles/getting-started-with-chesskid) | Official guidance distinguishes lessons/videos, play, puzzles and adult resources; keep demonstrations and parent support. | Do not inherit its account/social/rating complexity or assume prior ChessKid use teaches every prerequisite. |
| [Lichess Learn](https://lichess.org/learn) | Retrieved page explicitly frames learning by playing for newcomers; useful comparator for direct board interaction. | Interactive lesson details were not retrieved/played; detailed feedback quality unverified. |
| [Duolingo streak design](https://blog.duolingo.com/how-duolingo-streak-builds-habit/) | Official account makes reward/return mechanism explicit; critically examine whether a feedback loop serves the learner. | Do not import daily accountability, streak-loss pressure or adult habit findings into preschool design. |

## Roadmap and overall recommendation

Simplify first: retire the competing Today/Daily choice, move adult criterion prose out of child screens, remove advanced exception vocabulary from first lessons, and avoid currencies or extra worlds. Keep free replay, local profiles, truthful assistance records and non-punitive breaks.

The [game proposals](04_GAME_MECHANICS_PROPOSALS.md) prioritize intrinsically chess-shaped play: tower beams, reachable-square painting, knight apples, diagonal exploration and small construction challenges. Stage them behind a successful foundation rather than shipping twelve at once.

Next milestone: **A first success without reading** (B01-B04/B08, one mechanic only). Then prerequisite-sensitive progression and navigation/reward clarity; then mechanical variety. Full-game play and editors remain later scope.

Human decision required: review the pedagogical judgments, observe the proposed first loop with a willing child using [08](08_PARENT_OBSERVATION_GUIDE.md), and approve a bounded implementation issue. This evaluation does not authorize two modes or claim their effectiveness.
