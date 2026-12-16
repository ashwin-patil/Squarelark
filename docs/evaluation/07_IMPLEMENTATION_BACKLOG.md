# Prioritized implementation backlog

AC-09. Originating audit: [#12](https://github.com/ashwin-patil/Squarelark/issues/12). **Proposal IDs below are not GitHub issue numbers.** This PR does not implement these changes. Link future approved implementation issues to these stable IDs and keep corrections on their originating PR.

Priority: P0 = core understanding/recovery blocker; P1 = high-impact core improvement; P2 = variety/content expansion; P3 = future capability. Effort S/M/L is relative and uncertain until design approval. Dependencies describe actual prerequisites; rows in order are not automatically dependent.

## Decision: no compulsory two-mode picker

Recommend a game-led Play/Continue path with optional familiar replay, not two equal Practice/Adventure buttons. Evidence F01/F06 already shows entry/navigation burden, and F02/F07 is a teaching/mechanic issue, not a missing label. Practice remains useful after teaching. Revisit explicit modes only when a child can use the distinction to accomplish a different intention, supported by [the observation comparison](08_PARENT_OBSERVATION_GUIDE.md).

## Items

| ID / priority / effort | Problem and evidence | Proposed change / learner stage | Educational and engagement impact | Dependencies | Acceptance criteria |
|---|---|---|---|---|---|
| B01 / P0 / M | Setup precedes play, reading-dependent entry (F01, S01). | One playable invitation, local default profile, optional later personalization; stage 0. | Reduces translation burden; curiosity tied to action. Engagement hypothesis, not guaranteed gain. | None | B01-a: new storage reaches a playable task with one primary tap, no typed input. B01-b: existing profile choice/progress isolation retained. B01-c: human observes first-action comprehension without explaining labels. |
| B02 / P0 / M | First movement mixes capture, geometry, decoys (F02; knight-01). | One-concept watch/copy/discover/transfer slice; choose rook beam or equivalent after prototype; stages 0-1. | Teaches before tests; immediate causal play rather than an external prize. | None | B02-a: first copy has one actor/goal, no capture/coordinate prerequisite. B02-b: distinct unhighlighted transfer position. B02-c: tests distinguish legal/illegal outcomes; human reviews whether the rule is understood. |
| B03 / P0 / S-M | Landscape board/help below fold (F03, measurements). | Height-aware mission layout; stages 0-4. | Makes recovery reachable; reduces lost-context scrolling. | None | B03-a: full board, help and required action inside initial viewport at all four sizes. B03-b: required targets at least 44x44 CSS px or explicitly approved accessible alternative; no clipping/overflow. B03-c: keyboard focus/zoom/rotation checked; physical iPad remains human gate. |
| B04 / P0 / M | Illegal errors repeat with unchanged text and no escalation (F04, S05). | Ephemeral error-category counters, visual help invitation, contextual rule feedback; stages 0-3. | Supports learning rather than judging ability; avoids repeated unexplained rejection. | None | B04-a: three repeated invalid attempts offer visible help without changing board or score. B04-b: selecting a piece is not counted as failure. B04-c: request-based escalation can be declined; no raw-mistap mastery events. |
| B05 / P1 / M | Daily kind exposure != readiness; variant ordering unspecified (F05). | Typed prerequisites and deterministic taught-first selection; stage 0-4. | Prevents untaught concepts; less frustration without removing agency. | B02 defines teaching/transfer contract | B05-a: seeded learner never receives a required untaught concept in recommended path. B05-b: free exploration offers scaffolding rather than false mastery. B05-c: old IDs/history/content versions preserved or explicit migration; tests cover assisted success, skipped introductions and return after a break. |
| B06 / P1 / M | Six tabs and two adventure meanings (F06). | One continuation, Favorites, Keepsakes; adult records behind Grown-ups; all stages. | Lower choice load; easier return/favorite access. | None | B06-a: one primary continuation reflects saved state. B06-b: favorite reachable in two intentional actions or fewer. B06-c: all parent controls still reachable; human compares navigation alternatives. |
| B07 / P1 / M | Framing changes, action loop mostly does not (F07). | Make one game's goal causal and visually persistent: beams/light or apples/basket; stages 1-2. | Learning-through-play and agency without a new currency. | B02 | B07-a: rule-conforming action visibly changes the goal state before reward. B07-b: blocker/invalid action has an explanatory consequence. B07-c: plain-piece transfer remains correct; human tests whether theme helps rather than obscures chess. |
| B08 / P0 / M | Static answer highlighting, voice-dependent prose (F08, S06/S11). | Replayable step demonstration, silent cue, reduced-motion alternative and transfer handoff; stages 0-3. | Understand why, not just copy; supports non-readers on voice-less devices. | B02 | B08-a: lesson completable with speech unavailable and without reading instructions. B08-b: demo replay/cancel does not mutate independent mastery. B08-c: transfer is a distinct content item; reduced-motion equivalent tested. |
| B09 / P1 / M | Pawn/king/queen threat prerequisites missing; exceptions too early (F09). | Split pawn steps/capture/promotion and attack lessons before danger/forks; stages 1-4. | Removes hidden rules and overload; makes later tactics meaningful. | B05 | B09-a: danger-05/06 recommended only after relevant attacks taught. B09-b: first pawn child cue excludes en passant/half-turn-cap jargon while adult rules remain accurate. B09-c: content solver and independent rule tests remain; no silent old-history reinterpretation. |
| B10 / P1 / S-M | New badge hidden behind generic completion and adult prose (F10, S09). | Return awarded-change summary from existing transaction, show one keepsake in context; all stages. | Concrete understanding, healthy completion; not time-spent optimization. | None | B10-a: first award shown exactly once; retry/reload cannot duplicate. B10-b: assisted participation and mastery distinguished. B10-c: Rest here does not autoplay a next task; child/caregiver can identify earned object. |
| B11 / P1 / M | Mid-route exit resets board; expectations unclear (F11, S07). | Choose explicit saved-board resume or clear reset preview; all movement stages. | Preserves agency and trust when stopping. | Human chooses resume semantics | B11-a: leaving/reloading at a noninitial board has documented, tested result. B11-b: profile/content version conflicts cannot restore a wrong board. B11-c: child can leave without losing earned rewards; avoid modal friction if true resume is chosen. |
| B12 / P2 / M | Limited creative action families (F07; G03-G08). | Add one select-set painting game before freehand drawing/mazes; stages 1-3. | New play feel reinforces geometry; varied practice. | B05, B07 | B12-a: painting objective uses engine geometry and undo. B12-b: keyboard/tap equivalence, no color-only cue or speed requirement. B12-c: a distinct layout tests transfer, not memorized paint. |
| B13 / P2 / M-L | No construction/protection/pattern agency (curriculum gaps; G09/G10). | Bounded guard placement or pattern pair game; stages 3-4. | Explain relations and experiment; child authors a solution. | B05, B09 | B13-a: multiple valid solutions accepted; blockers/threat directions validated. B13-b: arrangement and matching actions typed, not fake chess moves. B13-c: human confirms intended concept, not arbitrary picture matching. |
| B14 / P3 / L | Strategic/full-game/editor/print aspirations exceed current engine (G11/G12). | Separately scope assisted legal play, puzzle editor or printable parent activity; stages 3-6. | Longer-term transfer and collaboration; high risk of distracting from basics. | B05, B09, explicit new scope approval | B14-a: choose one capability and document complete rules/validation. B14-b: no full-game claims from kingless drills. B14-c: editor rejects invalid/unsolvable input visibly; privacy/offline/versioning preserved. |

## Quick wins, moderate work, larger investments

Quick wins: height/spacing prototype for B03, clearer single continuation labeling under B06, moving badge criteria to adult view under B10, and child-copy simplification as part of B09. These still require tests/human review; changing the text alone does not teach a concept.

Moderate: B01/B02/B04/B08 as one vertical slice, then prerequisite state and navigation/reward work. Avoid building a configurable generic game framework before one game proves the need.

Larger: freehand path editing, arrangement authoring, full chess legality, personalized stories, printable systems and content pipelines. Existing four worlds are enough for evaluating the core.

Remove/defer: compulsory mode choice, competing Today/Daily starts, advanced exception prose in first lessons, child-facing evidence dashboards, extra currencies/XP, more worlds before transfer evidence, streak pressure, timed learning, large decorative castle economy and broad engine rewrite.

## Recommended milestone and dependency order

**M1: A first success without reading.** Include B01, B02, B03, B04 and B08 for one mechanic. A visibly useful result and explicit stop are essential; do not also add all twelve proposed games. B07's smallest causal goal belongs in the slice; a full story system does not.

M1 automated gate: new synthetic learner enters without typing; completes guided step; receives rule-relevant response on wrong touch; can request a visual demo without speech; completes a separate transfer item; assistance provenance and profile/reload behavior remain correct; required controls fit each viewport. Tests must cover incorrect actions, not just the successful route.

M1 human gate: caregiver reviews a short willing-child session, identifies the help provided, and records whether the child acts without translating text and can apply the rule on a different board. No minimum play duration or required completion quota. Owner approves before merge.

**M2:** B05/B06/B09/B10/B11 after M1 learning evidence. **M3:** one B12 game, then B13 if warranted. **Later:** B14 only after explicit scope approval.

## Audit acceptance map

| Criteria (AC = EVAL alias) | Durable deliverable / executed check | Current outcome |
|---|---|---|
| AC-01 | 01 inventory/discrepancies, source and screenshot links | needs-human-review |
| AC-02 | evidence manifest: 8 projects x 12 steps; tablet.spec.ts executed | pass for synthetic matrix; not a child study |
| AC-03 | 03 all 50 rows, catalog tour and consistency check | needs-human-review for pedagogy; automated coverage executed |
| AC-04 | 02 screen/action map, measured scripted first success; 06 layouts | needs-human-review; child time windows unobserved |
| AC-05 | 05; S05-S09/S12; first trophy/mastery/break observations | needs-human-review for motivation |
| AC-06 | 04 twelve complete proposals and effort/reuse | needs-human-review |
| AC-07 | 01 three weighted persona columns; calculation check | needs-human-review; 20% unverified |
| AC-08 | 02 three narratives/mode comparison; 03 progression; 06 wireframes | needs-human-review |
| AC-09 | This backlog and dependency/ID check | needs-human-review |
| AC-10 | 08 observation protocol/template | needs-human-review |
| AC-11 | 01 benchmark provenance; 04 architecture reuse | needs-human-review |
| AC-12 | Eight docs, evidence/tests, index/changelog; final revision results in PR | needs-human-review until final evidence and owner decision |

Agent self-review is not independent proof. Do not check off human acceptance boxes on the owner's behalf.
