"""Exercise the published verification panel with local, synthetic GitHub records."""
import json
from pathlib import Path
import re
import sys
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parent))
from refresh_verification import refresh

ROOT = Path(__file__).resolve().parents[2]
HTML = (ROOT / "target-pebbling-conjecture/index.html").read_text(encoding="utf-8")
CURRENT = json.loads((ROOT / ".github/verification.json").read_bytes())
SIX = ("leanchecker_fresh_exit", "lean4lean_exit", "nanoda_exit", "con_leche_exit",
       "con_ron_exit", "leanchecker_paranoid_exit")
EXTRA = ("con_agua_exit", "doppio_exit", "soulgem_exit", "comparator_exit")


def sample(**changes):
    run = {key: value for key, value in CURRENT.items() if key != "checks"}
    run.update(id=CURRENT["id"] + 1, run_number=CURRENT["run_number"] + 1, run_attempt=1,
               event="schedule", head_sha="ab" * 20, verified_at_utc="2031-02-03T04:46:05Z",
               updated_at="2031-02-03T04:46:08Z")
    run.update(changes)
    extra = dict.fromkeys(EXTRA, 0)
    extra.update(soulgem_unproved=0, negative_controls_passed=True,
                 theorem_names=["GP.Game.example92", "GP.Game.refutation"])
    audit = dict(verified_at_utc=run["verified_at_utc"], additional_checks=extra,
                 external_checkers=dict.fromkeys(SIX, 0))
    return {"run": run, "audit": audit}


def encode(record):
    receipt = json.dumps(record, sort_keys=True, indent=2) + "\n"
    checks = {}
    for line, text in enumerate(receipt.splitlines(), 1):
        match = re.fullmatch(r'      "(\w+)": (true|false|\d+),?', text)
        if match:
            checks[match[1]] = {"line": line, "value": json.loads(match[2])}
    return {**record["run"], "checks": checks}, receipt


class RefreshTests(unittest.TestCase):
    def test_publication_and_retries(self):
        latest, receipt = encode(sample())
        page = refresh(HTML, CURRENT, latest, receipt)
        number, run_id = latest["run_number"], latest["id"]
        record = f"https://github.com/wlundberg/target-pebbling-lean4/blob/verification-history/runs/{run_id}-1.json"
        for value in (f'data-run-id="{run_id}"', f'data-run-number="{number}"', f'data-sha="{latest["head_sha"]}"',
                      f"Run #{number} log", f"/actions/runs/{run_id}/attempts/1", "3 February 2031",
                      "<code>abababa</code>", f'href="{record}"', f"Proof checks for run {number}, attempt 1"):
            self.assertIn(value, page)
        for key in SIX + EXTRA:
            line = latest["checks"][key]["line"]
            self.assertIn(f'data-check="{key}" href="{record}#L{line}"', page)
        self.assertEqual(refresh(page, latest, latest, receipt), page)
        retry, second = encode(sample(run_attempt=2))
        revised = refresh(page, latest, retry, second)
        self.assertIn(f"/actions/runs/{run_id}/attempts/2", revised)
        self.assertIn(f"/runs/{run_id}-2.json#L", revised)
        self.assertNotIn(record, revised)
        self.assertEqual(refresh(revised, retry, latest, receipt), revised)
        older = sample(id=CURRENT["id"] - 1, run_number=CURRENT["run_number"] - 1, run_attempt=20)
        self.assertEqual(refresh(HTML, CURRENT, *encode(older)), HTML)

    def test_invalid_metadata(self):
        for change in (dict(status="in_progress"), dict(conclusion="failure"), dict(event="pull_request"),
                       dict(id=True), dict(run_attempt=0), dict(head_sha="main"), dict(verified_at_utc="invalid"),
                       dict(run_number=CURRENT["run_number"], id=CURRENT["id"], head_sha="cd" * 20),
                       dict(run_number=CURRENT["run_number"], head_sha=CURRENT["head_sha"])):
            with self.subTest(change=change), self.assertRaises(ValueError):
                refresh(HTML, CURRENT, *encode(sample(**change)))

    def test_failed_or_missing_results(self):
        for key in SIX + EXTRA + ("soulgem_unproved", "negative_controls_passed", "theorem_names"):
            for missing in (True, False):
                record = sample()
                section = record["audit"]["external_checkers" if key in SIX else "additional_checks"]
                if missing:
                    del section[key]
                else:
                    section[key] = {"theorem_names": ["GP.Game.other", "GP.Game.refutation"],
                                    "negative_controls_passed": False}.get(key, 1)
                with self.subTest(key=key, missing=missing), self.assertRaises(ValueError):
                    refresh(HTML, CURRENT, *encode(record))

    def test_mismatched_receipt_or_layout(self):
        latest, receipt = encode(sample())
        for wrong in (receipt.replace('"nanoda_exit": 0', '"nanoda_exit": 1'),
                      receipt.replace("GP.Game.example92", "GP.Game.other"),
                      receipt.replace(latest["head_sha"], "ef" * 20)):
            with self.assertRaises(ValueError):
                refresh(HTML, CURRENT, latest, wrong)
        for line in (0, 1, latest["checks"]["doppio_exit"]["line"]):
            altered, _ = encode(sample())
            altered["checks"]["nanoda_exit"]["line"] = line
            with self.assertRaises(ValueError):
                refresh(HTML, CURRENT, altered, receipt)
        altered, _ = encode(sample())
        fields = altered["checks"]
        fields["nanoda_exit"], fields["doppio_exit"] = fields["doppio_exit"], fields["nanoda_exit"]
        with self.assertRaises(ValueError):
            refresh(HTML, CURRENT, altered, receipt)
        with self.assertRaises(ValueError):
            refresh(HTML, CURRENT, latest, "\n" + receipt)
        for page in (HTML.replace('data-check="nanoda_exit"', 'data-check="doppio_exit"'),
                     HTML.replace('class="log-link"', 'class="other"')):
            with self.assertRaises(ValueError):
                refresh(page, CURRENT, latest, receipt)


if __name__ == "__main__":
    unittest.main()
