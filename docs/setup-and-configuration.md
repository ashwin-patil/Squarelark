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

`python scripts/verify.py` remains the full local check: governance contracts/tests, ESLint, TypeScript, Vitest, static build, and the complete Chromium/WebKit browser suite. The default runs the four browser shards sequentially against one build, with two Playwright workers and the existing 900-second command limit per shard. Shards write to separate `test-results/local-shard-N/` directories so later shards do not erase earlier evidence. Child output streams directly to the terminal with per-command wall times. A failed command, timeout or launch error stops later commands and returns nonzero. Use the current run's output to distinguish a browser assertion failure from a timed-out or unrun shard; leftover result directories do not establish that a shard ran.

CI preserves full coverage on every eligible PR and default-branch push, including documentation-only changes. There are no changed-path test exclusions:

1. **Fast checks and build** runs `python scripts/verify.py --stage checks`: governance plus the first four configured application commands. It needs no browser installation and publishes the successful `out/` build, including hidden files.
2. Four **Browser shard N/4** jobs download that same build, install locked dependencies and both browsers, and run `python scripts/verify.py --stage browser --shard N/4`. Playwright's `fullyParallel` distributes individual tests, rather than entire potentially uneven spec files. Each shard keeps two workers; the existing phone Chromium and tablet WebKit projects, assertions, timeouts, traces and test inventory are unchanged. CI uses the line reporter so failures appear as tests finish. Shard failure does not cancel the other shards, so their results and evidence remain available.
3. The required **Verify** check always evaluates after both job groups on eligible events and accepts only `success` from each. Failure, cancellation or a skipped prerequisite cannot produce a successful gate. Its name is unchanged; no branch-protection changes are required or made. Superseded workflow runs still cancel through concurrency.

Node setup caches npm downloads by the lockfile; every job still uses `npm ci`. Browser evidence artifacts are named `squarelark-browser-evidence-1` through `-4`. The one-day `squarelark-static-build` artifact is shared only within the workflow run. No privileged workflow or PR Policy trust boundary changes.

For local staged diagnosis, run `python scripts/verify.py --stage checks` before `python scripts/verify.py --stage browser --shard N/4`. A browser-only run needs the matching `out/` build; it does not rebuild or prove lint/unit/build success. Without `--shard`, browser-only diagnosis still runs one unpartitioned Playwright command. In a checkout with `playwright.config.ts`, the full verifier requires configured checks and exactly one final `["node", "node_modules/@playwright/test/cli.js", "test"]` command. Update the partition and its regressions when changing that boundary. `--shard` accepts only `index/total` with `1 <= index <= total` and requires `--stage browser`; it never reduces the default full local run.

When another worktree owns the default browser-server port 3140, set `SQUARELARK_TEST_PORT` to a free port (1-65535) for the verifier process instead of stopping or reusing its server. The default CI port is unchanged.

Vitest uses at most four file workers to reduce catalog-validation contention on high-core machines. For catalog timeout diagnosis, compare the individual test's duration in `npm test` with `npm test -- tests/app/engine.test.ts -t "validates the world catalog and preserves the original Daily activity pool"`, not just the commands' total wall times. The focused run diagnoses contention; it does not replace the full unit suite or `npm run validate:content`.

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

The `LICENSE` entry in `paths.documentation` matches only the exact, case-sensitive root filename. It does not grant a license or cover lookalikes such as `LICENSE.md`. Before proposing the file in a separate PR, confirm the mapping is on `main`: PR Policy uses the trusted base, not the PR's configuration.

The default application mapping explicitly covers `src/**`, `content/**`, `public/**`, `package.json`, `package-lock.json`, `eslint.config.mjs`, `next.config.ts`, `playwright.config.ts`, `postcss.config.mjs`, `tsconfig.json`, and `vitest.config.mts`. Keep application code/assets and dependency/tool configuration separate from governance. Existing `scripts/**` governance coverage also covers build/icon/service-worker scripts. Add exact root filenames or directory-prefix patterns for new surfaces, not a blanket root catch-all. These mappings do not install application dependencies or configure application commands.

Unsafe absolute paths, parent traversal, unsupported wildcards, and contradictory duplicate mappings are rejected; only exact paths and directory-prefix `/**` patterns are supported. Policy compares the complete changed-file metadata, including rename and deletion metadata, to the configured surfaces and requires stable before/after snapshots.

PR Policy reads the schema, validator, evaluator, and configuration from the exact trusted base revision. The application-surface repair merged into `main` through [PR #9](https://github.com/ashwin-patil/Squarelark/pull/9) at `9a1067ccb168eb69fa6ca03c8e85ec09684b1bbb`; the MVP branch integrates that contract while retaining all five application commands. A fresh synchronization/edit event must evaluate this repaired base (or a descendant). Rerunning an old failed run does not update its event's base SHA. Confirm the checkout SHA and both metadata evaluations in the new hosted log rather than inferring success from a local simulation or the merge alone. Never bypass this boundary by executing PR-head content in policy.

## PR Policy startup on public repositories

**Recovery is pending administrator action and fresh hosted evidence.** The
[example request](pr-policy.example.json) is documentation, not installed configuration.
Neither committing it nor running Verify changes GitHub settings. `active` describes
what a separately authorized administrator would create.

### Diagnose and review before granting an exception

1. Open the PR Policy run summary and read **Annotations**. For example,
   [run 50232307283](https://github.com/ashwin-patil/Squarelark/actions/runs/50232307283)
   says "GitHub restricts `pull_request_target` on public repositories by default."
   Confirm `startup_failure` with zero jobs. No metadata evaluation ran. For a
   different annotation or a failed job, diagnose that failure instead.
2. In the target repository, inspect **Settings → Actions → Policies** and **Policy insights**.
   Save the before-state, including all pages of
   `GET /repos/{owner}/{repo}/actions/policies?has_parents=true`
   (`X-GitHub-Api-Version: 2026-03-10`). Record policy IDs, sources, enforcement,
   workflow conditions and rules, including inherited restrictions. An empty list
   does not disable the [public default](https://docs.github.com/en/actions/reference/security/securely-using-pull_request_target#default-policy-for-pull_request_target).
   Check required checks and review rules separately. Stop for missing visibility,
   overlapping policies or conflicts; involve the owning administrator rather than
   overriding existing protections.
3. Review [PR Policy](../.github/workflows/pr-policy.yml) **on the trusted default branch**
   and its referenced scripts, config and dependencies at the intended base SHA.
   `pull_request_target` takes the workflow from the default branch. `pull_request`
   would let the PR's merge commit change the workflow itself, even with a base
   checkout step. Confirm the default-branch job guard, full-SHA action pins,
   read-only contents/issues/pull-requests, no secrets or persisted credentials,
   and only the event's exact `pull_request.base.sha` checkout. Install only pinned
   base dependencies; treat issue and PR metadata as data. Never run PR code or
   consume PR artifacts here. Re-review any change to this trusted path.

### Apply only with separate administrator approval

Review the [repository create schema](https://docs.github.com/en/rest/actions/policies#create-a-repository-actions-policy)
and [event policy guidance](https://docs.github.com/en/actions/how-tos/administer/control-workflow-execution).
After explicit authorization for this repository and the reviewed payload, the
administrator can submit the example as JSON to
`POST /repos/{owner}/{repo}/actions/policies` using the version above. Expect
`201 Created`; record the returned repository policy ID and approved change.
Do not retry an uncertain write without first checking the list.

Read back `GET /repos/{owner}/{repo}/actions/policies/{policy_id}` and repeat the
inherited inventory. Verify the repository source, active enforcement and exactly
one `conditions.workflow_path.include` entry (`.github/workflows/pr-policy.yml`),
empty `exclude`, and only `restrict_action_events` with `allowed_events` equal to
`["pull_request_target"]`. Confirm no change to Verify, other workflows, actor
restrictions or merge protections. Omission, `~ALL`, globs and empty includes
can widen scope. If the host cannot enforce this exact scope, **stop and escalate**;
do not substitute a repository-wide rule. Roll back any unexpected grant.

### Verify delivery or roll back

On a PR targeting the default branch, trigger a **fresh** `opened`, `reopened`,
`synchronize`, `edited` or `ready_for_review` event (for example, edit the PR
description). A rerun reuses the old event. Record the PR, event, policy ID,
head and base SHAs and run links on the PR. Match the event to the live PR and
confirm the genuine `pr-policy.yml` / `PR Policy` job started, checked out that
base and passed **Evaluate trusted-base metadata and file declarations** and
**Enforce stable snapshot policy** with the expected file and criterion counts.
Check the intervening live snapshot comparison and the separate **Verify** result
for the current revision. A skipped or absent job is not success. Until confirmed,
keep recovery pending and merge blocked.

For rollback, confirm the saved ID still identifies the newly created, unchanged
repository policy. If it has drifted, stop and involve its owner. With rollback
authority, delete **only that ID** via `DELETE /repos/{owner}/{repo}/actions/policies/{policy_id}`.
Compare the full inventory and merge protections to the before-state, check
Policy insights and document the result. The default block may return; leave
both checks required and report the unresolved startup failure.

## Dependencies and extension points

The governance checks use Python's standard library, `unittest`, and the PyYAML version pinned in `requirements-governance.txt`. Both Verify and PR Policy install these requirements after Python setup. PR Policy needs PyYAML because its evaluator imports configuration validation from `scripts/verify.py`.

PR Policy installs requirements from the exact trusted base checkout, never the PR head. A repair to that dependency setup must be reviewed and merged into the base branch before a fresh PR policy event can use it; rerunning the old failed run does not update its workflow revision. This bootstrap limitation must not be worked around by executing PR-head code in `pull_request_target`.

`.github/workflows/copilot-setup-steps.yml` must contain exactly one job with the identifier `copilot-setup-steps`; another identifier such as `setup` is not recognized by Copilot. Squarelark's setup installs pinned governance requirements, Node 22, locked npm dependencies and Chromium/WebKit, then runs `python scripts/pr_policy.py --help` to exercise the governance CLI and its PyYAML import without evaluating PR metadata or running configured application verification commands. The setup job timeout limits that GitHub Actions job only; it does not set a total Copilot cloud-agent session timeout.

For AC-14, `tests/test_policy.py` preserves regression checks for the exact setup job, read-only permissions, credential-free checkout, dependency installation before the governance smoke check, and trusted-base policy evaluation. Its combined-workflow expectations also require the pinned Node action and Playwright installation; merging governance corrections must not remove the MVP prerequisites. The mapping regressions in `tests/test_policy.py` and `tests/test_verify.py` cover nested application paths, optional scaffold compatibility, malformed patterns, schema drift and fail-closed rejection. Revision-bound local and hosted evidence remains on PR #3; passing checks do not replace human acceptance or merge approval.

The corrected workflow must be reviewed and merged into the default branch before retrying Copilot. A manual `workflow_dispatch` run against a fix branch can validate installation and the smoke check, but does not prove that a real Copilot session recognizes or succeeds with the setup. Retry only after merge and report the actual session outcome.

## Model preference

`model_preference` is optional advice, not an operational default or an enforced selection. It must be explicitly selected at the assignment entrypoint. Model support and names change; report the requested preference separately from the effective model and explicitly say when a choice is unsupported or unavailable.
