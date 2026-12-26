# Human review: local Squarelark MVP

Origin: [evaluation issue #12](https://github.com/ashwin-patil/Squarelark/issues/12) and [draft PR #13](https://github.com/ashwin-patil/Squarelark/pull/13). This is a review plan, **not completed human evidence**. It extends AC-01 through AC-12 (the existing EVAL aliases); it does not authorize implementation.

**Start here:** prepare an isolated local preview, do the adult walkthrough, then invite a willing child for a short observation. Record what actually happened before deciding which proposals to implement. Do not make a child complete the adult test list.

The app currently has Today, Daily adventure and Explore worlds, not implemented Practice/Adventure modes. The proposed Play/Continue journey, visual teaching sequence and new games are designs to review on paper, not controls to find in this build.

## 1. Prepare the version and a safe review environment (adult, about 10 minutes)

- [x] Open the repository worktree for PR #13. Do not switch another session's checkout or overwrite uncommitted work.
- [x] In PowerShell, from that repository root, record:

```powershell
git branch --show-current
git rev-parse HEAD
git status --short
node --version
python --version
```

The original completed evaluation was verified at `d1f282514659d68a94baf6b3a97ee6192f3d737e`; its historical screenshots describe unchanged application/content revision `70dd2bacd7e3a2dcca2a2d34286d9260a7b25e90`. **Use the actual current full SHA in your review**, not either value copied blindly. If there are local changes, record the patch/diff as well; do not describe the working tree as the pristine commit.

- [x] Use Node 22.12+ and Python 3.12+. If dependencies are missing, follow [local setup](../../README.md#-run-locally); do not change dependency versions just for review.
- [x] Build the local production version. Stop if the build fails:

```powershell
npm run build
```

- [x] After a successful build, start the existing loopback-only preview on a separate review port:

```powershell
python scripts\serve.py 3150 --directory out
```

- [x] Open **http://127.0.0.1:3150**. Keep this terminal open; Ctrl+C stops only this preview. If port 3150 is occupied, choose a free port and record the actual URL; do not terminate an unknown process. Automated suites use 3140, not this review port.
- [x] Use a **new, persistent browser profile** dedicated to this review, with only synthetic explorers. Do not use a child's existing browser storage, restore a real family backup, or clear all browser data. Private/incognito windows are unsuitable for return/offline persistence claims.
- [x] Record browser version, OS, actual URL, device, viewport and zoom. Keep the same origin: `localhost`, `127.0.0.1`, different ports and different browser profiles do not share progress.
- [x] On a reused review origin, close all Squarelark tabs/installed windows after rebuilding and reopen to allow a waiting worker to activate. If the version still looks stale, clear only this disposable review origin's service worker/cache/storage after preserving any needed synthetic evidence. Never clear real learner data to fix a preview.

Do not rebuild while someone is reviewing that output: it can mix revisions with cached pages. The app does not show a commit SHA in its UI; a successful build, isolated origin and recorded checkout are the version trail.

**Physical iPad prerequisite:** `127.0.0.1` on the iPad is the iPad, not this computer. The supplied server intentionally does not accept LAN clients. Use a separately approved private-device access setup before that phase; do not open public tunnels, change firewall rules or deploy as part of this checklist. Remote-device PWA/offline checks need an appropriate trusted HTTPS origin; plain LAN HTTP is not equivalent to loopback. Until available, label physical-device checks **blocked**, not passed by desktop resizing. See [device review](../PWA_AND_DEVICE_REVIEW.md).

## 2. Open a blank results record

Copy the template in section 10 into private notes before testing. All checks start **not run**. Use these result words:

| Result | Meaning |
|---|---|
| Pass / fail | A specific functional expectation was actually checked. State the expectation. |
| Reproduced / not reproduced | The audit's current finding did / did not appear under the recorded conditions. |
| Observed / not observed | A human behavior occurred / did not occur in this opportunity; neither proves a general learning claim. |
| Blocked / not run | Missing device, access, participant, time or prerequisite; give the reason. |

Reproducing a usability weakness supports the audit; it is **not a product-quality pass**. B01-B14 acceptance criteria describe future changes, not promises made by this unchanged MVP. Record proposed changes as approve, revise or defer, never as implemented.

## 3. Walk the first trail and recovery (adult, about 10-15 minutes)

Use the fresh browser profile at its normal zoom. Keep coordinates/solutions below out of the child's observation session.

| Check | Exact action | What to check and save | Trace |
|---|---|---|---|
| H01 Entry | Leave Nickname blank, keep the default buddy, select **Create explorer**, then **Start adventure** in Today. | Capture the initial screen; count deliberate choices/taps before a task. Note which labels require reading. Blank nickname should not block creation. This checks entry structure, not whether a child understands it. | S01; F-01; B01; AC-04 |
| H02 First concept | On **Meet the knight**, choose Knight, Continue, select highlighted d4 in **Find a square**, then Continue to **The hungry knight**. | Note what was actually taught before movement: piece identity and a square versus knight geometry, capture and two-tap input. Capture the initial knight board before assistance. | S02; F-02; B02; AC-03/04 |
| H03 Repeated wrong move | On that untouched knight board, select d4, then tap f4 three times. This is an adult-only deliberate error. | Check whether the board stays unchanged, what feedback appears, and whether help escalates. The audit predicts the same rejection text without automatic destination guidance. Illegal taps alone should not create new journal practice entries. Record rather than fix the behavior. | S05; F-04; B04; AC-05 |
| H04 Requested assistance | Select **Get a hint**, then **Show me**; observe before tapping e6. | Compare text, square/path highlighting and any movement. Does it explain a rule or expose an answer? Complete d4 -> e6 (reselect d4 if needed). In Today Parent summary / Practice journal, verify the completion says demonstration, not independent. | S06; F-08; B08; AC-05 |
| H05 First reward | On first knight completion inspect **Your first knight trophy!**, return with **Back to Today**, then open **Treasure room**. | Capture trophy and castle/pennant. Note whether the earned change is visible, connected to the action and accompanied by a clear stopping opportunity. Do not infer child understanding from the adult reading the explanation. | S09; F-10; B10; AC-05 |

## 4. Review navigation, returning and parent controls (adult, about 15 minutes)

| Check | Exact action | What to check and save | Trace |
|---|---|---|---|
| H06 Navigation | Visit Today, Daily adventure, Explore worlds, Treasure room, Practice journal and Grown-ups. Return to a favorite activity without a direct URL. | Write one purpose for each screen; count choices and reading. Explain how Today differs from Daily adventure. Note whether the same distinction would be apparent without adult translation. | S10; F-06; B06; AC-04 |
| H07 Partial route | **Explore worlds -> Castle Trails -> Around the garden wall** (`rook-01`). Move a1 -> d1; note "1 of 3" moves and one remaining goal. Choose **Back to worlds**, reopen it. | Audit predicts initial a1 position, zero moves and two goals again. Check rewards/history were not erased. Record this as board-reset semantics, not automatically data loss. Decide whether future B11 should truly resume or clearly disclose restart. | S07; F-11; B11; AC-05 |
| H08 Saved outing | Open Daily adventure, start it, complete one stop and Continue. Leave from the next stop with **Back to daily adventure**; record the next mission and stop counter. Close/reopen the browser at the same origin/profile. | Verify active explorer, saved daily stop and earned rewards persist. Returning to Today is not evidence that the outing disappeared: reopen Daily adventure. Separate cursor retention from exact in-board retention. | S04; B11; AC-02/05 |
| H09 Familiar learner | Use **Switch profile** to create a second synthetic explorer. Open **Grown-ups**, set and confirm a disposable PIN, save the code privately and confirm it was saved (or unlock with the existing test PIN). Check **Rook Treasure Hunt** under familiar topics and **Save familiar topics**. Open a rook mission. | The introduction can be revisited rather than forced; no badge/completion should be granted merely by marking familiarity. Record mission titles/prerequisites in the recommended Daily adventure, without assuming its hash ordering is identical for every profile. | S03; F-05; B05; AC-03 |
| H10 Parent support | In that synthetic explorer's settings, choose 5 activities; Pause play. Try Today, journal and castle. Unlock settings again and Resume play. Switch back to the first explorer. | Paused play should block starting tasks but keep records accessible. Length changes apply to the next new outing, not an existing one. Verify each explorer retains its own progress. Check the caregiver understands the PIN is not a privacy lock. Never capture PIN or recovery screens. | S12; AC-01/05/10 |
| H11 Mastery visibility | In the second explorer, use **Foundation garden** to complete **Meet the knight**, **Meet the rook** and **Meet the bishop** independently, without hints/demos. Reload, then independently complete one of them again. Open Treasure room -> **See evidence for Piece spotter**. | Confirm the journal has three distinct qualifying activities over at least two sessions. If not, stop and inspect the entries rather than inventing eligibility. Compare the final mission completion screen with the badge/window change and evidence. Participation and assisted work must not be mislabeled mastery. | S09; F-10; B10; AC-05 |

Backup controls need an adult comprehension check: can the reviewer explain that restore replaces **all** explorers and there is no automatic sync? Download only a synthetic backup if needed. Destructive restore/reset/delete tests are optional extended device review, only in disposable storage, never required on a child's profile. Follow the [play guide](../PLAY_GUIDE.md#-keep-progress-safe).

## 5. Check educational coverage and the issues behind the game proposals (adult)

Review all 50 rows in [03 Curriculum](03_CURRICULUM_AUDIT.md). For each row, record `M-<mission ID>`, agree/revise/not reviewed, and the prerequisite or difficulty correction. Use the existing stage 0-6 definitions; do not rate every task "beginner" just because it is short.

Then spot-check at least these **in the local player**. These samples do not substitute for the 50-row document review or claim 50 human-played missions. The historical automated tour already completed all 50.

| World | Activities to open | Question to resolve |
|---|---|---|
| Foundation garden | Meet the knight; Find a square; Two clues together (`square-05`) | Recognition, coordinates and exact-set selection: does the activity teach the prerequisite, or merely ask for it? |
| Knight Forest | The hungry knight; Two forest snacks (`knight-07`) | How do one jump, capture, planning and multiple goals differ in actual demand? |
| Castle Trails | Around the garden wall; The diagonal path (`bishop-01`) | Are blockers and path/turn choices understandable? Does changing the piece feel like a different game or the same exercise loop? |
| Detective Kingdom | Pawn lookout (`danger-05`); Two kinds of lookout (`danger-06`); Two towers at once (`fork-01`); First to the far bank (`pawn-01`) | Are pawn/king/queen attacks, two future threats, turns and promotion already taught? Note advanced wording such as en passant. |

For each sampled mission, try an incorrect choice, request help, and complete or deliberately leave. Record visible pieces, simultaneous concepts, decisions, reading, assistance and whether the rule caused an interesting game consequence. Use F-02/F-05/F-07/F-08/F-09 and B02/B05/B07/B08/B09. "I found it fun" is adult taste, not evidence of child enjoyment.

Allow a separate 30-60 minute adult desk-review block; stop/resume as needed. Resolve uncertain chess-rule judgments with a knowledgeable human rather than forcing agreement with the audit.

## 6. Check tablet layout, input, speech and offline behavior (adult)

**H12 - Layout:** in browser responsive tools use 100% page zoom and each CSS viewport below. At scroll position zero, capture a viewport screenshot (not just full-page) of entry, first knight board before/after help, pawn board, daily completion, castle and Grown-ups. Check full-board visibility, help/Continue reachability, overlapping controls and horizontal scrolling. Record device pixel ratio separately from CSS dimensions.

| CSS viewport | Entry / board / help / reward checked | Initial board and help fully visible? | Evidence / result |
|---|---|---|---|
| 768 x 1024 | Not run | | |
| 1024 x 768 | Not run | | |
| 820 x 1180 | Not run | | |
| 1180 x 820 | Not run | | |

F-03 predicts below-fold board/help in landscape; do not scroll before recording its position. Try rotation mid-mission, browser zoom at 200%, keyboard Tab/arrow/Enter operation and visible focus. Record obscured controls and any state change separately. The B03 proposed 44 x 44 CSS-pixel minimum is a future acceptance target to inspect, not a claim that every current control meets it. Responsive-tool touch emulation is not a physical touch test.

**H13 - Real device and narration:** on the approved physical tablet route, note device/OS/browser and repeat portrait/landscape interaction with a finger. Tap **Listen** on a piece and pawn activity; listen for intelligibility, pacing, volume and whether leaving the activity stops speech. Record voice availability and the displayed fallback if unavailable. Muting sound checks silent use, **not** the missing-voice branch. If you cannot produce that branch safely, retain it as automation-only. Check VoiceOver or your chosen real assistive technology separately, or mark not run. Trace: F-03/F-08, B03/B08, AC-02/04/05.

**H14 - Offline:** in the disposable production browser profile, wait for **Ready for offline play**, note a saved explorer, then use that tab's developer-tools Network Offline setting and reload. Try a mission; return Network to Online afterward. Record reload, saved progress, activity and speech results separately. Do not disconnect a shared computer's network to perform this check. On a personally controlled physical tablet, offline/install testing is a separate consenting adult action; installed and ordinary browser behavior must be identified separately. Failed readiness means offline review is blocked, not passed because registration exists. This does not test storage eviction or a future schema migration.

## 7. Observe a real first session (caregiver and willing child)

**H15 - First session:** use [08 Parent observation guide](08_PARENT_OBSERVATION_GUIDE.md), including its consent, help and stop rules. Offer about 5-10 minutes, never a completion quota. Keep the adult test answers and F/B labels out of the child's experience.

Use a fresh synthetic explorer for the child, separate from the adult route. If consented, observe two different starting conditions across suitable participants: no prior chess knowledge and familiar with movements. **Do not relabel an experienced child as zero-knowledge or make one child repeat onboarding as if it were their first exposure.** Mark unavailable perspectives unobserved.

1. Invite: "Show me what you would like to try." Observe the first 30 seconds; do not read every label automatically.
2. Let the app guide entry and the first task. At roughly two minutes, note the first meaningful action, any success and help already provided. Timing describes the product interaction, not the child's ability.
3. If comfortable, continue through the first move. Ask "What do you notice?" rather than teaching the answer. Never manufacture three wrong moves for a child.
4. When help is wanted, provide it promptly. Note whether assistance was reading, locating a control, explaining a rule, pointing to an answer or performing the action.
5. At roughly five minutes or sooner if appropriate, offer a break. If a reward appears, ask "What changed?" Accept pointing/actions, not just verbal explanations.
6. Only if the child wants another activity, try a different layout and note whether the rule transfers without an answer cue. If the current content jumps too far in difficulty, record the missing bridge; do not force the next task.

Record independent action, exact help and signs of confusion/enjoyment with context. Stop immediately for distress, self-blame or desire to stop. "Stopped happily" can be a successful session. No recordings by default; keep identifying details, faces, voices and raw child records out of GitHub. Publish only a non-identifying product summary.

Trace: S02/S05/S06/S09/S11/S12; AC-04/05/07/10. Real observation may support or contradict the audit; no single session proves effectiveness for all children.

## 8. Observe a voluntary return and short-session ending

**H16 - Return:** preserve that browser profile/origin. On a later willing visit, ask the learner to find where they left off or choose a favorite. After an optional multi-day gap, compare saved outing/rewards and note any pressure to catch up. Do not change the operating-system clock or tell the child to play daily for the test. The existing eight-day browser-clock simulation is technical evidence, not a real longitudinal observation.

**H17 - Finish together:** if willing, try a short daily outing with a caregiver, then let the child choose to stop. Note whether the end is clear, whether rewards mean anything to the child and whether the parent needs to translate most screens. No endless-next loop or forced replay should be introduced by the reviewer.

Use the one-week template in 08 as optional opportunities, not seven required sessions. Record return after a gap as pending if it has not occurred. Separate "parent offered a session" from "child voluntarily asked to return." Trace: S04/S08/S09/S10/S12; F-06/F-10/F-11; AC-05/07/10.

## 9. Review findings, proposed scope and human approval

### Issues to check, in order

These are finding/backlog IDs, **not additional GitHub issues**. Findings are written F-01 in the main report and F01 in some supporting tables; they refer to the same stable finding.

| Priority / finding | Human review evidence | Proposed response to approve, revise or defer |
|---|---|---|
| P0 F-01: reading/setup before play | H01, H15 | B01: one playable invitation, optional later personalization. |
| P0 F-02: untaught first movement | H02, curriculum review, H15 | B02: one-concept watch/copy/discover/transfer slice. |
| P0 F-03: landscape board/help below fold | H12-H13 | B03: height-aware layout and reachable controls. |
| P0 F-04: repeated errors do not escalate support | H03-H04, naturally occurring H15 errors | B04: contextual, opt-in visual assistance. |
| P0 F-08: answer cue instead of teaching; text fallback | H04, H13, H15 | B08: replayable silent-capable demonstration plus transfer. |
| P1 F-05: exposure is not readiness | H09, 50-row curriculum review | B05: explicit prerequisites and taught-first recommendations. |
| P1 F-06: six tabs / Today versus Daily | H06, H16-H17 | B06: one continuation plus optional replay and keepsakes. |
| P1 F-07: similar exercise loops under themes | Section 5, H15-H17 | B07: a rule-conforming action visibly changes the game goal. Small causal slice can accompany B02; defer a large story system. |
| P1 F-09: untaught threats/pawn rules | Section 5 | B09: split and reorder prerequisite lessons. |
| P1 F-10: reward meaning/visibility | H05, H11, H15-H17 | B10: show one earned change; keep mastery evidence for adults. |
| P1 F-11: exact board resets on leaving | H07-H08, H16 | B11: choose true resume or explicit restart expectations. |
| P2/P3 expansion, not current bug fixes | Review G01-G12 in 04 | B12/B13: creative interactions after foundations; B14: separately scoped future capabilities. |

**H18 - Owner/coach desk review:** use this acceptance checklist. Fill a decision and evidence reference for every row, including blocked/unobserved parts. Reading a document is not approval of all its claims.

| Criteria | Documents / human decision needed | Decision / evidence |
|---|---|---|
| AC-01 | 01: confirm shipped inventory and F-01 through F-11; correct inaccurate findings. | Pending |
| AC-02 | 01 + evidence: inspect automated matrix/limits; compare H12-H14 without calling emulation a physical-device pass. | Pending |
| AC-03 | 03: review all 50 rows, stage/prerequisite judgments and corrections; distinguish paper review from played samples. | Pending |
| AC-04 | 02 + 06: agree/revise screen purpose, cognitive load, independence and first-session hypotheses using H01/H06/H15. | Pending |
| AC-05 | 05: evaluate help, reward meaning, return and healthy stopping from H03-H11/H16-H17. | Pending |
| AC-06 | 04: judge at least ten proposals for chess relevance, age fit, reuse and effort; no blanket implementation approval. | Pending |
| AC-07 | 01: inspect all three persona scores; keep fun/voluntary motivation unverified without corresponding observations. | Pending |
| AC-08 | 02/03/06: approve/revise zero-knowledge sequence, three example experiences and navigation direction. | Pending |
| AC-09 | 07: prioritize blockers and dependencies; decide a bounded next milestone rather than all proposals. | Pending |
| AC-10 | 08 + this checklist: caregiver approves safe protocol; note which observations actually occurred. | Pending |
| AC-11 | 01/04: review architecture feasibility and benchmark provenance; public pages are not firsthand app trials. | Pending |
| AC-12 | Verify eight original docs plus this review checklist, index/changelog and latest revision-bound results on PR #13. | Pending |

**Mode decision:** compare the current experience with the two proposed paper navigation alternatives in 02/08: one Play/Continue plus favorites versus separate Practice/Adventure choices. Decide approve unified path / request a bounded two-mode prototype / defer pending observations. These are not existing local modes. A parent preferring two labels is not proof that the child understands them.

**Next-milestone decision:** the proposal is **A first success without reading**: B01/B02/B03/B04/B08 with one small causal game goal, not all twelve games. Record scope approval separately from evaluation-PR approval and from educational-effectiveness claims.

### Where to put issues and decisions

- Correct evaluation text/tooling/evidence on **PR #13**, linked to **issue #12**. Use the existing H/F/B/AC IDs; do not create a duplicate evaluation issue or PR.
- For a confirmed current-product defect or approved redesign, record the repro and proposed B item on #12 for triage. The owner chooses a separately bounded implementation issue before application changes begin; no new issue is automatically authorized by this checklist.
- If an observation concerns safety/privacy/data loss, stop that test on real data and escalate to the owner rather than continuing for a screenshot.
- The owner records accept / request changes / accept audit with explicitly deferred observations. Accepting an honest audit does not mean unresolved product weaknesses are fixed or unobserved child outcomes are passed.
- Before merge, inspect current Verify and PR Policy runs for the actual head SHA and record a human review. Keep PR #13 draft until ready. No agent checks human approval boxes.

## 10. Copyable result and sign-off templates

Keep raw observations private. Attach a sanitized adult/product summary to #12 or the PR review; do not upload browser profiles, learner backups, personal child details or recordings.

```text
Review ID:
Full tested commit SHA:
Working tree: clean / changes described and diff attached
Build command, exit result and time:
Origin URL / browser profile label:
Device / OS / browser version:
CSS viewport / zoom / pixel ratio / orientation:
Reviewer role: owner / caregiver / chess reviewer
Perspective: adult walkthrough / zero-knowledge observation / movement-familiar observation

Check H__ or M-<mission ID>:
Scenario S__ / finding F-__ / backlog B__ / criterion AC-__:
Mission ID and title:
Starting state / previous assistance:
Exact steps:
Functional expectation OR audit prediction:
Actual visible result (separate from interpretation):
Result: pass / fail / reproduced / not reproduced / observed / not observed / blocked / not run
Assistance actually provided:
Sanitized screenshot/note reference:
Product impact and proposed priority:
Next action / owner:
```

Use `HR-H12-1024x768-before-help.png`-style filenames for synthetic-state screenshots. Include viewport-only evidence for fold problems. For child findings use non-identifying summaries; keep raw session context privately, not in this file.

```text
Human review summary for #12 / PR #13
Reviewed SHA:
H01-H18: completed IDs / blocked IDs with reasons
Curriculum rows reviewed: __ / 50; local-player samples: mission IDs
F-01 through F-11: reproduced / not reproduced / disputed / not checked, each with evidence
AC-01 through AC-12: accept / revise / deferred, each with evidence and limitations
Physical iPad / speech / assistive technology: actual coverage and remaining gaps
Real-child and return observations: completed / deferred; no identifying details
Mode decision and rationale:
Next milestone: approved bounded scope / changes requested / not approved
Evaluation PR: approve / request changes / remain draft
Latest Verify and PR Policy: head SHA, run links and observed results
Human reviewer and decision date:
```

Human review is finished when every planned item has a recorded result or explicit deferral, discrepancies have an owner, and the owner records the decision. Deferred device/learner checks remain unverified. Any new commit requires fresh automated evidence; relevant human checks also need reconsideration when the behavior or materials they assessed change.
