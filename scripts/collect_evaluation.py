#!/usr/bin/env python3
"""Collect a completed tablet evaluation run into curated, revision-bound evidence."""

import hashlib
import json
import shutil
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
RESULTS = ROOT / "test-results" / "evaluation"
DEST = ROOT / "docs" / "evaluation" / "evidence"


def main() -> None:
    report = json.loads((RESULTS.parent / "evaluation-report.json").read_text(encoding="utf-8"))
    stats = report["stats"]
    if stats["unexpected"] or stats["flaky"] or stats["expected"] != 9 or stats["skipped"] != 7:
        raise ValueError(f"Expected eight scenario runs and one catalog tour, got {stats}")
    observations = {}
    folders = {}
    for path in RESULTS.glob("*/observations.json"):
        data = json.loads(path.read_text(encoding="utf-8"))
        project = data["project"]
        if project in observations:
            raise ValueError(f"Duplicate observation: {project}")
        observations[project] = data
        folders[project] = path.parent
    expected = {f"{browser}-{size}" for browser in ("chromium", "webkit")
                for size in ("768x1024", "1024x768", "820x1180", "1180x820")}
    if set(observations) != expected:
        raise ValueError("Incomplete browser/viewport matrix")
    for data in observations.values():
        if sorted(data["scenarios"]) != [f"S{i:02}" for i in range(1, 13)]:
            raise ValueError("Incomplete scenario record")
    catalog_paths = list(RESULTS.glob("*/catalog.json"))
    if len(catalog_paths) != 1:
        raise ValueError("Expected exactly one completed catalog tour")
    catalog = json.loads(catalog_paths[0].read_text(encoding="utf-8"))
    revisions = {data["revision"] for data in observations.values()} | {catalog["revision"]}
    if len(revisions) != 1:
        raise ValueError("Mixed source revisions")
    selections = [
        ("webkit-768x1024", "entry-viewport", "entry-768x1024"),
        ("webkit-1024x768", "knight-before-help", "knight-1024x768"),
        ("webkit-1180x820", "mechanic-pawn", "pawn-1180x820"),
    ]
    selections += [("webkit-820x1180", name, f"{name}-820x1180") for name in (
        "today", "piece", "coordinate", "repeated-mistakes", "demonstration", "first-trophy",
        "daily-complete", "mastery-completion", "castle", "mastery-evidence", "route-restarted",
        "return-after-break", "worlds", "no-voice", "grownups", "journal",
        "mechanic-rook", "mechanic-bishop", "mechanic-danger", "mechanic-fork",
    )]
    for project, source, _ in selections:
        if not (folders[project] / f"{source}.png").is_file():
            raise ValueError(f"Missing screenshot {project}/{source}")
    DEST.mkdir(parents=True, exist_ok=True)
    images = []
    for project, source, name in selections:
        target = DEST / f"{name}.png"
        shutil.copyfile(folders[project] / f"{source}.png", target)
        images.append({"file": target.name, "project": project,
                       "sha256": hashlib.sha256(target.read_bytes()).hexdigest()})
    shutil.copyfile(catalog_paths[0], DEST / "catalog.json")
    sources = [path for folder in ("src", "content") for path in (ROOT / folder).rglob("*") if path.is_file()]
    manifest = {
        "applicationRevision": revisions.pop(),
        "captureNote": "Application unchanged; new evaluation tooling was uncommitted at capture. This is historical product evidence, not final-PR verification.",
        "command": r"npx playwright test --config tests\evaluation\playwright.config.ts",
        "results": {key: stats[key] for key in ("expected", "unexpected", "flaky", "skipped")},
        "browsers": "Playwright Chromium and WebKit, touch enabled; not physical devices",
        "observations": dict(sorted(observations.items())),
        "screenshots": images,
        "applicationSourceSha256": {path.relative_to(ROOT).as_posix(): hashlib.sha256(path.read_bytes()).hexdigest()
                                    for path in sorted(sources)},
    }
    (DEST / "manifest.json").write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")
    print(f"Collected {len(observations)} project records, {len(images)} screenshots, {len(catalog['inventory'])} missions")


if __name__ == "__main__":
    main()
