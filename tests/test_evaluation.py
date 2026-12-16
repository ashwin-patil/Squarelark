"""Check internal consistency of the historical evaluation, not child-usability claims."""

import hashlib
import json
import re
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DOCS = ROOT / "docs" / "evaluation"


class EvaluationEvidenceTests(unittest.TestCase):
    def test_curriculum_matches_captured_catalog_without_duplicates(self):
        catalog = json.loads((DOCS / "evidence" / "catalog.json").read_text(encoding="utf-8"))
        ids = [row["id"] for row in catalog["inventory"]]
        rows = re.findall(r"^\| ((?:piece|square|knight|rook|bishop|danger|fork|pawn)-\d+) ",
                          (DOCS / "03_CURRICULUM_AUDIT.md").read_text(encoding="utf-8"), re.MULTILINE)
        self.assertEqual(len(ids), len(set(ids)))
        self.assertCountEqual(ids, rows)
        self.assertTrue(all(row["runtimeCompleted"] for row in catalog["inventory"]))

    def test_scenario_evidence_and_screenshots_are_complete_and_intact(self):
        manifest = json.loads((DOCS / "evidence" / "manifest.json").read_text(encoding="utf-8"))
        expected = {f"{browser}-{size}" for browser in ("chromium", "webkit")
                    for size in ("768x1024", "1024x768", "820x1180", "1180x820")}
        self.assertEqual(set(manifest["observations"]), expected)
        for data in manifest["observations"].values():
            self.assertCountEqual(data["scenarios"], [f"S{i:02}" for i in range(1, 13)])
            self.assertEqual(data["revision"], manifest["applicationRevision"])
        for image in manifest["screenshots"]:
            self.assertIn(image["project"], expected)
            path = DOCS / "evidence" / image["file"]
            self.assertEqual(hashlib.sha256(path.read_bytes()).hexdigest(), image["sha256"])

    def test_local_document_links_and_proposal_references_resolve(self):
        backlog = (DOCS / "07_IMPLEMENTATION_BACKLOG.md").read_text(encoding="utf-8")
        ids = re.findall(r"^\| (B\d+) /", backlog, re.MULTILINE)
        self.assertEqual(len(ids), len(set(ids)))
        for document in DOCS.glob("*.md"):
            text = document.read_text(encoding="utf-8")
            for ref in re.findall(r"\bB\d{2}\b", text):
                self.assertIn(ref, ids, f"{document.name}: {ref}")
            for link in re.findall(r"\]\(([^)]+)\)", text):
                if link.startswith(("https://", "http://", "#")):
                    continue
                path = (document.parent / link.split("#", 1)[0]).resolve()
                self.assertTrue(path.is_file(), f"{document.name}: {link}")
        games = re.findall(r"^\| (G\d+) ", (DOCS / "04_GAME_MECHANICS_PROPOSALS.md").read_text(encoding="utf-8"), re.MULTILINE)
        self.assertGreaterEqual(len(set(games)), 10)

    def test_partial_scorecards_use_only_scored_weight(self):
        text = (DOCS / "01_MVP_EVALUATION.md").read_text(encoding="utf-8")
        rows = re.findall(r"^\| [^|\n]+ \| (\d+) \| (\d+|Unverified) \| (\d+|Unverified) \| (\d+|Unverified) \|", text, re.MULTILINE)
        self.assertEqual(sum(int(row[0]) for row in rows), 100)
        totals = []
        for persona in range(1, 4):
            scored = [(int(row[0]), int(row[persona])) for row in rows if row[persona] != "Unverified"]
            self.assertTrue(all(1 <= value <= 10 for _, value in scored))
            coverage = sum(weight for weight, _ in scored)
            self.assertIn(f"**{coverage} scored / 100**", text)
            totals.append(f"**{sum(weight * value for weight, value in scored) / coverage:.2f}**")
        summary = next(line for line in text.splitlines() if line.startswith("| **Partial weighted assessment**"))
        for total in totals:
            self.assertIn(total, summary)


if __name__ == "__main__":
    unittest.main()
