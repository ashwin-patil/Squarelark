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
