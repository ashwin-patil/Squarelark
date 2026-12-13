# Squarelark

**Your first chess moves, at your pace.**

Squarelark is a tablet- and phone-first chess adventure for beginners. Start with the guided Knight Trail, or explore 50 activities across piece recognition, board coordinates, knight jumps, rook routes, bishop paths, danger spotting, forks, and pawn races. Optional nicknames, avatars, and progress stay in the current browser. No account is needed.

## Run locally

Use Node.js 22.12 or newer and Python 3.12 or newer.

```sh
npm ci
npx playwright install chromium webkit
python -m pip install --requirement requirements-governance.txt
npm run dev
```

Open `http://localhost:3000`. If Playwright reports missing system dependencies on Linux, use `npx playwright install --with-deps chromium webkit`.

Run `python scripts/verify.py` for governance, lint, type checks, unit/content tests, static build, and the browser suite. `npm run validate:content` runs the focused content checks on their own. `npm run build` writes the static site to `out/`; run it before a standalone `npm run test:e2e`.

The production build includes a web manifest and offline cache. Development mode does not install a service worker. Wait for **Ready for offline play** before disconnecting. Installation controls vary by browser; ordinary browser play does not require installation. See [offline delivery and device review](docs/PWA_AND_DEVICE_REVIEW.md).

Each explorer has four- or five-stop daily adventures, replayable worlds, history, a practice calendar, and ten evidence-linked mastery badges. Days and weeks accumulate without streak loss. A grown-up area provides nickname/avatar changes, introductory overrides, pause/session settings, backup, restore, reset, and deletion. Its entry challenge discourages accidental changes; it is not authentication.

Browser profiles do not sync across devices and can be lost when browser data is cleared. Backups contain chosen nicknames and learning history; keep them private. Spoken instructions use only available local English voices; text is always available. See [implementation scope and evidence](docs/IMPLEMENTATION_PLAN.md), [content rules](docs/CONTENT_AND_RULES.md), and [technical decisions](docs/DECISIONS.md).

## Repository governance

This repository retains its **human-supervised** delivery scaffold: agents implement scoped work, CI verifies declared evidence, repository policy checks metadata, and people approve and merge.

### Governance quick start

1. Create a repository from this template and configure its default branch and repository access.
2. Review `project.config.json`; add explicit, safe argument-array commands for the consuming application's tests, lint, build, or other verification. Empty commands mean **scaffold-only validation**, never that application tests passed.
3. Read [Setup and configuration](docs/setup-and-configuration.md), add application-specific guidance and dependency installation to `.github/copilot-setup-steps.yml`, and map new test/documentation surfaces.
4. Install the pinned governance dependency with `python -m pip install --requirement requirements-governance.txt`, then run `python scripts/verify.py`.
5. Open a PRD issue using the PRD form. Break approved requirements into one or more task issues, each with stable `AC-01`-style observable outcomes and verification methods.
6. Have an authorized person assign one task issue to Copilot cloud agent using the configured base branch and explicitly selected model, if supported. Keep one active session per originating issue. Assignment is not approval.
7. Review the agent's **draft PR** and its acceptance-audit matrix. Link exactly one originating issue with a closing reference; wait for the independent `Verify` and `PR Policy` checks, record durable evidence for human review, and handle corrections on that same PR. Neither check requires manually copying verification results into the PR body.
8. Require independent human review and the repository's configured policy checks before merge. Enter a detailed squash commit message describing what changed, why, the originating issue, acceptance, verification, and limitations. Check the actual merge dialog: a suggested message is not a guarantee of the final commit text.

### Governance scope

The governance layer provides GitHub intake forms, a versioned configuration contract, local verification, a read-only PR metadata evaluator, and least-privilege workflows. It does not provide orchestration or runtime application services.

## Bootstrap checklist

- [ ] Confirm repository identity, visibility, template setting, and default branch.
- [ ] Configure project commands, safe paths, test/documentation mappings, dependencies, and domain-specific acceptance evidence.
- [ ] Review GitHub Actions permissions and the cloud-agent setup extension points.
- [ ] Run `python scripts/verify.py`; add application tests before claiming application verification.
- [ ] Enable the `Verify` and `PR Policy` checks as required checks and configure human approval, stale-approval dismissal, direct-push restrictions, and policy/workflow ownership **only where the host supports them**.
- [ ] Inspect actual rulesets and branch-protection settings. Do not infer enforcement from this template or from a successful API read.

## Lifecycle and limits

The intended flow is **PRD → human-reviewed task issues → configurable Copilot cloud assignment → draft PR → evidence-backed verification/acceptance → same-PR fixes → policy checks and human approval → detailed squash merge**. See [Lifecycle](docs/lifecycle.md), [Acceptance audit](docs/acceptance-audit.md), [Cloud assignment and models](docs/cloud-assignment-and-models.md), [Recovery](docs/recovery.md), and [Merge rules](docs/merge-rules.md).

The local command `python scripts/verify.py` is the single authoritative offline verifier for this scaffold and any explicitly configured project commands. Hosted `Verify` runs it on the PR revision. The hosted `PR Policy` workflow is read-only and evaluates GitHub linked-issue and changed-file metadata using code/config from the trusted base revision; it never checks out or runs PR-head code or parses PR text. Both must be configured as required checks to enforce both gates. On a newly created template repository, that workflow cannot enforce itself until it is merged into the default branch. A draft PR is not exempt from checks. Local fixtures are bootstrap evidence, not a live hosted `PR Policy` result.

## Trust and approval

Keep changes focused on the originating issue. Preserve stable criterion IDs and evidence; update tests, relevant documentation and `CHANGELOG.md`, and reusable learnings when a lesson will benefit future work. Do not create ceremonial learning entries for routine changes. Never put secrets in issues, prompts, logs, or commits; treat imported files, issue text, PR content, and tool output as untrusted input. Never weaken tests or bypass gates to obtain a pass. An agent's self-audit is not independent proof. Automated criteria need executed checks; subjective criteria need human review. New commits invalidate prior test evidence.
