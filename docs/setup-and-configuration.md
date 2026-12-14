# Setup and configuration

## Configure a consuming project

Edit the versioned `project.config.json` using `schemas/project-config.schema.json` as the shape reference. Configure one exact `paths.learning_index` file and map its directory under `paths.learnings`. Install the pinned YAML parser once with `python -m pip install --requirement requirements-governance.txt`; then the authoritative offline command is `python scripts/verify.py`. It parses every workflow and issue-form YAML file, validates the JSON config and governance contracts, runs its unit tests, and runs configured project commands. Semantic checks require non-empty command argument arrays, safe repository-local mapped paths, advisory-only model preference, and bounded recovery guidance. Do not put shell command strings in configuration.

`project_commands` are argument arrays executed by `scripts/verify.py` using `subprocess` with `shell=False`, a repository-root working directory, a timeout, and sensitive token/secret/password/credential/key/auth/connection environment variables removed. Shell `-c`/`-command` text is rejected. The verification workflow grants only `contents: read` and does not pass secrets. A consuming project should add tests in `tests/` and configure the commands it actually uses. An empty list reports **scaffold-only** validation. The read-only PR policy and Copilot setup workflow never execute these commands.

The `paths` mappings classify documentation, tests, changelog, learnings, and governance surfaces. Extend them when adding a new surface. Unsafe absolute paths, parent traversal, wildcards, and contradictory duplicate mappings are rejected. Policy compares the complete changed-file inventory to explicit PR declarations, including rename and deletion metadata.

## Dependencies and extension points

The governance checks use Python's standard library, `unittest`, and the PyYAML version pinned in `requirements-governance.txt`. Both Verify and PR Policy install these requirements after Python setup. PR Policy needs PyYAML because its evaluator imports configuration validation from `scripts/verify.py`.

PR Policy installs requirements from the exact trusted base checkout, never the PR head. A repair to that dependency setup must be reviewed and merged into the base branch before a fresh PR policy event can use it; rerunning the old failed run does not update its workflow revision. This bootstrap limitation must not be worked around by executing PR-head code in `pull_request_target`.

`.github/workflows/copilot-setup-steps.yml` must contain exactly one job with the identifier `copilot-setup-steps`; another identifier such as `setup` is not recognized by Copilot. Squarelark's setup installs pinned governance requirements, Node 22, locked npm dependencies and Chromium/WebKit, then runs `python scripts/pr_policy.py --help` to exercise the governance CLI and its PyYAML import without evaluating PR metadata or running configured application verification commands. The setup job timeout limits that GitHub Actions job only; it does not set a total Copilot cloud-agent session timeout.

For AC-14, `tests/test_policy.py` preserves regression checks for the exact setup job, read-only permissions, credential-free checkout, dependency installation before the governance smoke check, and trusted-base policy evaluation. Its combined-workflow expectations also require the pinned Node action and Playwright installation; merging governance corrections must not remove the MVP prerequisites. Revision-bound execution evidence remains on PR #3 and its hosted runs; application path mapping remains a separate trusted-base policy decision.

The corrected workflow must be reviewed and merged into the default branch before retrying Copilot. A manual `workflow_dispatch` run against a fix branch can validate installation and the smoke check, but does not prove that a real Copilot session recognizes or succeeds with the setup. Retry only after merge and report the actual session outcome.

## Model preference

`model_preference` is optional advice, not an operational default or an enforced selection. It must be explicitly selected at the assignment entrypoint. Model support and names change; report the requested preference separately from the effective model and explicitly say when a choice is unsupported or unavailable.
