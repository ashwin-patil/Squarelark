# Connected learning journey

The recommended adventure is a curated 39-stop path through all six open worlds: four board foundations, one resumable Vision round, one Read the Move example from each stage, one introduction and movement activity for each piece, and representative movement, pawn, interaction and tactic stops. The rest of the catalog remains available from Explore worlds. The route has a finite end with replay and exploration choices.

The journey cursor and outing count are saved per explorer. Finishing a journey stop saves the following place with the learning event; playing the same activity from a world or another mode does not move that cursor. The grown-up outing length offers a stopping point, not a lock. A Vision round remains one route stop and retains its own round evidence. Read the Move keeps its notation rules and records. An unfinished board is not restored: requested help and saved progress remain, but the activity starts fresh.

## Acceptance evidence map

| Criterion | Implementation | Automated evidence | Human evidence still required |
|---|---|---|---|
| AC-01 | `src/learning.ts`, `src/journey.ts`, `src/app/page.tsx` | `tests/app/learning.test.ts` (migration, profile isolation, detours, reloadable state); `tests/e2e/journey.spec.ts` | Confirm return/resume wording with learners and grown-ups. |
| AC-02 | `src/components/ExplorerPages.tsx`, `src/app/globals.css` | `tests/app/learning.test.ts` (route order/world coverage); `tests/e2e/journey.spec.ts` (map selection, responsive width) | Review map clarity/continuity on phone and tablet; capture observations/screenshots. |
| AC-03 | `src/components/MissionPlayer.tsx`, `src/components/NotationPlayer.tsx`, `src/app/page.tsx` | `tests/e2e/journey.spec.ts` (named cross-world next, keyboard/touch alternatives, swipe, scroll/control interference); existing board input coverage in `tests/e2e/movement.spec.ts` | Test gesture discoverability/comfort on physical touch devices. |
| AC-04 | `src/journey.ts`, `src/components/ExplorerPages.tsx` | `tests/app/learning.test.ts` (finite route and world sequence); `tests/e2e/journey.spec.ts` (transition and deliberate completion) | Review curriculum ordering and transition wording. |
| AC-05 | `src/learning.ts`, `src/components/MissionPlayer.tsx`, `src/components/NotationPlayer.tsx`, `src/components/GrownUps.tsx` | `tests/app/learning.test.ts` (outing length and no implicit advancement); `tests/e2e/journey.spec.ts` (Done for now / Continue anyway) | Review celebrations and stopping opportunities for supportive, non-coercive tone. |
| AC-06 | `src/learning.ts`, `src/app/page.tsx`, `src/components/MissionPlayer.tsx`, `src/components/NotationPlayer.tsx` | `tests/app/learning.test.ts`; existing `tests/e2e/foundations.spec.ts` (recommended foundation route and review), `tests/e2e/learning.spec.ts`, `tests/e2e/notation.spec.ts`, `tests/e2e/offline.spec.ts` | None claimed beyond the automated cases; unfinished board state is explicitly not resumed. |
| AC-07 | `src/app/globals.css`, `src/components/ExplorerPages.tsx`, `src/components/MissionPlayer.tsx`, `src/components/NotationPlayer.tsx` | `tests/e2e/journey.spec.ts`; existing `tests/e2e/offline.spec.ts` and keyboard cases in `tests/e2e/first-adventure.spec.ts` | Assistive-technology, physical-device, visual focus and reduced-motion review remains outstanding. |

Automated browser results do not establish age suitability, physical touch comfort, assistive-technology support or accessibility conformance. Independent human review is required before merge.
