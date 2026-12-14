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
