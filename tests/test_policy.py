from __future__ import annotations

import copy
import json
import os
import shutil
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

import yaml

from scripts.pr_policy import evaluate
from scripts.verify import CONFIG_PATH, ROOT, VerificationError, load_json


def base_config() -> dict:
    return copy.deepcopy(load_json(CONFIG_PATH))


def make_payload() -> dict:
    snapshot = {
        "number": 42,
        "state": "open",
        "base_sha": "base-123",
        "base_ref": "main",
        "head_sha": "head-123",
        "originating_issue": {
            "number": 17,
            "state": "OPEN",
            "body": "Acceptance criteria: AC-01 and AC-02",
        },
        "files_complete": True,
        "files": [
            {"path": "CHANGELOG.md", "status": "modified", "previous_path": None},
            {"path": "README.md", "status": "modified", "previous_path": None},
            {"path": "tests/test_example.py", "status": "added", "previous_path": None},
        ],
    }
    return {"snapshot_before": copy.deepcopy(snapshot), "snapshot_after": copy.deepcopy(snapshot)}


class PolicyTests(unittest.TestCase):
    def test_verify_schedules_all_prs_and_only_main_pushes(self) -> None:
        workflow = yaml.load(
            (ROOT / ".github/workflows/verify.yml").read_text(encoding="utf-8"),
            Loader=yaml.BaseLoader,
        )
        self.assertEqual(workflow["on"], {"pull_request": "", "push": {"branches": ["main"]}})
        self.assertEqual(workflow["name"], "Verify")
        self.assertEqual(workflow["concurrency"]["group"],
                         "verify-${{ github.workflow }}-${{ github.event.pull_request.number || github.ref }}")
        self.assertEqual(workflow["jobs"]["checks"]["name"], "Fast checks and build")
        self.assertEqual(workflow["jobs"]["browser"]["name"], "Browser shard ${{ matrix.shard }}/4")

    def test_repository_app_config_is_instruction_only(self) -> None:
        config = yaml.safe_load((ROOT / ".github/github-app.yml").read_text(encoding="utf-8"))
        self.assertEqual(set(config), {"instructions"})
        self.assertIsInstance(config["instructions"], str)
        self.assertIn("AGENTS.md", config["instructions"])
        self.assertIn("python scripts/verify.py", config["instructions"])

    def test_copilot_setup_has_supported_least_privilege_job(self) -> None:
        workflow = yaml.safe_load(
            (ROOT / ".github/workflows/copilot-setup-steps.yml").read_text(encoding="utf-8")
        )
        self.assertEqual(set(workflow["jobs"]), {"copilot-setup-steps"})
        self.assertEqual(workflow["permissions"], {"contents": "read"})
        job = workflow["jobs"]["copilot-setup-steps"]
        self.assertEqual(job["runs-on"], "ubuntu-latest")
        self.assertEqual(job["timeout-minutes"], 15)
        self.assertNotIn("permissions", job)
        actions = [step for step in job["steps"] if "uses" in step]
        self.assertEqual([step["uses"] for step in actions], [
            "actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1",
            "actions/setup-python@5fda3b95a4ea91299a34e894583c3862153e4b97",
            "actions/setup-node@249970729cb0ef3589644e2896645e5dc5ba9c38",
        ])
        self.assertFalse(actions[0]["with"]["persist-credentials"])
        self.assertEqual(actions[1]["with"]["python-version"], "3.12")
        self.assertEqual(actions[2]["with"]["node-version"], "22")

    def test_copilot_setup_installs_dependencies_before_governance_smoke_check(self) -> None:
        workflow = yaml.safe_load(
            (ROOT / ".github/workflows/copilot-setup-steps.yml").read_text(encoding="utf-8")
        )
        steps = next(iter(workflow["jobs"].values()))["steps"]
        commands = [step["run"] for step in steps if "run" in step]
        self.assertEqual(commands, [
            "python -m pip install --requirement requirements-governance.txt",
            "npm ci\nnpx playwright install --with-deps chromium webkit\n",
            "python scripts/pr_policy.py --help",
        ])
        node_setup = next(i for i, step in enumerate(steps)
                          if step.get("uses", "").startswith("actions/setup-node@"))
        app_install = next(i for i, step in enumerate(steps)
                           if step.get("run", "").startswith("npm ci\n"))
        self.assertLess(node_setup, app_install)

    def test_event_policy_example_targets_only_the_trusted_workflow(self) -> None:
        example = load_json(ROOT / "docs/pr-policy.example.json")
        name = example.pop("name")
        self.assertIsInstance(name, str)
        self.assertTrue(name.strip())
        # Missing workflow_path or an empty include can target every workflow.
        self.assertEqual(example, {
            "enforcement": "active",
            "conditions": {
                "workflow_path": {"include": [".github/workflows/pr-policy.yml"], "exclude": []},
            },
            "rules": [{
                "type": "restrict_action_events",
                "parameters": {"allowed_events": ["pull_request_target"]},
            }],
        })

    def test_policy_runs_only_for_default_branch_pr_metadata_events(self) -> None:
        workflow = yaml.load(
            (ROOT / ".github/workflows/pr-policy.yml").read_text(encoding="utf-8"),
            Loader=yaml.BaseLoader,
        )
        self.assertEqual(workflow["name"], "PR Policy")
        self.assertEqual(workflow["on"], {
            "pull_request_target": {
                "types": ["opened", "reopened", "synchronize", "edited", "ready_for_review"],
            },
        })
        self.assertEqual(set(workflow["jobs"]), {"policy"})
        job = workflow["jobs"]["policy"]
        self.assertEqual(job["name"], "PR Policy")
        self.assertEqual(job["if"],
                         "github.event.pull_request.base.ref == github.event.repository.default_branch")
        self.assertNotIn("permissions", job)

    def test_workflows_separate_hosted_verification_from_metadata_policy(self) -> None:
        policy_text = (ROOT / ".github/workflows/pr-policy.yml").read_text(encoding="utf-8")
        policy = yaml.safe_load(policy_text)
        verify = yaml.safe_load(
            (ROOT / ".github/workflows/verify.yml").read_text(encoding="utf-8")
        )
        snapshots = [step["with"]["script"] for step in policy["jobs"]["policy"]["steps"]
                     if step.get("uses", "").startswith("actions/github-script@")]
        self.assertEqual(len(snapshots), 2)
        for script in snapshots:
            self.assertIn("closingIssuesReferences(first: 2)", script)
            self.assertIn("github.paginate(github.rest.pulls.listFiles", script)
            self.assertIn("pr.base.sha !== context.payload.pull_request.base.sha", script)
            self.assertIn("pr.head.sha !== context.payload.pull_request.head.sha", script)
        self.assertIn("payload.snapshot_after = after", snapshots[1])
        self.assertIn("ref: ${{ github.event.pull_request.base.sha }}", policy_text)
        self.assertNotIn("pr.body", policy_text)
        self.assertNotIn("pulls.listReviews", policy_text)
        self.assertEqual(policy["permissions"], {
            "contents": "read", "issues": "read", "pull-requests": "read"
        })
        self.assertEqual(verify["permissions"], {"contents": "read"})
        self.assertIn("python scripts/verify.py --stage checks", str(verify["jobs"]["checks"]))
        self.assertIn("python scripts/verify.py --stage browser", str(verify["jobs"]["browser"]))

    def test_verify_shards_share_build_and_preserve_required_gate(self) -> None:
        workflow = yaml.safe_load(
            (ROOT / ".github/workflows/verify.yml").read_text(encoding="utf-8")
        )
        self.assertEqual(workflow["concurrency"]["cancel-in-progress"], True)
        checks, browser, gate = (workflow["jobs"][name] for name in ("checks", "browser", "verify"))
        self.assertIn("default_branch", checks["if"])
        self.assertIn("pull_request", checks["if"])
        self.assertEqual(browser["needs"], "checks")
        self.assertEqual(browser["strategy"], {
            "fail-fast": False, "matrix": {"shard": [1, 2, 3, 4]},
        })
        browser_commands = "\n".join(step.get("run", "") for step in browser["steps"])
        self.assertIn("npx playwright install --with-deps chromium webkit", browser_commands)
        self.assertIn("python scripts/verify.py --stage browser --shard ${{ matrix.shard }}/4", browser_commands)
        self.assertNotIn("scripts/build.mjs", browser_commands)
        for job in (checks, browser):
            self.assertNotIn("paths", job.get("if", ""))
            checkout = next(step for step in job["steps"] if step.get("uses", "").startswith("actions/checkout@"))
            self.assertFalse(checkout["with"]["persist-credentials"])
            node = next(step for step in job["steps"] if step.get("uses", "").startswith("actions/setup-node@"))
            self.assertEqual(node["with"]["cache"], "npm")
        upload = next(step for step in checks["steps"] if step.get("name") == "Share verified static build")
        download = next(step for step in browser["steps"] if step.get("uses", "").startswith("actions/download-artifact@"))
        self.assertEqual(upload["with"]["name"], download["with"]["name"])
        self.assertEqual(upload["with"]["path"], "out/")
        self.assertEqual(download["with"]["path"], "out/")
        self.assertTrue(upload["with"]["include-hidden-files"])
        self.assertEqual(upload["with"]["if-no-files-found"], "error")
        evidence = browser["steps"][-1]
        self.assertIn("always()", evidence["if"])
        self.assertIn("${{ matrix.shard }}", evidence["with"]["name"])
        self.assertEqual(evidence["with"]["path"], "test-results/")
        self.assertEqual(gate["name"], "Verify")
        self.assertEqual(set(gate["needs"]), {"checks", "browser"})
        self.assertIn("always()", gate["if"])
        self.assertIn("default_branch", gate["if"])
        gate_step = gate["steps"][0]
        self.assertEqual(gate_step["env"], {
            "CHECKS_RESULT": "${{ needs.checks.result }}",
            "BROWSER_RESULT": "${{ needs.browser.result }}",
        })
        self.assertEqual(gate_step["run"].splitlines(), [
            'test "$CHECKS_RESULT" = success',
            'test "$BROWSER_RESULT" = success',
        ])

    @unittest.skipUnless(shutil.which("bash"), "Bash is required to execute the hosted gate")
    def test_verify_gate_rejects_failure_cancellation_and_skipped_jobs(self) -> None:
        workflow = yaml.safe_load(
            (ROOT / ".github/workflows/verify.yml").read_text(encoding="utf-8")
        )
        command = workflow["jobs"]["verify"]["steps"][0]["run"]
        results = ("success", "failure", "cancelled", "skipped")
        for checks in results:
            for browser in results:
                with self.subTest(checks=checks, browser=browser):
                    result = subprocess.run(
                        [shutil.which("bash"), "--noprofile", "--norc", "-e", "-c", command],
                        env={**os.environ, "CHECKS_RESULT": checks, "BROWSER_RESULT": browser},
                        capture_output=True, text=True, timeout=10, check=False,
                    )
                    self.assertEqual(result.returncode == 0, checks == browser == "success")

    def test_policy_installs_pinned_dependencies_before_evaluation(self) -> None:
        policy = yaml.safe_load(
            (ROOT / ".github/workflows/pr-policy.yml").read_text(encoding="utf-8")
        )
        steps = policy["jobs"]["policy"]["steps"]
        evaluate_command = 'python scripts/pr_policy.py --input "$RUNNER_TEMP/pr-policy.json"'
        self.assertEqual([
            step["uses"].partition("@")[0] if "uses" in step else step["run"]
            for step in steps
        ], [
            "actions/checkout",
            "actions/setup-python",
            "python -m pip install --requirement requirements-governance.txt",
            "actions/github-script",
            evaluate_command,
            "actions/github-script",
            evaluate_command,
        ])
        self.assertEqual(steps[0]["with"], {
            "ref": "${{ github.event.pull_request.base.sha }}",
            "persist-credentials": False,
        })

    def test_policy_cli_runs_from_repository_root(self) -> None:
        result = subprocess.run(
            [sys.executable, "scripts/pr_policy.py", "--help"],
            cwd=ROOT,
            text=True,
            stdout=subprocess.PIPE,
            stderr=subprocess.STDOUT,
            check=False,
        )
        self.assertEqual(result.returncode, 0, result.stdout)
        self.assertIn("usage:", result.stdout.lower())

    def test_valid_metadata_passes_without_pr_body_or_manual_evidence(self) -> None:
        result = evaluate(make_payload(), base_config())
        self.assertEqual(result, {"changed_paths": 3, "criteria": 2})

    def test_only_literal_root_license_is_mapped_as_documentation(self) -> None:
        config = base_config()
        payload = make_payload()
        for snapshot in payload.values():
            snapshot["files"] = [{"path": "LICENSE", "status": "added", "previous_path": None}]
        self.assertEqual(evaluate(payload, config), {"changed_paths": 1, "criteria": 2})
        self.assertIn("LICENSE", config["paths"]["documentation"])

        for path in ("NOTICE", "LICENSE.md", "license", "other/LICENSE", "LICENSE/extra"):
            for snapshot in payload.values():
                snapshot["files"][0]["path"] = path
            with self.subTest(path=path), self.assertRaisesRegex(
                VerificationError, "no configured surface mapping"
            ):
                evaluate(payload, config)

    def test_explicit_application_surfaces_pass_in_evaluator_and_cli(self) -> None:
        payload = make_payload()
        application_paths = [
            "src/engine.ts", "src/app/lessons/page.tsx", "content/lessons/basics.json",
            "public/icons/pieces/king.svg", "package.json", "package-lock.json",
            "eslint.config.mjs", "next.config.ts", "playwright.config.ts",
            "postcss.config.mjs", "tsconfig.json", "vitest.config.mts",
        ]
        payload["snapshot_before"]["files"].extend(
            {"path": path, "status": "added", "previous_path": None}
            for path in application_paths
        )
        payload["snapshot_after"] = copy.deepcopy(payload["snapshot_before"])
        expected_count = 3 + len(application_paths)
        self.assertEqual(
            evaluate(copy.deepcopy(payload), base_config()),
            {"changed_paths": expected_count, "criteria": 2},
        )
        with tempfile.TemporaryDirectory() as directory:
            input_path = Path(directory) / "policy.json"
            input_path.write_text(json.dumps(payload), encoding="utf-8")
            result = subprocess.run(
                [sys.executable, "scripts/pr_policy.py", "--input", str(input_path)],
                cwd=ROOT, text=True, stdout=subprocess.PIPE, stderr=subprocess.STDOUT,
                check=False,
            )
        self.assertEqual(result.returncode, 0, result.stdout)
        self.assertIn(f"PASS: {expected_count} changed paths; 2 linked-issue criteria", result.stdout)

    def test_omitted_application_mapping_grants_no_implicit_coverage(self) -> None:
        config = base_config()
        del config["paths"]["application"]
        self.assertEqual(evaluate(make_payload(), config)["changed_paths"], 3)
        for path in ("src/engine.ts", "content/lesson.json", "public/icon.svg", "package.json"):
            payload = make_payload()
            payload["snapshot_before"]["files"][0]["path"] = path
            payload["snapshot_after"] = copy.deepcopy(payload["snapshot_before"])
            with self.subTest(path=path), self.assertRaisesRegex(
                VerificationError, "no configured surface mapping"
            ):
                evaluate(payload, config)

    def test_application_mapping_does_not_cover_unknown_or_unsafe_paths(self) -> None:
        for path, message in (
            ("unreviewed.config.ts", "no configured surface mapping"),
            ("src-other/engine.ts", "no configured surface mapping"),
            ("src/../escape.ts", "unsafe"),
        ):
            payload = make_payload()
            payload["snapshot_before"]["files"][0]["path"] = path
            payload["snapshot_after"] = copy.deepcopy(payload["snapshot_before"])
            with self.subTest(path=path), self.assertRaisesRegex(VerificationError, message):
                evaluate(payload, base_config())

    def test_linked_issue_must_be_distinct_open_and_have_criteria(self) -> None:
        for issue, message in (
            (None, "exactly one linked"),
            ({"number": 42, "state": "OPEN", "body": "AC-01"}, "invalid or closed"),
            ({"number": 17, "state": "CLOSED", "body": "AC-01"}, "invalid or closed"),
            ({"number": 17, "state": "OPEN", "body": "No criteria"}, "stable acceptance"),
        ):
            with self.subTest(issue=issue):
                payload = make_payload()
                payload["snapshot_before"]["originating_issue"] = issue
                payload["snapshot_after"] = copy.deepcopy(payload["snapshot_before"])
                with self.assertRaisesRegex(VerificationError, message):
                    evaluate(payload, base_config())

    def test_stale_snapshot_and_new_commit_fail(self) -> None:
        for field, value in (("head_sha", "head-new"), ("base_sha", "base-new")):
            payload = make_payload()
            payload["snapshot_after"][field] = value
            with self.assertRaisesRegex(VerificationError, "stale PR event"):
                evaluate(payload, base_config())

        payload = make_payload()
        payload["snapshot_after"]["originating_issue"]["body"] = "AC-03"
        with self.assertRaisesRegex(VerificationError, "stale PR event"):
            evaluate(payload, base_config())

    def test_file_inventory_must_be_complete_valid_and_mapped(self) -> None:
        for mutation, message in (
            (lambda s: s.update(files_complete=False), "incomplete"),
            (lambda s: s.update(files=[]), "non-empty"),
            (lambda s: s["files"].append(copy.deepcopy(s["files"][0])), "duplicate file"),
            (lambda s: s["files"][0].update(path="../escape"), "unsafe"),
            (lambda s: s["files"][0].update(path="unmapped/file.xyz"), "no configured surface"),
            (lambda s: s["files"][0].update(previous_path="other"), "non-rename"),
            (lambda s: s["files"][0].update(status="renamed"), "previous path"),
        ):
            with self.subTest(message=message):
                payload = make_payload()
                mutation(payload["snapshot_before"])
                payload["snapshot_after"] = copy.deepcopy(payload["snapshot_before"])
                with self.assertRaisesRegex(VerificationError, message):
                    evaluate(payload, base_config())

    def test_rename_requires_valid_previous_path(self) -> None:
        payload = make_payload()
        payload["snapshot_before"]["files"][1] = {
            "path": "docs/readme.md", "status": "renamed", "previous_path": "README.md"
        }
        payload["snapshot_after"] = copy.deepcopy(payload["snapshot_before"])
        self.assertEqual(evaluate(payload, base_config())["changed_paths"], 3)

    def test_learning_note_requires_same_pr_index_update(self) -> None:
        payload = make_payload()
        payload["snapshot_before"]["files"].append({
            "path": "docs/learnings/lesson.md", "status": "added", "previous_path": None
        })
        payload["snapshot_after"] = copy.deepcopy(payload["snapshot_before"])
        with self.assertRaisesRegex(VerificationError, "learning index"):
            evaluate(payload, base_config())
        payload["snapshot_before"]["files"].append({
            "path": "docs/learnings/README.md", "status": "modified", "previous_path": None
        })
        payload["snapshot_after"] = copy.deepcopy(payload["snapshot_before"])
        self.assertEqual(evaluate(payload, base_config())["changed_paths"], 5)

    def test_policy_does_not_execute_configured_project_commands(self) -> None:
        config = base_config()
        with tempfile.TemporaryDirectory() as directory:
            marker = Path(directory) / "must-not-exist"
            config["project_commands"] = [
                ["python", "-c", f"open({str(marker)!r}, 'w').write('ran')"]
            ]
            evaluate(make_payload(), config)
            self.assertFalse(marker.exists())

    def test_policy_rejects_malformed_project_configuration(self) -> None:
        config = base_config()
        config["project_commands"] = ["pytest"]
        with self.assertRaisesRegex(VerificationError, "argument array"):
            evaluate(make_payload(), config)


if __name__ == "__main__":
    unittest.main()
