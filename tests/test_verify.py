from __future__ import annotations

import copy
import io
import json
import os
import subprocess
import sys
import tempfile
import time
import unittest
from contextlib import redirect_stdout
from pathlib import Path
from unittest.mock import Mock, patch

from scripts.verify import (
    CONFIG_PATH,
    ROOT,
    SCHEMA_PATH,
    VerificationError,
    _unique_object,
    load_json,
    main,
    run_project_commands,
    select_stage,
    validate_config,
    validate_schema_contract,
    validate_yaml_tree,
    verification_mode_message,
)


class ConfigValidationTests(unittest.TestCase):
    def setUp(self) -> None:
        self.config = copy.deepcopy(load_json(CONFIG_PATH))
        self.schema = load_json(SCHEMA_PATH)

    def test_default_config_and_schema_are_valid(self) -> None:
        validate_config(self.config, self.schema)
        validate_schema_contract(self.schema)

    def test_application_mapping_is_optional_for_schema_version_one(self) -> None:
        del self.config["paths"]["application"]
        validate_config(self.config, self.schema)

    def test_application_mapping_rejects_malformed_unsafe_and_conflicting_patterns(self) -> None:
        cases = [
            (None, "non-empty array"),
            ([], "non-empty array"),
            ("src/**", "non-empty array"),
            ([False], "unsafe path"),
            (["src/**", "src/**"], "duplicate path"),
            (["docs/**"], "conflicting path"),
        ]
        cases.extend(
            ([pattern], "unsafe path")
            for pattern in (
                "../app", "/src/**", "C:/src/**", "src\\app.ts",
                "src/../app", "src//app", "src/./app", "src/*",
                "**", "*", "src/[ab]", "src/?", "src/\napp",
            )
        )
        for patterns, message in cases:
            with self.subTest(patterns=patterns):
                broken = copy.deepcopy(self.config)
                broken["paths"]["application"] = patterns
                with self.assertRaisesRegex(VerificationError, message):
                    validate_config(broken, self.schema)

    def test_unknown_path_category_and_missing_required_category_fail(self) -> None:
        broken = copy.deepcopy(self.config)
        broken["paths"]["unknown"] = broken["paths"].pop("application")
        with self.assertRaisesRegex(VerificationError, "paths must define"):
            validate_config(broken)
        del self.config["paths"]["tests"]
        with self.assertRaisesRegex(VerificationError, "paths must define"):
            validate_config(self.config)

    def test_application_schema_contract_drift_fails(self) -> None:
        for mutation in (
            lambda paths: paths["required"].append("application"),
            lambda paths: paths["properties"].pop("application"),
            lambda paths: paths["properties"].update(unknown={"type": "array"}),
            lambda paths: paths["properties"].update(application={"type": "array"}),
        ):
            schema = copy.deepcopy(self.schema)
            mutation(schema["properties"]["paths"])
            with self.subTest(schema=schema), self.assertRaisesRegex(
                VerificationError, "configuration schema"
            ):
                validate_schema_contract(schema)
        for field, value in (("minItems", 0), ("uniqueItems", False), ("type", "string")):
            schema = copy.deepcopy(self.schema)
            schema["$defs"]["pathPatterns"][field] = value
            with self.subTest(field=field), self.assertRaisesRegex(
                VerificationError, "path patterns"
            ):
                validate_schema_contract(schema)

    def test_missing_extra_and_duplicate_fields_fail(self) -> None:
        broken = copy.deepcopy(self.config)
        del broken["recovery"]
        with self.assertRaisesRegex(VerificationError, "keys must be exactly"):
            validate_config(broken)
        broken = copy.deepcopy(self.config)
        broken["unexpected"] = True
        with self.assertRaisesRegex(VerificationError, "keys must be exactly"):
            validate_config(broken)
        with self.assertRaisesRegex(VerificationError, "duplicate JSON object key"):
            json.loads('{"schema_version":1,"schema_version":1}', object_pairs_hook=_unique_object)

    def test_advisory_model_contract_and_commands_are_explicit(self) -> None:
        broken = copy.deepcopy(self.config)
        broken["model_preference"]["status"] = "enforced"
        with self.assertRaisesRegex(VerificationError, "must be advisory"):
            validate_config(broken)
        broken = copy.deepcopy(self.config)
        broken["project_commands"] = ["pytest"]
        with self.assertRaisesRegex(VerificationError, "argument array"):
            validate_config(broken)
        broken = copy.deepcopy(self.config)
        broken["project_commands"] = [["python", "scripts/verify.py"]]
        with self.assertRaisesRegex(VerificationError, "recursively"):
            validate_config(broken)
        broken["project_commands"] = [["bash", "-c", "pytest"]]
        with self.assertRaisesRegex(VerificationError, "shell text"):
            validate_config(broken)
        broken = copy.deepcopy(self.config)
        broken["paths"]["learning_index"] = "../outside/README.md"
        with self.assertRaisesRegex(VerificationError, "learning_index"):
            validate_config(broken)
        broken = copy.deepcopy(self.config)
        broken["project_commands"] = [["", "pytest"]]
        with self.assertRaisesRegex(VerificationError, "non-empty"):
            validate_config(broken)

    def test_unsafe_duplicate_and_conflicting_paths_fail(self) -> None:
        for unsafe in ("../outside", "/root", "docs/../../outside", "docs/*"):
            broken = copy.deepcopy(self.config)
            broken["paths"]["documentation"] = [unsafe]
            with self.subTest(unsafe=unsafe), self.assertRaisesRegex(VerificationError, "unsafe path"):
                validate_config(broken)

        broken = copy.deepcopy(self.config)
        broken["paths"]["documentation"] = ["docs/**", "docs/**"]
        with self.assertRaisesRegex(VerificationError, "duplicate path"):
            validate_config(broken)

        broken = copy.deepcopy(self.config)
        broken["paths"]["governance"].append("docs/**")
        with self.assertRaisesRegex(VerificationError, "conflicting path pattern"):
            validate_config(broken)

    def test_recovery_bounds_and_schema_drift_fail(self) -> None:
        broken = copy.deepcopy(self.config)
        broken["recovery"]["manual_repair_attempts_before_escalation"] = -1
        with self.assertRaisesRegex(VerificationError, "integer from 0 through 10"):
            validate_config(broken)
        schema = copy.deepcopy(self.schema)
        schema["additionalProperties"] = True
        with self.assertRaisesRegex(VerificationError, "reject unknown"):
            validate_schema_contract(schema)
        schema = copy.deepcopy(self.schema)
        schema["properties"]["model_preference"]["properties"]["status"]["const"] = "enforced"
        with self.assertRaisesRegex(VerificationError, "keep model preference advisory"):
            validate_schema_contract(schema)

    def test_yaml_syntax_errors_are_reported(self) -> None:
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            bad_workflow = root / ".github/workflows/bad.yml"
            bad_workflow.parent.mkdir(parents=True)
            bad_workflow.write_text("jobs: [unterminated\n", encoding="utf-8")
            with self.assertRaisesRegex(VerificationError, "invalid YAML"):
                validate_yaml_tree(root)


class CommandExecutionTests(unittest.TestCase):
    def test_commands_run_from_repo_root_without_shell(self) -> None:
        config = copy.deepcopy(load_json(CONFIG_PATH))
        config["project_commands"] = [[sys.executable, "-c", "print('ok')"]]
        runner = Mock(
            return_value=subprocess.CompletedProcess(
                args=config["project_commands"][0], returncode=0, stdout="ok\n"
            )
        )
        with patch.dict(
            os.environ,
            {
                "TEST_SECRET": "not-forwarded",
                "TEST_API_KEY": "not-forwarded",
                "AWS_ACCESS_KEY_ID": "not-forwarded",
                "SERVICE_AUTH": "not-forwarded",
                "DATABASE_URL": "not-forwarded",
            },
        ):
            with redirect_stdout(io.StringIO()):
                failures = run_project_commands(config, ROOT, runner=runner)
        self.assertEqual(failures, [])
        args, kwargs = runner.call_args
        self.assertEqual(args[0], config["project_commands"][0])
        self.assertEqual(kwargs["cwd"], ROOT)
        self.assertFalse(kwargs["shell"])
        self.assertEqual(kwargs["timeout"], 900)
        self.assertIsNone(kwargs["stdout"])
        self.assertEqual(kwargs["stderr"], subprocess.STDOUT)
        self.assertEqual(kwargs["env"]["AI_NATIVE_VERIFY_COMMAND_ACTIVE"], "1")
        self.assertNotIn("TEST_SECRET", kwargs["env"])
        for sensitive_name in ("TEST_API_KEY", "AWS_ACCESS_KEY_ID", "SERVICE_AUTH", "DATABASE_URL"):
            self.assertNotIn(sensitive_name, kwargs["env"])

    def test_scaffold_only_mode_never_claims_application_tests_passed(self) -> None:
        config = copy.deepcopy(load_json(CONFIG_PATH))
        config["project_commands"] = []
        message = verification_mode_message(config)
        self.assertEqual(
            message,
            "SCAFFOLD-ONLY: no project commands configured; application tests were not run.",
        )
        self.assertNotIn("application tests passed", message.lower())
        config["project_commands"] = [["pytest"]]
        self.assertTrue(verification_mode_message(config).startswith("APPLICATION-VERIFICATION:"))

    def test_real_failing_command_propagates_exit_status(self) -> None:
        config = copy.deepcopy(load_json(CONFIG_PATH))
        config["project_commands"] = [[sys.executable, "-c", "raise SystemExit(23)"]]
        with tempfile.TemporaryDirectory() as directory, redirect_stdout(io.StringIO()):
            failures = run_project_commands(config, Path(directory))
        self.assertEqual(failures, ["project command 1 exited with status 23"])

    def test_command_working_directory_is_the_project_root(self) -> None:
        config = copy.deepcopy(load_json(CONFIG_PATH))
        config["project_commands"] = [[
            sys.executable, "-c",
            "import os; from pathlib import Path; Path('cwd.txt').write_text(os.getcwd())",
        ]]
        with tempfile.TemporaryDirectory() as directory:
            output = io.StringIO()
            with redirect_stdout(output):
                failures = run_project_commands(config, Path(directory))
            self.assertEqual(failures, [])
            self.assertEqual((Path(directory) / "cwd.txt").read_text(), str(Path(directory)))

    def test_failure_timeout_and_start_errors_stop_before_later_commands(self) -> None:
        config = {"project_commands": [["first"], ["must-not-run"]]}
        cases = [
            (subprocess.CompletedProcess(["first"], 23), "exited with status 23"),
            (subprocess.TimeoutExpired(["first"], 900), "timed out after 900 seconds"),
            (FileNotFoundError("missing executable"), "could not start"),
        ]
        for outcome, message in cases:
            runner = Mock(
                **({"side_effect": outcome} if isinstance(outcome, Exception) else {"return_value": outcome})
            )
            with self.subTest(message=message), redirect_stdout(io.StringIO()) as output:
                failures = run_project_commands(config, ROOT, runner=runner)
            self.assertEqual(len(failures), 1)
            self.assertIn(message, failures[0])
            runner.assert_called_once()
            if not isinstance(outcome, Exception):
                self.assertIn("status 23 after ", output.getvalue())

    def test_real_command_output_is_visible_before_command_finishes(self) -> None:
        with tempfile.TemporaryDirectory() as directory:
            release = Path(directory) / "release"
            log = Path(directory) / "output.txt"
            command = (
                "import time; from pathlib import Path; "
                "print('LIVE-CHILD-OUTPUT', flush=True); deadline = time.monotonic() + 15\n"
                f"while not Path({str(release)!r}).exists() and time.monotonic() < deadline: time.sleep(0.02)\n"
                "raise SystemExit(23)"
            )
            config = {"project_commands": [[sys.executable, "-u", "-c", command]]}
            wrapper = (
                "from pathlib import Path; from scripts.verify import run_project_commands; "
                f"raise SystemExit(bool(run_project_commands({config!r}, Path.cwd())))"
            )
            with log.open("w", encoding="utf-8") as output:
                process = subprocess.Popen(
                    [sys.executable, "-u", "-c", wrapper], cwd=ROOT,
                    stdout=output, stderr=subprocess.STDOUT, text=True,
                )
                try:
                    deadline = time.monotonic() + 5
                    while time.monotonic() < deadline:
                        if "\nLIVE-CHILD-OUTPUT\n" in log.read_text(encoding="utf-8"):
                            break
                        time.sleep(0.02)
                    self.assertIn("\nLIVE-CHILD-OUTPUT\n", log.read_text(encoding="utf-8"))
                    self.assertIsNone(process.poll())
                finally:
                    release.touch()
                    try:
                        process.wait(timeout=10)
                    except subprocess.TimeoutExpired:
                        process.kill()
                        process.wait()
                self.assertEqual(process.returncode, 1)
            self.assertIn("exited with status 23", log.read_text(encoding="utf-8"))


class VerificationStageTests(unittest.TestCase):
    def test_stages_partition_every_configured_command_without_mutation(self) -> None:
        config = load_json(CONFIG_PATH)
        original = copy.deepcopy(config)
        checks = select_stage(config, "checks", None)["project_commands"]
        browser = select_stage(config, "browser", None)["project_commands"]
        self.assertEqual(checks + browser, config["project_commands"])
        self.assertEqual(len(checks), 4)
        self.assertEqual(len(browser), 1)
        sharded = select_stage(config, "browser", "2/4")["project_commands"]
        self.assertEqual(sharded, [browser[0] + ["--shard=2/4"]])
        self.assertEqual(select_stage(config, "all", None)["project_commands"], checks + [
            browser[0] + [f"--shard={index}/4", f"--output=test-results/local-shard-{index}"]
            for index in range(1, 5)
        ])
        self.assertEqual(config, original)

    def test_invalid_shards_and_changed_stage_boundaries_fail_closed(self) -> None:
        config = load_json(CONFIG_PATH)
        for shard in ("0/4", "5/4", "1/0", "x/4", "1/4 --grep skip", "1/4\n", ""):
            with self.subTest(shard=shard), self.assertRaises(VerificationError):
                select_stage(config, "browser", shard)
        for stage in ("all", "checks"):
            with self.subTest(stage=stage), self.assertRaises(VerificationError):
                select_stage(config, stage, "1/4")
        for commands in (
            [],
            config["project_commands"][:-1],
            config["project_commands"][::-1],
            config["project_commands"] + config["project_commands"][-1:],
        ):
            for stage in ("all", "checks", "browser"):
                with self.subTest(commands=commands, stage=stage), self.assertRaises(VerificationError):
                    select_stage({**config, "project_commands": commands}, stage, None)
        with self.assertRaisesRegex(VerificationError, "requires configured checks"):
            select_stage({**config, "project_commands": config["project_commands"][-1:]}, "all", None)

    def test_default_preserves_unstaged_projects_without_playwright(self) -> None:
        with tempfile.TemporaryDirectory() as directory, patch("scripts.verify.ROOT", Path(directory)):
            for commands in ([], [["pytest"]]):
                config = {"project_commands": commands}
                self.assertIs(select_stage(config, "all", None), config)

    def test_default_exit_is_nonzero_for_missing_boundary_or_failed_shard(self) -> None:
        config = load_json(CONFIG_PATH)
        original = config["project_commands"]
        for outcome, message in (
            (None, "exactly one final configured Playwright"),
            (subprocess.CompletedProcess([], 23), "exited with status 23"),
            (subprocess.TimeoutExpired([], 900), "timed out after 900 seconds"),
        ):
            commands = original[:-1] if outcome is None else original
            runner = Mock(side_effect=[
                *[subprocess.CompletedProcess([], 0) for _ in original],
                outcome,
            ])
            with (
                self.subTest(message=message),
                patch("scripts.verify.load_json", side_effect=[{**config, "project_commands": commands}, {}]),
                patch("scripts.verify.validate_config"),
                patch("scripts.verify.validate_scaffold"),
                patch("scripts.verify.run_tests", return_value=True),
                patch("scripts.verify.run_project_commands",
                      side_effect=lambda config, root: run_project_commands(config, root, runner)),
                patch("sys.stderr", new_callable=io.StringIO) as errors,
                redirect_stdout(io.StringIO()) as output,
            ):
                self.assertEqual(main([]), 2 if outcome is None else 1)
                self.assertIn(message, errors.getvalue())
                self.assertNotIn("PASS:", output.getvalue())
                if outcome is None:
                    runner.assert_not_called()
                else:
                    self.assertEqual(runner.call_count, len(original) + 1)
                    self.assertIn("--shard=2/4", runner.call_args.args[0])


if __name__ == "__main__":
    unittest.main()
