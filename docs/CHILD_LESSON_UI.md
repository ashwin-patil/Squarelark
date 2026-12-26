# Child lesson UI

[Read the Move](../src/components/NotationPlayer.tsx) is the reference surface for [SQ-05](https://github.com/ashwin-patil/Squarelark/issues/22). The [building blocks](../src/components/ChildLesson.tsx) use the existing palette, focus rules, board and local meadow SVG. They do not own navigation, game state, audio or saved progress.

| Building block | Usage |
|---|---|
| `LessonAction` | Use one per decision, with a specific visible verb or destination. Keep stopping or exploring secondary. It is a native button with a minimum 44 CSS px target and the shared focus ring. |
| `LessonPrompt`, `LessonProgress` | Say the next action in a short heading and one instruction. Give position and total in words; name the unit (the reference uses examples within a topic). Optional notation stays visible as text. |
| `LessonFeedback` | Keep this polite live region mounted before changes. A retry explains what happened in words and is separate from the transient board overlay. For a failed write use `LessonSaveRetry`: announce the unsaved state, retain the action and provide an explicit retry. |
| `LessonSuccess` | Say what was completed without implying a durable save in temporary play. Move focus to its heading after success; put the next action first in its action row. Keep stop and replay intentional. |
| `LessonCompanion` | The meadow illustration and badges are decorative. Repeat their meaning in visible feedback so hiding the art on phones, turning off sound, or ignoring color does not hide a state. |

| Existing effect used in the reference | Reduced-motion / silent equivalent |
|---|---|
| Primary button shifts on press | Static button, browser focus ring and same action label. |
| Piece glide, hop, drop settle and capture fade | Piece appears at its destination and the board reports the resulting position; the same move prompt or success result follows. |
| Illegal return, shake and rule-cue pop | Static dashed path, cross and rule cue, plus persistent **Try again** text that outlasts the board overlay. |
| Help pulse after repeated misses | Static emphasized button with the same **Get a hint** or **Show me** label. |
| Optional Listen | The move, prompts, retries and success never depend on speech. A swipe shortcut does not replace the labeled next button. |

## SQ-05 review evidence

| Criterion | Evidence |
|---|---|
| AC-01 | [Notation Playwright specs](../tests/e2e/notation.spec.ts) exercise 320/390 px phones and portrait/landscape tablets; they check viewport reachability, a 44×44 CSS px primary action, visible keyboard focus, and contrast for the prompt, retry and action. The existing tablet cases also check the initial controls and board at scroll zero. |
| AC-02 | The same specs repeat a rejected touch move and a successful keyboard move without speech in both motion modes, check the text after the transient marker, and exercise drag cancellation, immediate exit/re-entry and recovery from a failed save. |
| AC-03 | Pending human review. Compare the normal and reduced-motion versions of the same lesson, with the screen at 320 or 390 px and on portrait/landscape tablets. Review prompt/retry reading load, contrast, the one clear action after success and consistent text across modes; review the paired `child-lesson-success-*.png` and `child-lesson-retry-*.png` attachments in the PR's Verify run alongside live interactions. Record which devices, input and assistive technologies were actually observed and any obstacles. |

Playwright uses emulated touch-enabled Chromium and WebKit viewports. It does not establish physical-device behavior, screen-reader announcement quality or suitability for emerging readers.

## SQ-10 move feedback

The [move result](../src/components/MoveFeedback.tsx) shows what happened: the piece a child found, the end of a path or move, a capture, or the squares they marked. The local picture is decorative; the text stays visible, and **Listen** reads the result or a retry cue on request. With reduced motion the same picture appears without animation. A success does not depend on audio, animation, or points.

The players show the result only after the current attempt is accepted. A failed write keeps the same action available to retry; in Vision it also leaves the marker off the board. New trophy, pennant and mastery badge labels compare the same explorer immediately before and after the accepted save; repeats, other explorers, and temporary play cannot announce a new keepsake. Each success heading describes the result and the same new award labels that **Listen** reads. The result does not advance the lesson. Use the named **Next** or deliberate swipe in the success area, or choose **Done for now**.

When two legal notation moves reach the same square, the retry points back to the file, rank, or square that names the starting piece. **Listen** reads the record question when it first appears. An accepted hint or demonstration before or after the move replaces the prior cue and **Listen** reads the displayed help. A failed help write leaves the previous cue in place without revealing new help.

The initial **Listen** cue includes the visible mission introduction or the first-move notation topic, without recording help. A reopened guided notation example still reads the topic if its previous attempt was saved as demonstrated. Guided and unguided knight traces both explain once that the ribbon is one jump, not extra moves. The retry stays about the actual move: an attacked landing square in king-safety play (not on an empty movement board), the piece letter, castling versus an ordinary move, the castle side, or the promotion choice. Quiet and capture promotion results both name the new piece. Cancelling a started drawing clears the ribbon and leaves **Check path** disabled until a new path is entered.

| [SQ-10](https://github.com/ashwin-patil/Squarelark/issues/32) | Evidence and review |
|---|---|
| AC-01 | [Feedback scenarios](../tests/e2e/move-feedback.spec.ts) cover recognition, board moves and captures, Vision and notation, including help, restart, failed writes, replay, stale-tab recovery, temporary play and badge credit. [Notation-specific scenarios](../tests/e2e/notation-feedback.spec.ts) cover file, rank and starting-square retries. [Focused unit cases](../tests/app/move-feedback.test.ts) exercise move descriptions and award differences. |
| AC-02 | The same browser scenarios cover a double activation, cancelled drawing, scroll versus swipe, a world boundary, an outing break, immediate exit from a result, and keyboard, silent and reduced-motion play. The notation-specific scenarios compare displayed and spoken help, including a failed help write and interruption on board input. Existing [movement scenarios](../tests/e2e/movement.spec.ts) cover companion interruption and [journey scenarios](../tests/e2e/journey.spec.ts) cover deliberate continuation. |
| AC-03 | Pending human review. On a phone and tablet, use the `piece-rule-retry`, `knight-result-and-new-keepsake`, and `notation-result` screenshots from the tested revision as a reference. Observe whether a child can see what changed, hear or read why, retry without shame and stop without losing credit. Record the devices and input or assistive technology actually observed. Emulation is not a substitute for that review. |

For the [follow-up](https://github.com/ashwin-patil/Squarelark/issues/61), AC-01 uses the same focused [units](../tests/app/move-feedback.test.ts), [mission](../tests/e2e/move-feedback.spec.ts), and [notation](../tests/e2e/notation-feedback.spec.ts) cases for retry copy, speech, awards, promotion and Vision save acceptance. AC-02 requires the started-drawing cancellation and deliberate completion case in both configured browsers. For AC-03, also inspect `king-safety-retry`, `capture-promotion-and-badge`, and `cancelled-drawing` from the tested revision; record the reviewer, revision, and decision separately from the browser results.

### SQ-37: Listen as soon as the cue changes

In **Read the Move**, choose **Listen** as soon as a promotion result, hint or demonstration appears. The new words should keep playing until they finish or you interrupt them. **Stop audio**, another board action, restarting or leaving still stops narration. Without a local English voice, the words remain on screen.

For [SQ-37](https://github.com/ashwin-patil/Squarelark/issues/94), [notation feedback](../tests/e2e/notation-feedback.spec.ts) records the activation and every speech call in `notation-speech-order.json` (AC-01). The last call before Stop must be the displayed guidance or the Queen result with its earned rewards. The same scenarios and [companion tests](../tests/e2e/movement.spec.ts) cover touch, keyboard, missing voice, interruptions, replay, save retry and exit (AC-02). For AC-03, record independent diagnosis review and any physical-device check on the PR with reviewer role, revision, device/browser, local voice and result or pending status. The spy cannot establish audible playback.

## Submitted board answers

[Board](../src/components/board/Board.tsx) takes an explicit [answer](../src/moveFeedback.ts) from the player after the attempt is accepted. A locked board, selection, hint or available move is not a grade. An incomplete set gets one cross beside the submission, not crosses on potentially correct choices or checks revealing a partial solution. A correct set gets checks on the submitted squares. The top-right corner replaces the trace number on the graded square; the center, file and rank corners stay available. [BoardOverlay](../src/components/board/BoardOverlay.tsx) draws only the attempted route for a path error. A rule warning uses an exclamation mark, not the wrong-answer cross.

Answers without an evaluated board location keep their text and lesson result instead of marking an unrelated square: piece and verdict buttons, notation follow-up questions, Pattern Twins, strategy plans, Treasure Traders, passes, no-move answers and lines ending with a computer reply. Free exploration, League and full games have no answer badges. No new result is stored.

| [#117](https://github.com/ashwin-patil/Squarelark/issues/117) | Synthetic evidence and review |
|---|---|
| AC-01 | [Trace styles](../src/app/globals.css), [movement](../tests/e2e/movement.spec.ts) and [fluency](../tests/e2e/movement-fluency.spec.ts): compare straight, diagonal and knight guides, replays and ink on phone Chromium and tablet WebKit. The flippable copy boards cover both orientations, reduced motion and increased contrast; forced colors are exercised on Chromium. Legacy pattern lessons are White-facing only. |
| AC-02 | [Evaluator cases](../tests/app/move-feedback.test.ts), [board input](../tests/e2e/board-input.spec.ts), [fluency](../tests/e2e/movement-fluency.spec.ts), [Vision Lab](../tests/e2e/vision-lab.spec.ts) and [defense](../tests/e2e/defense.spec.ts): compare single and set submissions, incomplete ribbons, two real jumps, illegal input and a legal miss. |
| AC-03 | [Save retry, focus and Next](../tests/e2e/move-feedback.spec.ts), [profile re-entry](../tests/e2e/foundations.spec.ts), [promotion and reply](../tests/e2e/endgame.spec.ts) and [opening replay](../tests/e2e/opening-academy.spec.ts): no final mark while waiting for a save, choosing or changing turns. |
| AC-04 | Independent review pending. Compare the same synthetic activities before and after on each device, including `incomplete-knight-route`, `completed-knight-route`, `notation-rule-retry`, `notation-result`, and the flipped copy boards. Check partial sets, rule warnings, keyboard focus, clues, coordinates, pieces and the transition between moves. Record revisions, device, input, reviewer and decision on the PR. |

The guide diagrams in `docs/images` do not depict these board overlays. [First Trip](media/first-trip.md#capture-sources) uses the board feedback from `14ce4ba`: compare the pawn trace at 0:15 with the result at 0:18, and the neutral b4 selection at 0:27 with the checked answer at 0:29. The [matched board crops](https://github.com/ashwin-patil/Squarelark/pull/127#issuecomment-7903760247) and [full-page examples](https://github.com/ashwin-patil/Squarelark/pull/127#issuecomment-7903553623) compare `343ed01` with `7c6a52f`, not later revisions. Archived evaluation captures are unchanged.

## SQ-29 responsive lessons and results

On entry, a piece lesson describes the shape before the choices and leaves the full introduction, companion rules, **Listen**, hint and retry available. On a short landscape screen, a tracing board sits beside its prompt and **Check path**; long labels like **Back to Practice Playground** can wrap without crowding **Listen**. At narrow widths the lesson stacks. When height is tight, the board keeps a usable size where width allows and the page scrolls to the controls; there is no fixed height or zoom restriction on the content.

After a saved success, focus moves to the result heading and the browser brings the start of the result into view. The primary action and **Done for now** are grouped, with any earned rewards on the same result. Continue, replay, stop and sticker dismissal are separate choices.

| [SQ-29](https://github.com/ashwin-patil/Squarelark/issues/84) | Evidence and review |
|---|---|
| AC-01 | The [responsive lesson specs](../tests/e2e/responsive-lessons.spec.ts) start with a fresh explorer and measure all six choices before scrolling. They check that the shape clue precedes the choices visually and in reading order, and check rules, the narration control and a retry. |
| AC-02 | The specs play the 40-stop piece-first journey through all 43 results, including the four Vision markers, world transitions and final replay/stop. The tests check rectangles after result focus and before acting, and capture the first result and its earned stars. |
| AC-03 | The specs measure the first board, frame, pawn and **Check path** at six CSS viewport sizes in Chromium and WebKit. Review regressions check the Practice Back and Listen bounds at 673×500 and playable trace cells of at least 32 CSS pixels at 667×375 and 568×320. At both short sizes, they complete the trace from the focused heading using Tab and arrows, or by scrolling and tapping, under both motion preferences. Compare the viewport captures with the [pre-fix screenshots](https://github.com/ashwin-patil/Squarelark/issues/46#issuecomment-7860696809). Emulation does not establish physical-device or pinch-zoom behavior. |
| AC-04 | Pending caregiver review. On a physical phone in portrait and landscape, have an explorer enter, play, continue and stop without prompting. Check legibility and zoom, and record the reviewer role, tested revision and decision. |

### Vision practice keyboard entry

Starting a round normally focuses the lesson heading. If you have already moved into the new lesson, [page entry](../src/app/page.tsx) leaves focus and scroll alone. On a White-facing board, pressing Right once from a8 moves to b8; Left returns to a8.

| [#145](https://github.com/ashwin-patil/Squarelark/issues/145) | Evidence and review |
|---|---|
| AC-01 | The [first Vision arrow test](../tests/e2e/rewards.spec.ts) enters a8 once when the board appears. The `Vision entry` attachment records focus and keydown targets and whether b8 stayed active across paint, before Left. Compare the baseline and fixed sequences on the PR. |
| AC-02 | [Foundation tests](../tests/e2e/foundations.spec.ts) check ordinary heading focus, touch and flipped keyboard input. The [Profile theme tests](../tests/e2e/rewards.spec.ts) check visible focus, contrast, coordinates and hints in Meadow, Lake and Orchard with both board orientations. |
| AC-03 | Independent review pending. Start a round with a keyboard and listen for the heading with assistive technology. Enter the board immediately, move right and left, and check that the focus outline and announced square agree without an unexpected return to the heading. Record revision, device, OS, browser, assistive technology, input, limitations and decision on the PR separately from emulation. |

### Checking a drawn ribbon

Lift your finger after drawing the knight's L from d4 through f4 to f5, then tap **Check path** once. The ribbon represents one guided jump, not four moves. A stationary tap that starts and ends on the enabled button submits on touch release and cancels the browser's follow-up click. Mouse, keyboard and assistive clicks still use the native button. The board's capture and stray-click handling are unchanged.

| [#142](https://github.com/ashwin-patil/Squarelark/issues/142) | Evidence and review |
|---|---|
| AC-01 | [CheckPathButton](../src/components/MissionPlayer.tsx) and the [movement tests](../tests/e2e/movement.spec.ts): at 768×1024 and 1180×820 compare the normal single tap with one where the browser's compatibility click is suppressed. See `ribbon input` for release and tap timestamps. Both must show **Nicely explored!** and save exactly one solved, demonstrated `move-knight-01` attempt. |
| AC-02 | The same tests cover tablet controls, square taps, drawing, stray clicks, clearing and invalid ribbons. Chromium uses a touch stroke and also tests sliding off the button. WebKit uses mouse drawing then a touch tap. The [short trace cases](../tests/e2e/responsive-lessons.spec.ts) cover touch and keyboard with both motion preferences. |
| AC-03 | Independent physical-device review pending. Repeat the knight stroke and immediate single tap in portrait and landscape. Check that sliding off does not submit and that the journal records one guided completion. Record device, browser/OS, orientation, input, revision, limitations and reviewer decision on the PR. |

### Short landscape keyboard focus

On a stacked trace, Tab from **Listen** to the pawn. Press Enter on d2, then Arrow Up and Enter on d3 and again on d4. Tab to **Check path** and press Enter. The lesson scrolls just enough to reveal keyboard focus, leaving room for the outline. Touch players can still scroll the page beside the board.

| [#134](https://github.com/ashwin-patil/Squarelark/issues/134) | Evidence and review |
|---|---|
| AC-01 | [MissionPlayer](../src/components/MissionPlayer.tsx) reveals focused trace controls immediately, with [scroll margins](../src/app/globals.css). The [short trace cases](../tests/e2e/responsive-lessons.spec.ts) record `keyboard focus bounds` at `focusin` and independently check full visual viewport containment after each key. Compare 568×320 and 667×375 in WebKit and Chromium with both motion preferences. |
| AC-02 | The same cases check the 32 CSS pixel minimum, touch and keyboard submission, focused result heading, **Next** and **Done for now**. |
| AC-03 | Independent review pending. Repeat both motion settings in landscape. Check the focus outline, scrolling comfort, touch targets and result actions. Record revision, device, browser, input, limitations and reviewer decision on the PR. Emulation does not replace device review. |

## Tablet boards and Practice controls

In **Practice**, the destinations sit above the Playground. The pickers have labels above them. Quick Play and Big Adventure keep their own activity counts when the buttons stack. In **Grown-ups → Skill progress**, expand a Puzzle Masters row to see its evidence or an explanation of why there isn't any yet. **Ready to revisit** is a separate section.

The [board layout](../src/app/globals.css) leaves room below the board for the prompt and actions on portrait tablets, dropping the decorative meadow first. On wider screens it reserves a readable side column and sizes the board against the remaining width and the small viewport height. [League](../src/components/MiniChessLeague.tsx) opens at its **Leave board** and **Listen** row, so the tabs above don't push the bottom rank off screen. Like [full chess](../src/components/FullChess.tsx), it keeps all four promotion choices and Cancel together on a portrait tablet. Short screens, enlarged text and longer instructions can still require scrolling; don't shrink the cells to fit every secondary control.

For [#116](https://github.com/ashwin-patil/Squarelark/issues/116), run `npm run build` then `node node_modules/@playwright/test/cli.js test responsive-layout.spec.ts`. Compare the [responsive layout spec](../tests/e2e/responsive-layout.spec.ts) PNG and JSON pairs by engine, CSS viewport and name in the browser results. The baseline is [b2f2486](https://github.com/ashwin-patil/Squarelark/commit/b2f2486358a1e914ff38eb176fe77a27e177eb8c); use the same spec against the baseline build for comparison, expecting the new layout assertions to fail.

| Criterion | Evidence |
|---|---|
| AC-01 | [Practice Playground](../src/components/PracticePlayground.tsx): `practice-suggested` and `practice-skill` show time estimates and single activities. Check the destination gap, button tops, caption descriptions, touch targets and keyboard focus. |
| AC-02 | [Caregiver skills](../src/components/CaregiverSkills.tsx): `skills-{empty,evidence}-{closed,open}` covers a long synthetic name, summary targets, action spacing and keyboard expansion. |
| AC-03 | `trace`, `puzzle`, `league`, `game` record entry scroll, board/frame and control rectangles, and center hits for all 64 squares. In Chromium and WebKit the playable edge (rounded CSS px) grew from 465 to 641 at 768×1024, 526 to 590 at 1024×768 and 526 to 642 at 1180×820. At 360×800 it stayed 326. Compare `promotion` and the [short landscape and 43-result checks](../tests/e2e/responsive-lessons.spec.ts) as well. |
| AC-04 | Independent review pending. Compare phone, portrait and landscape tablet, and 1440×900 desktop captures for balance, clipping, readable labels and focus. Check zoom, touch, keyboard and reduced motion on real devices; emulation is not hardware validation. |

The guide diagrams and [walkthrough poster and film](media/first-trip.md) need no layout refresh: the board is cropped independently of the page, and at 0:34 the film shows the Daily Puzzles list, not the Practice or caregiver controls.

## SQ-32 win rewards

The result groups newly saved Stars and progress toward the next Star rank beside the win. A regular cheer, comeback, outing, new badge or rank, completed world, and Journey graduation have different short reactions. The Journey finish celebrates exploring the route, not reaching a chess level. A replay or temporary result can still celebrate a correct move without claiming it earned saved rewards.

A new daily sticker shows a sealed thumbnail. **Reveal daily sticker** takes focus to the sticker name; **Close sticker** acknowledges it. Revealing alone does not mark it viewed. **Next** and **Done for now** are still available, and Treasure's Sticker book keeps anything you did not close. The reveal uses the already-earned sticker for that day. No sound plays automatically, and reduced motion keeps the same words, art, and choices without animation.

| [SQ-32](https://github.com/ashwin-patil/Squarelark/issues/87) | Evidence and review |
|---|---|
| AC-01 | [Responsive results](../tests/e2e/responsive-lessons.spec.ts) measure the Stars, sticker reveal and both navigation actions before test scroll. [Reward units](../tests/app/reward-progress.test.ts), [reward scenarios](../tests/e2e/rewards.spec.ts) and [move feedback](../tests/e2e/move-feedback.spec.ts) differentiate saved assisted and independent awards, comeback, bonuses, replay and temporary play. |
| AC-02 | The route browser scenario measures every result and captures rank, transition and graduation. Reward scenarios exercise the optional reveal with keyboard and reduced motion; Treasure Traders exercises touch. The paired first-win captures and milestone examples are linked from the PR. |
| AC-03 | Reward scenarios cover leaving before acknowledgment, reload, offline return and failed saves. The [League](../tests/e2e/mini-chess-league.spec.ts) and [full chess](../tests/e2e/full-chess.spec.ts) unscored regressions are unchanged. |
| AC-04 | Caregiver decision pending. Review the first win, a comeback, a sticker reveal, and graduation on a phone. Check that a child can stop without pressure, tell effort from chess mastery, and understand where an unopened sticker goes. Record caregiver role, revision and decision in the PR. |

## SQ-09 chess companions

[ChessCompanion](../src/components/ChessCompanion.tsx) accepts a piece and a `normal`, `encouragement`, or `celebration` reaction. Use it beside a lesson's feedback, not in place of its live region or chess pieces. The illustration is decorative, the character and rule remain visible, and the reaction is shown in words as well as in the face. The art is static and never covers the board. The component does not decide whether a move is legal, whether a result was saved, or what to play next.

Rolly (rook), Benny (bishop), Nibbles (knight), Pip (pawn), Queenie (queen), and King Wobble were drawn for Squarelark in original, inline SVG with [local styles](../src/components/ChessCompanion.module.css). They reuse chess silhouettes, not third-party character designs, illustrations, fonts, or sounds. The board keeps its existing piece art. Nibbles explains the L-shaped jump on its own; tracing activities explain what the ribbon represents. The local English **Listen** option reads the instructions and rule only on request; **Stop audio**, board input, replay, retrying a save, and leaving the lesson cancel it. A browser without suitable local speech still presents the same text. No sounds are played on retry or success.

| [SQ-09](https://github.com/ashwin-patil/Squarelark/issues/26) | Evidence and review |
|---|---|
| AC-01 | [Companion and path fixtures](../tests/app/companions.test.ts) cover the full cast, three reactions and rejected turns, jumps and pawn routes. [Movement browser scenarios](../tests/e2e/movement.spec.ts) exercise recognition and guided, independent and destination activities for each piece. The ribbon shows one move, not a series of knight moves; the king lesson is explicitly an empty-board pattern, not a king-safety exercise. Independent chess/art review is pending. |
| AC-02 | The movement browser scenarios check opt-in local speech and focus with a speech stub, including recovery from a failed save without replaying speech or creating a duplicate attempt. They also check a production-cache offline retry and success with unavailable speech and reduced motion. Review `companion-retry.png` and `companion-success.png` in the revision's Verify browser evidence. Actual device voices and assistive-technology behavior are not established by these checks. |
| AC-03 | Pending human review using the same evidence and a live lesson: confirm the figures are distinguishable, the joke helps recall the rule, the retry does not shame, and guidance does not obscure the targets. Review on a phone and tablet, including with a caregiver and emerging reader when appropriate. |
