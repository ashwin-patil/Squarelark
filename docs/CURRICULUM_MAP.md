# Curriculum author guide

[SQ-03](https://github.com/ashwin-patil/Squarelark/issues/23) adds a recommendation map, not a new route. [The map](../src/curriculumMap.ts) has no learner input or writes. Its order does not replace [Today](../src/curriculum.ts), the [versioned journey](CONNECTED_JOURNEY.md), the Daily pool or access to any world.

## Look up an exercise

```ts
import { curriculum } from "./curriculumMap";

const trace = curriculum.lookup({ activityId: "move-knight-04", contentVersion: 1 });
const choices = curriculum.forConcept(trace.conceptId);
const suggestions = curriculum.recommendedOrder;
```

`lookup` accepts the existing event identity, including the version. Unknown IDs and unsupported versions fail; never substitute today's content for an older record. `forConcept` returns all examples without checking completion. `recommendedOrder` puts prerequisites first, using plan order to break ties. Do not persist list positions.

| Field | Meaning |
|---|---|
| `conceptId` | Stable teaching goal, not a title, world, badge, event or skill. For example, `board.files` includes `square-03`, while `board.coordinates` includes `square-01`. Both retain the saved skill `board`. |
| `worldId`, `mode` | Readiness world ID from the [engine](../src/engine.ts), not a display name, tower or saved identity. `world` covers the regular published activities, including the three [Treasure Traders concepts](TREASURE_TRADERS.md). Vision Valley also has 12 `round` and 64 `parent` targets under `vision.coordinates`, plus 24 `lab` boards across six separate [Vision Lab](CONTENT_AND_RULES.md#chess-vision-lab-sq-18) concepts. `vision-a4` and `parent-vision-a4` are separate; only the former advances a round. `curriculum.freeBoard` has no activity ID, concept, score or completion. |
| `stage`, `difficulty` | Teaching purpose (`introduce`, `practice`, `recall`, `apply`) and estimated task demand (`introductory`, `standard`, `challenge`). These are editorial choices, not readiness thresholds or the four notation menu stages. A guided promotion can introduce a challenging topic. |
| `side`, `format` | Learner's moving color, not screen orientation. Read the Move uses the turn **after** setup. Recognition, coordinates and danger selection have no mover (`none`). Movement distinguishes `trace` from `destinations`; each Lab game has its own format. |
| `variant` | `guided` reveals the solution; `example` offers an independent attempt; `transfer` links a changed board to an example by versioned `from` and has its own stable variant ID. A prompt is not evidence of how a learner solved it. |

For `movement.knight`, `move-knight-01` traces from d4 with guidance, `-02` starts at e5 without a revealed path, `-03` selects destinations, and `-04` starts at b2 (`knight-varied-trace`, linked to `-02`). The new start makes this a transfer **opportunity**, not proof of unfamiliarity or mastery. Keep hints, demonstrations, historical `missionSkills`, content versions and badge rules in the [existing evidence system](../src/learning.ts). Neither a concept nor a variant ID belongs in a saved activity field.

## Prerequisites for human review

| Family | Proposed teaching relationship |
|---|---|
| Board and Vision | Files and ranks meet at a coordinate; recall that coordinate in either Vision mode. Light/dark is a separate foundation. |
| Recognition and movement | Recognize each piece before tracing its moves. Apply the pattern in a route or pawn race. Empty-board king steps do not teach safety. |
| Interaction | Use movement patterns to spot danger, then create threats, defend and trade. A gambit uses a pawn offer to open a threat. |
| Tactics | Combine king steps and danger recognition before king safety. Teach safety before forks, checks and advanced line tactics. Contrast mate and stalemate after check. |
| [Defense](CONTENT_AND_RULES.md#defense-and-king-safety-sq-20) | Combine defending and safe captures before protecting a piece. Contrast this with ending check. Add castling after check escapes and rook movement, without requiring notation. |
| [Mixed tactics](CONTENT_AND_RULES.md#mixed-tactics-sq-21) | After exchanges, escaping check and mate, pair each guided relationship with an independent `mixed-match`. Only an unseen `mixed-move` linked to that independently solved match can demonstrate transfer. Rescue and calculation are separate practice concepts. |
| [Endgame Playground](ENDGAME_PLAYGROUND.md) | Use pawn movement and king safety before active king play and safe promotion. Combine mate and stalemate with queen and rook movement. Direct opposition and the one-rook finish are optional. |
| [Opening Academy](OPENING_ACADEMY.md) | Set up the board before applying principles. Learn pawn, knight and bishop movement before choosing how to develop. Copy cards are guided examples, not independent recall; look-again cards ask for a decision on the actual board. |
| Notation | Play a pawn move and find a coordinate before reading a pawn destination. Learn the other pieces' movements before piece letters; use check/mate before reading their symbols and safety before castling. |

## Add an approved pack

1. Author original, playable missions with fresh IDs. Validate the combined inventory with `validateCatalog` and independently check solutions and alternatives. Register in the appropriate world, **not** the legacy Daily pool. See [rules and provenance](CONTENT_AND_RULES.md) and the [regression baseline](REGRESSION_BASELINE.md). A changed published objective needs explicit version and migration work, not a silent replacement.
2. Check the selectors in `curriculumPlan`: existing groups may already include the new missions. For a distinct teaching goal add one namespaced `Concept` with direct prerequisite IDs and versioned exercises. Keep groups disjoint; narrow any overlapping selector. Do not register placeholders. The test-only `movement.corner-jump` pack demonstrates `buildCurriculum([pack, ...curriculumPlan], validateCatalog(available))` without publishing a game.
3. Check guidance against `isGuided`. For a transfer, declare a unique ID and source explicitly. A movement trace must be unguided, teach the same piece and concept as its ordinary example, and start on a square not reused in the concept. A Lab transfer must preserve the taught relation on a position not already used by another board in that concept. A new title or flipped view alone does not qualify. Other formats need their own board comparison before being called transfers.
4. Run `npm run validate:content` and the full `python scripts/verify.py` at the final revision. Keep the published fixtures independent of live registration. Record the revision, results and review decision on the originating PR.

## Acceptance evidence

| ID | Evidence |
|---|---|
| AC-01 | [Inventory tests](../tests/app/content.test.ts) check the [published identities](../tests/fixtures/curriculum.ts), modes, guidance and skills against [registration](../src/engine.ts); [learning tests](../tests/app/learning.test.ts) cover saved evidence and badges. |
| AC-02 | [Authoring fixtures](../tests/app/content.test.ts) exercise [map validation](../src/curriculumMap.ts), including unavailable references, duplicate and missing mappings, cycles, invalid transfers and a solvable extension. |
| AC-03 | [Query tests](../tests/app/content.test.ts) distinguish the six sets of traces, reverse declaration order and access later activities directly. [Journey tests](../tests/e2e/journey.spec.ts) cover replay and detours. |
| AC-04 | **Needs human review.** Check the terminology, difficulty and prerequisite proposals above against the actual exercises, especially movement before notation and king safety before advanced tactics. Record reviewer, full SHA, decision and exceptions. Automated ordering checks cannot establish teaching quality. |
