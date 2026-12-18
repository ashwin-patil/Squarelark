# Evidence expires when the revision changes

CI results and local test output apply to the exact source revision that was tested. Any new commit can invalidate that evidence, even if it appears documentation-only. Rerun required checks on the final revision and consult their hosted run links before approval; do not substitute manually transcribed PR text for check status.

This prevents a common audit error: using a previously green run as evidence for code that was not present in that run.

For event-driven checks, also match the event's base and head. A startup failure
with no jobs says nothing about the evaluator. Read the run annotation before
changing code; after a policy change, request a fresh event rather than rerunning
an old snapshot. See the [PR Policy runbook](../setup-and-configuration.md#pr-policy-startup-on-public-repositories).
