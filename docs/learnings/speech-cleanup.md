# Cancel obsolete speech before the next cue becomes interactive

`speechSynthesis.cancel()` clears the whole queue, not just the utterance
owned by an old render. Passive cleanup can run after a click on newly
committed text. [Listen](../../src/components/FieldGuide.tsx) cancels during
layout cleanup instead, still keyed by text and the explicit interrupt key.

To exercise that boundary, [activate Listen from a one-shot DOM observer](../../tests/e2e/notation-feedback.spec.ts)
and retain every call through the next render. On [SQ-37](https://github.com/ashwin-patil/Squarelark/issues/94)
the old sequence was activation, cancel, correct speech, cancel. Checking only
that the words were spoken, or waiting before clicking, would miss the bug.
Keep real keyboard and touch cases alongside this synthetic timing test.
