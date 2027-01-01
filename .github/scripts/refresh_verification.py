"""Refresh the static paper page from one revision of the public proof archive."""
from datetime import datetime
import json
from pathlib import Path
import re
import subprocess

ROOT = Path(__file__).resolve().parents[2]
PAGE = ROOT / "target-pebbling-conjecture/index.html"
SNAPSHOT = ROOT / ".github/verification.json"
REPO = "https://github.com/wlundberg/target-pebbling-lean4"
CHECKS = ("leanchecker_fresh_exit", "lean4lean_exit", "nanoda_exit", "con_leche_exit",
          "con_ron_exit", "leanchecker_paranoid_exit", "con_agua_exit", "doppio_exit",
          "soulgem_exit", "comparator_exit")
FIELDS = (*CHECKS, "soulgem_unproved", "negative_controls_passed")


def require(ok, message):
    if not ok:
        raise ValueError(message)


def validate(run):
    require(isinstance(run, dict) and set(run) == {
        "id", "run_number", "run_attempt", "head_sha", "status", "conclusion", "event",
        "updated_at", "verified_at_utc", "checks"
    }, "Unexpected verification summary")
    require(run["status"] == "completed" and run["conclusion"] == "success"
            and run["event"] in ("push", "schedule", "workflow_dispatch"), "Not a verified main run")
    for key in ("id", "run_number", "run_attempt"):
        require(type(run[key]) is int and run[key] > 0, "Invalid run identifier")
    require(isinstance(run["head_sha"], str) and re.fullmatch("[a-f0-9]{40}", run["head_sha"]),
            "Invalid source revision")
    for key in ("verified_at_utc", "updated_at"):
        require(isinstance(run[key], str) and re.fullmatch(
            r"\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?(?:Z|\+00:00)", run[key]), "Invalid timestamp")
        datetime.fromisoformat(run[key].replace("Z", "+00:00"))
    checks = run["checks"]
    require(isinstance(checks, dict) and set(checks) == set(FIELDS), "Incomplete verification")
    seen = set()
    for key in FIELDS:
        field = checks[key]
        require(isinstance(field, dict) and set(field) == {"line", "value"}, f"Invalid {key}")
        line, value = field["line"], field["value"]
        require(type(line) is int and line > 0 and line not in seen, "Invalid line number")
        seen.add(line)
        require(value is True if key == "negative_controls_passed" else type(value) is int and value == 0,
                f"Unsuccessful {key}")
    return run["run_number"], run["run_attempt"]


def check_receipt(run, receipt):
    data = json.loads(receipt)
    require(isinstance(data, dict) and data.get("run") == {k: v for k, v in run.items() if k != "checks"},
            "Archive run metadata mismatch")
    audit = data.get("audit")
    require(isinstance(audit, dict) and audit.get("verified_at_utc") == run["verified_at_utc"],
            "Mismatched audit timestamp")
    native = audit.get("additional_checks")
    require(isinstance(native, dict) and native.get("theorem_names") ==
            ["GP.Game.example92", "GP.Game.refutation"], "Unexpected theorem comparison")
    lines = receipt.splitlines()
    for key in FIELDS:
        field = run["checks"][key]
        group = audit.get("external_checkers") if key in CHECKS[:6] else native
        expected = json.dumps(field["value"])
        require(isinstance(group, dict) and json.dumps(group.get(key)) == expected,
                f"Missing or unsuccessful {key}")
        line = field["line"]
        require(line <= len(lines) and lines[line - 1].strip().rstrip(",") == f'"{key}": {expected}',
                f"Wrong evidence link for {key}")


def fragments(run):
    number, attempt, sha = run["run_number"], run["run_attempt"], run["head_sha"]
    stamp = datetime.fromisoformat(run["verified_at_utc"].replace("Z", "+00:00"))
    date = stamp.strftime("%d %B %Y").lstrip("0")
    iso = stamp.isoformat(timespec="milliseconds").replace("+00:00", "Z")
    record = f"{REPO}/blob/verification-history/runs/{run['id']}-{attempt}.json"
    log = f"{REPO}/actions/runs/{run['id']}/attempts/{attempt}"
    attrs = f'data-run-number="{number}" data-attempt="{attempt}"'
    yield f'data-run-id="{run["id"]}" data-sha="{sha}" {attrs}'
    yield f'<time datetime="{iso}">{date}</time>'
    yield f'Commit <code>{sha[:7]}</code>'
    yield f'class="record-link" {attrs} href="{record}"'
    yield f'class="log-link" href="{log}"><span>Run #{number} log</span>'
    yield f'Fallback · Run #{number} · attempt {attempt} · {date}'
    yield f'aria-label="Proof checks for run {number}, attempt {attempt}"'
    for key in CHECKS:
        yield f'data-check="{key}" href="{record}#L{run["checks"][key]["line"]}"'


def refresh(html, current, latest, receipt):
    old, new = validate(current), validate(latest)
    check_receipt(latest, receipt)
    if new[0] == old[0]:
        require(all(latest[k] == current[k] for k in ("id", "head_sha")), "Conflicting run identity")
    if new < old:
        return html
    require(new > old or latest == current, "Conflicting results for the same attempt")
    # Require the known snapshot in every location before replacing any file.
    require(html.count("data-check=") == len(CHECKS), "Unexpected checker table")
    for before, after in zip(fragments(current), fragments(latest)):
        require(html.count(before) == 1, f"Unexpected verification markup for {before}")
        html = html.replace(before, after)
    return html


def main():
    # Read JSON only. No cross-repository write access and no checkout of proof code.
    subprocess.run(["git", "fetch", "-q", "--depth=1", "--no-tags", "--no-recurse-submodules",
                    REPO + ".git", "refs/heads/verification-history"], cwd=ROOT, check=True)

    def read(name):
        return subprocess.check_output(["git", "show", "FETCH_HEAD:" + name], cwd=ROOT).decode()

    current = json.loads(SNAPSHOT.read_text(encoding="utf-8"))
    latest = json.loads(read("last-success.json"))
    validate(latest)
    receipt = read(f"runs/{latest['id']}-{latest['run_attempt']}.json")
    html = PAGE.read_text(encoding="utf-8")
    updated = refresh(html, current, latest, receipt)
    if updated != html:
        PAGE.write_text(updated, encoding="utf-8")
        SNAPSHOT.write_text(json.dumps(latest, indent=2, sort_keys=True) + "\n", encoding="utf-8")
        print(f"Updated fallback to run #{latest['run_number']}, attempt {latest['run_attempt']}")
    else:
        print("No newer verified result")


if __name__ == "__main__":
    main()
