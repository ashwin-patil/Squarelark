# Setup and configuration

## Configure a consuming project

Edit the versioned `project.config.json` using `schemas/project-config.schema.json` as the shape reference. Configure one exact `paths.learning_index` file and map its directory under `paths.learnings`. Install the pinned YAML parser once with `python -m pip install --requirement requirements-governance.txt`; then the authoritative offline command is `python scripts/verify.py`. It parses every workflow and issue-form YAML file, validates the JSON config and governance contracts, runs its unit tests, and runs configured project commands. Semantic checks require non-empty command argument arrays, safe repository-local mapped paths, advisory-only model preference, and bounded recovery guidance. Do not put shell command strings in configuration.

`project_commands` are argument arrays executed by `scripts/verify.py` using `subprocess` with `shell=False`, a repository-root working directory, a timeout, and sensitive token/secret/password/credential/key/auth/connection environment variables removed. Shell `-c`/`-command` text is rejected. The verification workflow grants only `contents: read` and does not pass secrets. A consuming project should add tests in `tests/` and configure the commands it actually uses. An empty list reports **scaffold-only** validation. The read-only PR policy and Copilot setup workflow never execute these commands.

## When verification runs

Before pushing a coherent change, run `python scripts/verify.py` from the repository root on the final commit. It includes the configured application checks below. For curriculum changes also run `npm run validate:content`. Record the exact commands, results, full commit SHA and limitations on the PR. Refresh that evidence after new commits. Batch related changes where practical; update the PR for material changes, not progress alone. Request review when required or when substantive changes warrant another look.

| Event | Before the push filter | With the filter |
| --- | --- | --- |
| Feature push without a PR | Verify scheduled, jobs skipped | Local checks only; no push run |
| Feature push updating a PR | Skipped push run plus applicable PR verification | PR verification only |
| PR opened, reopened or synchronized, including drafts | Full Verify | Unchanged, including docs-only changes |
| Push to `main` | Full Verify | Unchanged |
| Tag or other non-default ref push | No verification jobs executed | No push run |
| PR metadata edit or ready-for-review transition targeting `main` | Trusted-base PR Policy | Unchanged, even at the same SHA |

The job guards already excluded non-default pushes. The filter removes scheduling noise, not measured runner time or billed cost. Compare like-for-like runs for 7–30 days after adoption. Check PR and `main` delivery separately; local tests cannot prove hosted scheduling or cancellation.

`main` is a literal in [Verify](../.github/workflows/verify.yml), not a dynamic default-branch expression. When renaming the default branch, update `push.branches` and its regression in `tests/test_policy.py` together and confirm the next default-branch run. There is no separate release branch, tag job, merge queue trigger or deployment in Verify. Manual Copilot setup and PR Policy are separate. The [merge requirements](merge-rules.md) still apply.

The [Copilot app configuration](../.github/github-app.yml) adds instructions only. Review and accept externally changed configuration in the app; until then, the previous settings remain effective. These instructions do not configure Actions, automatic review, billing or branch protection.

**Rollback:** Through a reviewed PR, restore the original unfiltered `pull_request:` and `push:` entries under `on:` by removing only `branches: [main]`. Revert the matching regression and guidance changes, including the new app instructions, preserving subsequent unrelated settings. No cache or artifact cleanup is needed.

## Verification feedback and browser parallelism

`python scripts/verify.py` remains the full local check: governance contracts/tests, ESLint, TypeScript, Vitest, static build, and the complete Chromium/WebKit browser suite. Child output now streams directly to the terminal, command boundaries include elapsed seconds, and a failed command, timeout or launch error stops later commands. Fix the prerequisite failure and rerun; an interrupted run is not evidence that the unexecuted checks passed.

CI preserves full coverage on every eligible PR and default-branch push, including documentation-only changes. There are no changed-path test exclusions:

1. **Fast checks and build** runs `python scripts/verify.py --stage checks`: governance plus the first four configured application commands. It needs no browser installation and publishes the successful `out/` build, including hidden files.
2. Four **Browser shard N/4** jobs download that same build, install locked dependencies and both browsers, and run `python scripts/verify.py --stage browser --shard N/4`. Playwright's `fullyParallel` distributes individual tests, rather than entire potentially uneven spec files. Each shard keeps two workers; the existing phone Chromium and tablet WebKit projects, assertions, timeouts, traces and test inventory are unchanged. CI uses the line reporter so failures appear as tests finish. Shard failure does not cancel the other shards, so their results and evidence remain available.
3. The required **Verify** check always evaluates after both job groups on eligible events and accepts only `success` from each. Failure, cancellation or a skipped prerequisite cannot produce a successful gate. Its name is unchanged; no branch-protection changes are required or made. Superseded workflow runs still cancel through concurrency.

Node setup caches npm downloads by the lockfile; every job still uses `npm ci`. Browser evidence artifacts are named `squarelark-browser-evidence-1` through `-4`. The one-day `squarelark-static-build` artifact is shared only within the workflow run. No privileged workflow or PR Policy trust boundary changes.

For local staged diagnosis, run `python scripts/verify.py --stage checks` before the browser command. A browser-only run needs the matching `out/` build; it does not rebuild or prove lint/unit/build success. Stage selection partitions the configured commands and fails closed unless there is exactly one final `["node", "node_modules/@playwright/test/cli.js", "test"]` command. Update the partition and its regressions when changing that boundary. `--shard` accepts only `index/total` with `1 <= index <= total` and requires `--stage browser`; it never reduces the default full local run.

When another worktree owns the default browser-server port 3140, set `SQUARELARK_TEST_PORT` to a free port (1-65535) for the verifier process instead of stopping or reusing its server. The default CI port is unchanged.

### CI optimization acceptance evidence

Origin: [implementation issue #64](https://github.com/ashwin-patil/Squarelark/issues/64). The observed [baseline run](https://github.com/ashwin-patil/Squarelark/actions/runs/49979679250) spent 59 seconds installing application/browser dependencies and reported 288 browser tests in 11.4 minutes on two workers. Its overall duration was about 13 minutes; buffered subprocess output obscured progress. This is measured baseline evidence, not a guarantee of the optimized duration. Sharding uses more concurrent runners and aggregate setup time; runner queues and uneven long tests still affect wall time.

| Criterion | Implementation | Verification / durable evidence |
| --- | --- | --- |
| AC-01: live output, duration, stop on failure | `scripts/verify.py` | `tests/test_verify.py`: live real-subprocess synchronization, nonzero exit, timeout/start errors and stop-before-next-command cases |
| AC-02: complete parallel coverage, shared build | `.github/workflows/verify.yml`, `playwright.config.ts` | Stage partition tests in `tests/test_verify.py`, workflow matrix/build tests in `tests/test_policy.py`; full verifier and shard-inventory results recorded on #64 |
| AC-03: fail-closed required gate | `.github/workflows/verify.yml` | `tests/test_policy.py`: gate dependencies, always-evaluate condition and success-only shell checks; actual hosted job/cancellation behavior requires a hosted run |
| AC-04: full default command, least privilege and evidence | Workflow and verifier | Governance tests check permissions, SHA-pinned actions, credential-free checkouts, full default stage and per-shard artifacts |
| AC-05: documentation and limitations | This section, `CHANGELOG.md` | Exact local commands/revision/results recorded on #64; human review and approval remain required |
| AC-06: capture-promotion timeout | `tests/fixtures/progress.ts`, `tests/e2e/notation-feedback.spec.ts` | Fixed historical v6 save and storage/import/award regression in `tests/app/learning.test.ts`; both reported 30-second failures reproduced before the fix, then rerun in both browsers without increasing timeouts |

Hosted sharding, artifact transfer and speedup cannot be established by local tests. Inspect the first hosted run before claiming a new wall-clock duration.

## Path mappings and trusted-base policy

The `paths` mappings classify documentation, tests, changelog, learnings, governance, and optionally application surfaces. `paths.application` is optional in schema version 1 so existing scaffold-only configurations remain valid. When present it must be a non-empty array of safe, unique patterns, just like the required categories. Omitting it grants no implicit application mappings; unknown categories and unmapped changed paths still fail closed.

The default application mapping explicitly covers `src/**`, `content/**`, `public/**`, `package.json`, `package-lock.json`, `eslint.config.mjs`, `next.config.ts`, `playwright.config.ts`, `postcss.config.mjs`, `tsconfig.json`, and `vitest.config.mts`. Keep application code/assets and dependency/tool configuration separate from governance. Existing `scripts/**` governance coverage also covers build/icon/service-worker scripts. Add exact root filenames or directory-prefix patterns for new surfaces, not a blanket root catch-all. These mappings do not install application dependencies or configure application commands.

Unsafe absolute paths, parent traversal, unsupported wildcards, and contradictory duplicate mappings are rejected; only exact paths and directory-prefix `/**` patterns are supported. Policy compares the complete changed-file metadata, including rename and deletion metadata, to the configured surfaces and requires stable before/after snapshots.

PR Policy reads the schema, validator, evaluator, and configuration from the exact trusted base revision. The application-surface repair merged into `main` through [PR #9](https://github.com/ashwin-patil/Squarelark/pull/9) at `9a1067ccb168eb69fa6ca03c8e85ec09684b1bbb`; the MVP branch integrates that contract while retaining all five application commands. A fresh synchronization/edit event must evaluate this repaired base (or a descendant). Rerunning an old failed run does not update its event's base SHA. Confirm the checkout SHA and both metadata evaluations in the new hosted log rather than inferring success from a local simulation or the merge alone. Never bypass this boundary by executing PR-head content in policy.

## Dependencies and extension points

The governance checks use Python's standard library, `unittest`, and the PyYAML version pinned in `requirements-governance.txt`. Both Verify and PR Policy install these requirements after Python setup. PR Policy needs PyYAML because its evaluator imports configuration validation from `scripts/verify.py`.

PR Policy installs requirements from the exact trusted base checkout, never the PR head. A repair to that dependency setup must be reviewed and merged into the base branch before a fresh PR policy event can use it; rerunning the old failed run does not update its workflow revision. This bootstrap limitation must not be worked around by executing PR-head code in `pull_request_target`.

`.github/workflows/copilot-setup-steps.yml` must contain exactly one job with the identifier `copilot-setup-steps`; another identifier such as `setup` is not recognized by Copilot. Squarelark's setup installs pinned governance requirements, Node 22, locked npm dependencies and Chromium/WebKit, then runs `python scripts/pr_policy.py --help` to exercise the governance CLI and its PyYAML import without evaluating PR metadata or running configured application verification commands. The setup job timeout limits that GitHub Actions job only; it does not set a total Copilot cloud-agent session timeout.

For AC-14, `tests/test_policy.py` preserves regression checks for the exact setup job, read-only permissions, credential-free checkout, dependency installation before the governance smoke check, and trusted-base policy evaluation. Its combined-workflow expectations also require the pinned Node action and Playwright installation; merging governance corrections must not remove the MVP prerequisites. The mapping regressions in `tests/test_policy.py` and `tests/test_verify.py` cover nested application paths, optional scaffold compatibility, malformed patterns, schema drift and fail-closed rejection. Revision-bound local and hosted evidence remains on PR #3; passing checks do not replace human acceptance or merge approval.

The corrected workflow must be reviewed and merged into the default branch before retrying Copilot. A manual `workflow_dispatch` run against a fix branch can validate installation and the smoke check, but does not prove that a real Copilot session recognizes or succeeds with the setup. Retry only after merge and report the actual session outcome.

## Model preference

`model_preference` is optional advice, not an operational default or an enforced selection. It must be explicitly selected at the assignment entrypoint. Model support and names change; report the requested preference separately from the effective model and explicitly say when a choice is unsupported or unavailable.
