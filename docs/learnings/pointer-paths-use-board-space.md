# Keep pointer paths in board space

Status text can change wrapping and trigger scroll anchoring between pointer-down and pointer-up on a narrow screen. A stationary tap can then appear to cross a neighboring cell if the previous point is stored only in viewport coordinates. Native click delivery can also follow a pointer gesture already handled by the drawing code.

Store preceding path points in board coordinates, measure each axis independently, and interpolate there. Do not sample a stationary pointer merely because the board moved beneath it. Suppress the synthetic click after an already-handled captured gesture, while retaining ordinary square taps and keyboard activation.

The [movement browser regressions](../../tests/e2e/movement.spec.ts) exercise narrow-screen taps, sparse-event L drawing, cancellation, backtracking and keyboard alternatives. Tablet-only checks missed the original narrow-screen scroll/click interaction; test both short and scrolling layouts.

The next control has a separate event sequence. In [#142](https://github.com/ashwin-patil/Squarelark/issues/142), Chromium delivered both ends of a tap to the enabled button after board capture ended, but sometimes sent no compatibility click. Compare capture release, touch coordinates and hit target, click, and persisted history before changing geometry or save logic. Keep a natural single-tap case alongside a deterministic no-click case: cancel the browser default at the end of bubbling, not the touch events themselves. Never retry the tap to prove first-tap behavior.
