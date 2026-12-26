# Measure keyboard visibility when focus arrives

`toBeFocused()` establishes which element is active, not whether the browser has revealed it. In the [short trace cases](../../tests/e2e/responsive-lessons.spec.ts), WebKit could still have the previous scroll position at `focusin` while Chromium had already scrolled. A later rectangle alone could miss the failure.

Record the target rectangle, visual viewport offset and height, and page scroll position together at `focusin` after the application handler. Keep the independent post-key bounds check too: the page can move again. Use real keyboard input without scrolling from the test or waiting for the problem to disappear. Keep pointer focus separate so a keyboard fix does not move a board under a finger.

For [entry races](../../tests/e2e/rewards.spec.ts), a final outline cannot tell you which element received the key. Set initial focus once when the control appears, then use `page.keyboard.press` rather than a locator that would refocus it. Record `focusin` and `keydown` in capture order: a late heading focus **before** keydown means the board never received the arrow, not that it lost the destination afterward.
