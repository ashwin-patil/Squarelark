# Screen and interaction redesign

AC-04/08. Wireframes are proposals, not screenshots of shipped changes. Findings F01-F11 are in [01](01_MVP_EVALUATION.md). Keep the existing recognizable piece art, calm palette and accessibility foundations; do not make the entire screen louder.

## Current visual and sensory assessment

The inspected screens have a consistent forest/cream palette, clear panels and restrained typography. The result resembles an illustrated adult field guide more than an interactive character world: large serif headings, uppercase eyebrow text, long instruction paragraphs, coordinate labels and evidence cards. This is a review judgment, not proof that children dislike it.

Board pieces are recognizable and opponents differ in fill; static L sketches and destination borders provide useful non-text cues. Goals use both a star and colored background, and selections have borders/check marks. These should be retained. Screen-reader/focus support exists in code and baseline tests; actual assistive-technology use remains unverified.

Tablet measurements show 46-59 CSS-pixel board cells, so a blanket "make everything bigger" recommendation would be wrong. Landscape vertical allocation is the problem. Full-page screenshots must not conceal that board/help require scrolling.

No measured contrast audit of every state was performed. Palette coherence is not WCAG conformance. Verify computed contrast for text, disabled controls and selected/target states in the implementation task; do not certify accessibility from screenshot appearance.

## Screen-level changes

| Screen | Specific proposed change | Preserve / evidence |
|---|---|---|
| First open | A visible one-action game invitation; local default explorer; optional avatar/name after success. No form required before play. | Local-only profiles, no account; F01. |
| Home | One large Play/Continue card with recognizable game scene; Favorites and Keepsakes secondary. Adult entry distinct. | No hard prerequisite locks for free exploration; F06. |
| Mission | Compact goal + board + persistent help/exit; one new concept. Show source/destination convention visually. | Keyboard/tap equivalents, legal-move rules; F02/F03. |
| Help | Replayable visual rule demonstration, not only an answer highlight. Simple actor cue -> path cue -> demonstration. | Help always allowed, truthful assistance state; F04/F08. |
| Success | Show changed world/earned object; Rest here primary alongside explicit Again/Next where useful. No auto-advance. | First-award deduplication and focus; F10. |
| Favorites/worlds | Illustrated familiar games plus supported exploration; no 18-item text grid as first choice. | Adult can inspect full catalog; F05/F06. |
| Keepsakes | Touchable castle/collection with one-line or pictorial meaning; move mastery evidence to grown-ups. | Stable earned records and no reset; F10. |
| Grown-ups | Keep journal, assistance, backups, curriculum choices and confirmation detail. Explain that "introduced" is not "learned". | Existing least-complex local administration; F05. |
| Return/exit | Accurately distinguish "continue outing" from "restart board"; preserve or clearly reset transient state. | No accidental promise of full puzzle resume; F11. |

## Low-fidelity home

```text
+--------------------------------------------------+
| Squarelark                   [buddy] [grown-ups]  |
|                                                  |
|       horse + apple basket / saved activity       |
|                                                  |
|               [ PLAY / CONTINUE > ]              |
|                                                  |
|      [favorite game pictures]   [my keepsakes]    |
+--------------------------------------------------+
```

Labels remain for literacy/accessibility, but pictures and stable placement must carry the action. Do not replace six text tabs with six ambiguous icons. Prototype the two-mode variant separately, using the same game content, so mode clarity rather than art quality is compared.

## Low-fidelity mission: landscape and portrait

```text
LANDSCAPE
+--------------------------------------------------+
| [home/leave]     [goal picture]      [listen]      |
|                                                  |
|  [short optional cue]      +------------------+   |
|  [buddy points to actor]   |                  |   |
|                           |  reachable board |   |
|  [show me / replay]        |                  |   |
|                           +------------------+   |
|                  [one next action when needed]   |
+--------------------------------------------------+

PORTRAIT
+-----------------------------+
| [leave] [goal] [listen]      |
| [short cue / demonstration] |
| +-------------------------+ |
| |                         | |
| |          BOARD          | |
| |                         | |
| +-------------------------+ |
| [help/replay] [undo if used]|
+-----------------------------+
```

These are constraints, not fixed pixel specifications. At all four target sizes, verify full board, primary action and help at scroll zero, measured control bounds and focus visibility. Adapt panel order/spacing to height; do not hide help, remove zoom or scale the board to unusable targets. Keep nonessential explanation in a parent/optional panel.

## Progressive assistance

| Step | Child experience | Learning record |
|---|---|---|
| 0 | Try without answer highlights; visible goal remains. | Independent only if no assistance delivered. |
| 1 | Gentle contextual cue ("Straight paths") and visual feedback on the attempted rule. | Mark hinted if the cue supplies help. |
| 2 | Emphasize the actor or relevant threat source. | Hinted. |
| 3 | Show movement structure/possible directions, not an unexplained final answer. | Hinted or demonstrated by explicit policy, never silent default. |
| 4 | Play the action slowly; replay or reduced-motion still sequence. | Demonstrated; do not count as independent mastery. |
| 5 | Offer a similar, simpler or new transfer position after success. | Separate mission/content identity; no reset of honest assistance history. |

Three identical illegal attempts should reveal an accessible help invitation; it should not automatically declare inability or silently solve the challenge. A wrong set selection should explain one extra or missing relation at a time without publicly marking the learner "bad". Tapping the wrong piece should identify the current actor visually.

S05 exposes another design constraint: illegal clicks are not currently stored as practice events. Do not inflate mastery/practice statistics with raw mis-taps. Begin with ephemeral per-mission error tracking; approve persistence/privacy needs separately if later required.

## Sensory design

Character continuity: one buddy appears at invitation, help and finish with brief task-linked gestures. The animal avatar should not become an unexplained second chess piece. A rook remains recognizable as a rook even when its tower fires a beam.

Motion: show travel, blocker collision, capture/removal and pawn opponent response distinctly. Avoid continuously bouncing elements. Provide `prefers-reduced-motion` treatment for any new motion. Current static art does not need artificial animation to meet an accessibility checklist.

Audio: Listen must remain optional; voice absence must not replace the only instruction with "read the words." Pair every essential cue with a demonstration/visual affordance. Optional sound effects should distinguish action and success without startling or punishing. Do not autoplay speech over a caregiver; provide replay and stop, and test actual iPad audio separately.

Color: danger orange must also have a threat marker/hatching; safety needs a shield or outline. Distinguish friendly/enemy shape context beyond fill when practical. Keep selected versus suggested destinations visibly different.

## Exit and recovery prototype

For a multi-move route: [Keep playing] and [Leave] with an accurate visual preview of whether the board will be saved. If only cursor persistence is retained, say "This board starts again" and show the initial board; do not imply all moves are saved. Avoid a confirmation for every harmless screen transition if actual board resume eliminates the need.

For parent pause, retain journal/keepsake access and show a calm stopping illustration. No blame or request that the child pressure the adult to continue.

## Human review gate

Observe whether the child finds Play, identifies actor/goal, discovers help in landscape and can stop. Ask the caregiver about prose and voice usefulness only after the child has tried. A reviewer must decide these tradeoffs; fitting rectangles and passing browser tests do not establish age appropriateness.
