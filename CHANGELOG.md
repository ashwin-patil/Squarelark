# Changelog

## 2026-12-14

- Correct the required `copilot-setup-steps` job identifier, exercise installed governance dependencies with the CLI smoke check, and document that the default-branch fix must merge before a Copilot retry.
- Install pinned governance dependencies before PR Policy evaluation, fixing the missing PyYAML import while preserving trusted-base checkout and read-only permissions.

## 2026-10-06

- Replace PR-body verification declarations with linked-issue and changed-file metadata checks; rely on the separate required `Verify` check for executed evidence and human review for acceptance.

## 2026-10-02

- Add the human-supervised, language-neutral GitHub project scaffold, issue forms, acceptance-audit PR template, configuration contract, and lifecycle guidance.
- Add deterministic offline verification, PR metadata policy evaluation, focused tests, and least-privilege workflow examples.
