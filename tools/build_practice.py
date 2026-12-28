"""Builds everything the site takes from practice/ and reference/.

    python3 tools/build_practice.py           write the files
    python3 tools/build_practice.py --check   exit with 1 if the files are out of date

The result is the same on every system: dates in the archive are fixed, files are stored
without compression, and line ends are always LF.
"""

import argparse
import io
import json
import subprocess
import sys
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PRACTICE = ROOT / "practice"
REFERENCE = ROOT / "reference"
CONTROL = REFERENCE / "control-logs.jsonl"

# Only these files get into the archive, so nothing of the answer can slip in.
PRACTICE_FILES = (
    ".gitignore",
    "AGENTS.md",
    "CLAUDE.md",
    "README.md",
    "allowed_hosts.txt",
    "expected.md",
    "find_software.py",
    "logs/training.jsonl",
    "test_find_software.py",
)
SOLUTIONS = {
    "solution": "solution.py",
    "substring": "wrong_substring.py",
    "case": "wrong_case.py",
    "domain": "wrong_domain.py",
    "blank": "wrong_blank.py",
}
FIXED_DATE = (2026, 1, 1, 0, 0, 0)


def read_text(path):
    """Bytes of a text file with LF line ends: Git in Windows may have changed them."""
    return path.read_bytes().replace(b"\r\n", b"\n")


def build_archive():
    buffer = io.BytesIO()
    with zipfile.ZipFile(buffer, "w", zipfile.ZIP_STORED) as archive:
        for name in PRACTICE_FILES:
            item = zipfile.ZipInfo(f"practice/{name}", FIXED_DATE)
            item.create_system = 3  # Unix, otherwise the archive depends on the system
            item.external_attr = 0o100644 << 16
            archive.writestr(item, read_text(PRACTICE / name))
    return buffer.getvalue()


def control_output(script, *options):
    """Output of a script on the control logs."""
    command = [sys.executable, "-B", str(script), "--input", str(CONTROL), *options]
    result = subprocess.run(command, stdout=subprocess.PIPE, encoding="utf-8", check=True)
    return result.stdout


def sections(output):
    """The two lists of names as JavaScript."""
    lines = output.splitlines()
    border = lines.index("CHECK MANUALLY")
    value = json.dumps({"report": lines[1:border], "manual": lines[border + 1:]}, indent=2)
    return value.replace("\n", "\n  ")  # it stands inside a function


def build_answer(output, without_list):
    """The script that gives the site the right answer."""
    return (
        "// Made by tools/build_practice.py from reference/ and practice/: do not edit.\n"
        "// The right output for control-logs.jsonl. The names are spelled as in the output of the script.\n"
        "(function (Course) {\n"
        "  'use strict';\n\n"
        f"  Course.controlAnswer = {sections(output)};\n\n"
        "  // What the script prints when the list is not used: the reader forgot --allowed, or it does not work.\n"
        f"  Course.controlWithoutList = {sections(without_list)};\n"
        "})(globalThis.Course = globalThis.Course || {});\n"
    )


def build():
    """Returns {path: content} for every file that is built."""
    allowed = ("--allowed", str(PRACTICE / "allowed_hosts.txt"))
    outputs = {name: control_output(REFERENCE / script, *allowed) for name, script in SOLUTIONS.items()}
    without_list = control_output(PRACTICE / "find_software.py")
    return {
        "downloads/practice.zip": build_archive(),
        "downloads/control-logs.jsonl": read_text(CONTROL),
        "assets/js/content/control-answer.js": build_answer(outputs["solution"], without_list).encode(),
        "tests/fixtures/control-outputs.json": (json.dumps(outputs, indent=2) + "\n").encode(),
    }


def is_current(path, content):
    if not path.exists():
        return False
    return (path.read_bytes() if path.suffix == ".zip" else read_text(path)) == content


def main():
    parser = argparse.ArgumentParser(description="Build the practice project for the site.")
    parser.add_argument("--check", action="store_true", help="only check that the files are up to date")
    arguments = parser.parse_args()

    old = {name: content for name, content in build().items() if not is_current(ROOT / name, content)}
    if arguments.check:
        if old:
            sys.exit("Out of date: " + ", ".join(old) + ". Run: python3 tools/build_practice.py")
        return
    for name, content in old.items():
        path = ROOT / name
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(content)
        print("written:", name)


if __name__ == "__main__":
    main()
