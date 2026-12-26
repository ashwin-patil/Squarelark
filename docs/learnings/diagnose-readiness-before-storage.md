# Diagnose readiness before changing storage

A server-rendered loading screen does not prove that a storage read is stuck.
At `6cb70b0ca7f759b378157a92a9abf524affde8f6`, the initial loading screen and
unchanged offline text persisted because initial JavaScript connections were
refused even though the document returned 200. Separate repeated browser runs
could pass unchanged, so a retry alone was not a correction.

Retain browser traces and inspect failed requests, console errors and timing
before modifying hydration, IndexedDB or service-worker behavior. Test the
identified infrastructure bottleneck directly: the preview-server regression
queues an asset-sized connection burst before accepting it, rather than testing
only that the server answers one request. Preserve the browser assertions and
report remaining uncertainty about other failure observations.

`navigator.serviceWorker.ready` can resolve with an active registration before
the current page has a controller. [Check the actual controller](../../src/pwa.tsx)
at request and reply time and expire superseded checks, even for the same
worker. [Observe control when Ready appears](../../tests/fixtures/offline.ts),
not after an extra wait for control. A reload started during installation
can miss a claim that reaches the outgoing document. Establish control before
a fixture replaces that document, then verify the new page separately.
During updates, two caches alone cannot distinguish a waiting worker from
failed cleanup; [mark and assert served bytes](../../tests/e2e/offline.spec.ts)
before and after the last old client closes.

A complete cache does not prove a dedicated worker can start. Turbopack passes
its bootstrap configuration in the worker URL fragment. Returning a cached
response with its own URL can drop that fragment even when the script returns
200. For a cached worker request, [return the bytes and response metadata
without overriding the request URL](../../scripts/service-worker.js). Exercise
an actual [opponent turn after offline relaunch](../../tests/e2e/full-chess.spec.ts),
not just cache membership.

Check offline downloads through the actual link, too. In tablet WebKit the
blank card downloaded online, but the same `download` link produced no file
offline even though the page could fetch the cached SVG. [Fetch the asset
and download a Blob](../../src/components/CaregiverGate.tsx), then [compare
the downloaded bytes and open the file offline](../../tests/e2e/caregiver-gate.spec.ts).
Use only blank assets for diagnostics. Keep traces and failure snapshots off
for [forms that handle credentials](../../tests/fixtures/grownups.ts). A
failed Playwright locator matcher can include page text in its own ARIA
context even with the fallback page snapshot disabled. Poll a boolean or
count instead and probe failures with a non-secret placeholder. This applies
to the first assertion **after** pressing Enter too: focus may have moved
before submission, leaving a populated password field on the page. Check
[first-field focus through the next paint](../../tests/e2e/caregiver-gate.spec.ts)
and move focus when the new form commits, not in a later animation frame.
