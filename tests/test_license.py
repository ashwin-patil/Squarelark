"""Check the published license and its entry points without network access."""

import hashlib
import json
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


class LicenseTests(unittest.TestCase):
    def test_root_license_matches_spdx_with_project_notice(self):
        text = (ROOT / "LICENSE").read_text(encoding="utf-8")
        notice = "Copyright (c) 2026 Squarelark contributors"
        self.assertIn(notice, text)
        template = text.replace(notice, "Copyright (c) <year> <copyright holders>")
        # SPDX license-list-data text/MIT.txt, blob d817195dad53ec992418c28ffca5fbd1cd86502a.
        self.assertEqual(hashlib.sha256(template.encode()).hexdigest(),
                         "b05785f9f18e6716bab63424b11454513b9943a222595b70411009202fc592b5")

    def test_private_package_and_readme_point_to_the_same_license(self):
        package = json.loads((ROOT / "package.json").read_text(encoding="utf-8"))
        lock = json.loads((ROOT / "package-lock.json").read_text(encoding="utf-8"))
        self.assertIs(package["private"], True)
        self.assertEqual(package["license"], "MIT")
        self.assertEqual(lock["packages"][""]["license"], package["license"])

        readme = (ROOT / "README.md").read_text(encoding="utf-8")
        self.assertRegex(readme, r'<a href="LICENSE">\s*<img alt="License: MIT" '
                                 r'src="https://img\.shields\.io/badge/license-MIT-[^"]+">')
        section = readme.split("## License\n", 1)[1]
        for target in ("LICENSE", "public/chess-js-license.txt", "docs/images/THIRD_PARTY_NOTICES.txt"):
            self.assertIn(f"]({target})", section)
            self.assertTrue((ROOT / target).is_file(), target)
