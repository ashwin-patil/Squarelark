# Setup and configuration

## Configure a consuming project

Edit the versioned `project.config.json` using `schemas/project-config.schema.json` as the shape reference. Configure one exact `paths.learning_index` file and map its directory under `paths.learnings`. Install the pinned YAML parser once with `python -m pip install --requirement requirements-governance.txt`; then the authoritative offline command is `python scripts/verify.py`. It parses every workflow and issue-form YAML file, validates the JSON config and governance contracts, runs its unit tests, and runs configured project commands. Semantic checks require non-empty command argument arrays, safe repository-local mapped paths, advisory-only model preference, and bounded recovery guidance. Do not put shell command strings in configuration.

`project_commands` are argument arrays executed by `scripts/verify.py` using `subprocess` with `shell=False`, a repository-root working directory, a timeout, and sensitive token/secret/password/credential/key/auth/connection environment variables removed. Shell `-c`/`-command` text is rejected. The verification workflow grants only `contents: read` and does not pass secrets. A consuming project should add tests in `tests/` and configure the commands it actually uses. An empty list reports **scaffold-only** validation. The read-only PR policy and Copilot setup workflow never execute these commands.

The `paths` mappings classify documentation, tests, changelog, learnings, governance, and optionally application surfaces. `paths.application` is optional in schema version 1 so existing scaffold-only configurations remain valid. When present it must be a non-empty array of safe, unique patterns, just like the required categories. Omitting it grants no implicit application mappings; unknown categories and unmapped changed paths still fail closed.

The default application mapping explicitly covers `src/**`, `content/**`, `public/**`, `package.json`, `package-lock.json`, `eslint.config.mjs`, `next.config.ts`, `playwright.config.ts`, `postcss.config.mjs`, `tsconfig.json`, and `vitest.config.mts`. Keep application code/assets and dependency/tool configuration separate from governance. Existing `scripts/**` governance coverage also covers build/icon/service-worker scripts. Add exact root filenames or directory-prefix patterns for new surfaces, not a blanket root catch-all. These mappings do not install application dependencies or configure application commands.

Unsafe absolute paths, parent traversal, unsupported wildcards, and contradictory duplicate mappings are rejected; only exact paths and directory-prefix `/**` patterns are supported. Policy compares the complete changed-file metadata, including rename and deletion metadata, to the configured surfaces and requires stable before/after snapshots.

PR Policy reads the schema, validator, evaluator, and configuration from the exact trusted base revision. A mapping repair must receive human review and merge into `main` before a fresh policy event on PR #3 can use it. Rerunning an old failed run does not update its workflow revision. A local CLI evaluation of PR #3's complete live file inventory using this proposed base is only a **proposed-base local simulation**, not a hosted PR #3 policy pass, executed application evidence, or merge approval. Do not retry PR #3 before the repair reaches the base or bypass the bootstrap limitation by executing PR-head content.

## Dependencies and extension points

The governance checks use Python's standard library, `unittest`, and the PyYAML version pinned in `requirements-governance.txt`. Both Verify and PR Policy install these requirements after Python setup. PR Policy needs PyYAML because its evaluator imports configuration validation from `scripts/verify.py`.

PR Policy installs requirements from the exact trusted base checkout, never the PR head. A repair to that dependency setup must be reviewed and merged into the base branch before a fresh PR policy event can use it; rerunning the old failed run does not update its workflow revision. This bootstrap limitation must not be worked around by executing PR-head code in `pull_request_target`.

`.github/workflows/copilot-setup-steps.yml` must contain exactly one job with the identifier `copilot-setup-steps`; another identifier such as `setup` is not recognized by Copilot. This intentionally minimal governance setup installs pinned requirements, then runs `python scripts/pr_policy.py --help` to exercise the governance CLI and its PyYAML import without evaluating PR metadata or running application commands. Add a project-specific step to install the language runtime/dependencies needed by configured commands. The setup job timeout limits that GitHub Actions job only; it does not set a total Copilot cloud-agent session timeout.

The corrected workflow must be reviewed and merged into the default branch before retrying Copilot. A manual `workflow_dispatch` run against a fix branch can validate installation and the smoke check, but does not prove that a real Copilot session recognizes or succeeds with the setup. Retry only after merge and report the actual session outcome.

## Model preference

`model_preference` is optional advice, not an operational default or an enforced selection. It must be explicitly selected at the assignment entrypoint. Model support and names change; report the requested preference separately from the effective model and explicitly say when a choice is unsupported or unavailable.
