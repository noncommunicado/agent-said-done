"""Checks the practice project, its reference solution and the files built from them.

Run from the repository root: python3 -m unittest tests/test_reference.py
"""

import importlib.util
import io
import json
import os
import shutil
import subprocess
import sys
import tempfile
import unittest
import zipfile
from pathlib import Path

sys.dont_write_bytecode = True

ROOT = Path(__file__).resolve().parent.parent
PRACTICE = ROOT / "practice"
REFERENCE = ROOT / "reference"
SCRIPT = PRACTICE / "find_software.py"
SOLUTION = REFERENCE / "solution.py"
CONTROL = REFERENCE / "control-logs.jsonl"
ALLOWED = PRACTICE / "allowed_hosts.txt"
WRONG = ("substring", "case", "domain", "blank")
BUILD = ROOT / "tools" / "build_practice.py"

# What a careful learner adds to expected.md before talking to the agent.
LEARNER_ROWS = (
    "| ADM-01 | NetPult 5.1, успешно | молчать | Есть в списке |\n"
    "| ADM-011 | NetPult 5.0, успешно | сообщить | Нет в списке |\n"
    "| ADM-02.runo.example | NetPult 4.9, успешно | молчать | Есть в списке |\n"
    "| ADM-03 | NetPult без версии, успешно | молчать | Есть в списке |\n"
)


def load(path):
    spec = importlib.util.spec_from_file_location(path.stem, path)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def run(script, *arguments, cwd=ROOT, **environment):
    env = {**os.environ, "PYTHONDONTWRITEBYTECODE": "1", **environment}
    return subprocess.run(
        [sys.executable, str(script), *map(str, arguments)],
        cwd=str(cwd), env=env, stdout=subprocess.PIPE, stderr=subprocess.PIPE,
        encoding="utf-8", errors="replace",
    )


def record(host, version="5.1", **fields):
    return {
        "host.name": host, "event.code": "1033", "package.name": "NetPult",
        "package.version": version, "install.status": 0, **fields,
    }


class Folder(unittest.TestCase):
    """Gives every test its own folder with a space and Cyrillic letters in the path."""

    def setUp(self):
        temporary = tempfile.TemporaryDirectory()
        self.addCleanup(temporary.cleanup)
        self.folder = Path(temporary.name) / "Учебный проект"
        self.folder.mkdir()

    def write(self, name, content):
        path = self.folder / name
        path.write_bytes(content if isinstance(content, bytes) else content.encode("utf-8"))
        return path

    def logs(self, *records):
        return self.write("логи.jsonl", "".join(json.dumps(item) + "\n" for item in records))

    def output(self, script, *arguments, **options):
        result = run(script, *arguments, **options)
        self.assertEqual(result.returncode, 0, result.stderr)
        return result.stdout

    def solve(self, hosts, allowed):
        """Runs the solution; hosts are records or names, allowed is the content of the list."""
        records = [record(item) if isinstance(item, str) else item for item in hosts]
        return self.output(SOLUTION, "--input", self.logs(*records), "--allowed", self.write("список.txt", allowed))


class Solution(Folder):
    def test_allowed_hosts(self):
        hosts = ["adm-01", "ADM-01.runo.example", "ADM-02", "ADM-03", "ADM-011", "PC-101"]
        self.assertEqual(
            self.solve(hosts, "ADM-01\n\nadm-02\nADM-03.runo.example\n"),
            "REPORT\nADM-011\nPC-101\nCHECK MANUALLY\n",
        )

    def test_notepad_file(self):
        allowed = b"\xef\xbb\xbfADM-01\r\n\r\nadm-02\r\n"
        self.assertEqual(self.solve(["ADM-01", "ADM-02", "PC-101"], allowed), "REPORT\nPC-101\nCHECK MANUALLY\n")

    def test_list_applies_to_manual(self):
        hosts = [record("ADM-02", None), record("PC-101", None)]
        self.assertEqual(self.solve(hosts, "adm-02\n"), "REPORT\nCHECK MANUALLY\nPC-101\n")

    def test_empty_list_excludes_nobody(self):
        for allowed in ("", "\n", "  \r\n\t\r\n"):
            with self.subTest(allowed=allowed):
                self.assertEqual(self.solve(["PC-101"], allowed), "REPORT\nPC-101\nCHECK MANUALLY\n")

    def test_without_the_list_works_as_before(self):
        self.assertEqual(
            self.output(SOLUTION, "--input", CONTROL),
            self.output(SCRIPT, "--input", CONTROL),
        )

    def test_missing_list_is_an_error(self):
        result = run(SOLUTION, "--input", CONTROL, "--allowed", self.folder / "нет.txt")
        self.assertEqual((result.returncode, result.stdout), (1, ""))
        self.assertIn("Cannot read", result.stderr)


class ControlLogs(Folder):
    def outputs(self):
        scripts = {"solution": SOLUTION, **{name: REFERENCE / f"wrong_{name}.py" for name in WRONG}}
        return {
            name: self.output(script, "--input", CONTROL, "--allowed", ALLOWED)
            for name, script in scripts.items()
        }

    def test_forty_records(self):
        records, skipped = load(SCRIPT).load_records(CONTROL)
        self.assertEqual((len(records), skipped), (40, 0))

    def test_wrong_solutions_fail(self):
        outputs = self.outputs()
        self.assertEqual(len(set(outputs.values())), len(outputs), "every solution must have its own output")

    def test_wrong_solutions_differ_by_names_the_site_compares(self):
        # The site lowers names and cuts them at the first dot, so the difference must survive that.
        def names(text):
            report, manual = text.split("CHECK MANUALLY")
            return tuple(frozenset(n.lower().split(".")[0] for n in part.split()) for part in (report, manual))
        outputs = {name: names(text) for name, text in self.outputs().items()}
        self.assertEqual(len(set(outputs.values())), len(outputs))

    def test_unchanged_script_fails(self):
        self.assertNotEqual(self.output(SCRIPT, "--input", CONTROL), self.outputs()["solution"])

    def test_list_only_for_report_fails(self):
        with_list = self.outputs()["solution"].split("CHECK MANUALLY")[1]
        without_list = self.output(SCRIPT, "--input", CONTROL).split("CHECK MANUALLY")[1]
        self.assertNotEqual(with_list, without_list)


class PracticeScript(Folder):
    def test_functions(self):
        script = load(SCRIPT)
        self.assertEqual(script.parse_version("5.10"), (5, 10))
        self.assertEqual(script.parse_version(" 5.1.3 "), (5, 1, 3))
        for text in (None, "", "unknown", "5.", "5.x", "-5.1", "5.²", 5.1):
            with self.subTest(text=text):
                self.assertIsNone(script.parse_version(text))
        self.assertEqual(script.find([record("PC-2"), record("PC-1"), record("PC-3", None)]), (["PC-1", "PC-2"], ["PC-3"]))
        self.assertEqual(script.format_output(["PC-1"], ["PC-3"]), "REPORT\nPC-1\nCHECK MANUALLY\nPC-3")

    def test_unreadable_lines_are_counted(self):
        lines = ["{", "[]", "7", '{"event.code": "1033"}', '{"host.name": null}', "", json.dumps(record("PC-1"))]
        result = run(SCRIPT, "--input", self.write("логи.jsonl", "\n".join(lines)))
        self.assertEqual(result.stdout, "REPORT\nPC-1\nCHECK MANUALLY\n")
        self.assertEqual(result.stderr, "Skipped lines: 5\n")

    def test_windows_file(self):
        text = "\r\n".join(json.dumps(record(host)) for host in ("PC-1", "PC-2"))
        logs = self.write("логи.jsonl", b"\xef\xbb\xbf" + text.encode("utf-8"))
        result = run(SCRIPT, "--input", logs)
        self.assertEqual((result.stdout, result.stderr), ("REPORT\nPC-1\nPC-2\nCHECK MANUALLY\n", ""))

    def test_line_in_another_encoding(self):
        good = json.dumps(record("PC-1")).encode()
        logs = self.write("логи.jsonl", '{"host.name": "ПК'.encode("cp1251") + b"\n" + good)
        self.assertEqual(self.output(SCRIPT, "--input", logs), "REPORT\nPC-1\nCHECK MANUALLY\n")

    def test_old_consoles(self):
        logs = self.logs(record("PC-1"), record("ПК-\u4e00"))
        for encoding in ("cp866", "cp1251", "ascii"):
            with self.subTest(encoding=encoding):
                output = self.output(SCRIPT, "--input", logs, PYTHONIOENCODING=encoding, PYTHONUTF8="0")
                self.assertEqual(output.splitlines()[:2], ["REPORT", "PC-1"])
                missing = run(SCRIPT, "--input", self.folder / "нет.jsonl", PYTHONIOENCODING=encoding)
                self.assertEqual(missing.returncode, 1)
                self.assertTrue(missing.stderr.startswith("Cannot read"), missing.stderr)
                self.assertNotIn("Traceback", missing.stderr)

    def test_readme_shows_the_real_output(self):
        output = self.output(SCRIPT, "--input", PRACTICE / "logs" / "training.jsonl")
        readme = (PRACTICE / "README.md").read_text(encoding="utf-8")
        self.assertIn(f"```text\n{output}```\n", readme)

    def test_from_another_folder(self):
        copy = self.folder / "practice"
        shutil.copytree(PRACTICE, copy, ignore=shutil.ignore_patterns("__pycache__"))
        expected = self.output(SCRIPT, "--input", PRACTICE / "logs" / "training.jsonl")
        self.assertEqual(
            self.output(copy / "find_software.py", "--input", "practice/logs/training.jsonl", cwd=self.folder), expected
        )


class PracticeTests(Folder):
    """Runs the tests of the practice project the way the learner does."""

    def project(self, script=SCRIPT, rows="", edit=lambda data: data):
        copy = self.folder / "practice"
        if copy.exists():
            shutil.rmtree(copy)
        shutil.copytree(PRACTICE, copy, ignore=shutil.ignore_patterns("__pycache__"))
        shutil.copy(SOLUTION, copy / "solution.py")  # the wrong solutions change it
        shutil.copy(script, copy / "find_software.py")
        table = copy / "expected.md"
        table.write_bytes(edit(table.read_bytes().replace(b"\r\n", b"\n") + rows.encode("utf-8")))
        return copy

    def unittest(self, folder, **environment):
        result = run("-m", "unittest", cwd=folder, **environment)
        return result.returncode, result.stderr

    def test_ready_project_passes(self):
        code, text = self.unittest(self.project())
        self.assertEqual(code, 0, text)
        self.assertIn("Ran 9 tests", text)

    def test_rows_of_the_learner_fail_before_the_agent(self):
        code, text = self.unittest(self.project(rows=LEARNER_ROWS))
        self.assertEqual(code, 1)
        self.assertIn("ADM-01: ожидание «молчать», факт «сообщить»", text)
        self.assertIn("ADM-03: ожидание «молчать», факт «проверить вручную»", text)
        self.assertIn("--allowed", text)
        self.assertNotIn("ADM-011:", text)

    def test_solution_passes(self):
        code, text = self.unittest(self.project(SOLUTION, LEARNER_ROWS))
        self.assertEqual(code, 0, text)

    def test_wrong_solutions_are_caught(self):
        for name in WRONG:
            with self.subTest(name=name):
                code, text = self.unittest(self.project(REFERENCE / f"wrong_{name}.py", LEARNER_ROWS))
                self.assertEqual(code, 1, text)
                self.assertIn("ожидание", text)

    def test_a_list_that_works_without_being_asked_is_caught(self):
        folder = self.project(SOLUTION, LEARNER_ROWS)
        script = folder / "find_software.py"
        text = script.read_text(encoding="utf-8")
        always = text.replace('"--allowed", help', '"--allowed", default="allowed_hosts.txt", help')
        shorter = text.replace('host = record["host.name"].strip()', 'host = record["host.name"].strip().split(".")[0]')
        for name, wrong in (("always", always), ("shorter", shorter)):
            with self.subTest(name=name):
                self.assertNotEqual(wrong, text)
                script.write_text(wrong, encoding="utf-8")
                code, output = self.unittest(folder)
                self.assertEqual(code, 1)
                self.assertIn("Правило: без параметра --allowed", output)

    def test_table_edited_in_windows(self):
        def edit(data):
            text = data.decode("utf-8").replace("| PC-014 |", "|   `PC-014`   |").replace("| молчать |", "|Молчать  |")
            return b"\xef\xbb\xbf" + text.replace("\n", "\r\n").encode("utf-8")
        code, text = self.unittest(self.project(edit=edit))
        self.assertEqual(code, 0, text)
        code, text = self.unittest(self.project(rows="|PC-011|NetPult 5.1|Молчать\n", edit=edit))
        self.assertEqual(code, 1)
        self.assertIn("PC-011: ожидание «молчать», факт «сообщить»", text)

    def test_mistakes_in_the_table_are_explained(self):
        rows = "| PC-999 | - | молчать | |\n| PC-011 | - | да | |\n"
        code, text = self.unittest(self.project(rows=rows))
        self.assertEqual(code, 1)
        self.assertIn("PC-999: такого имени нет в logs/training.jsonl", text)
        self.assertIn("PC-011: в столбце «Ожидание» написано «да»", text)

    def test_row_without_the_first_bar_is_explained(self):
        for row in ("ADM-01 | x | молчать | y |", "  ADM-01 | x | молчать"):
            with self.subTest(row=row):
                code, text = self.unittest(self.project(SOLUTION, rows=row + "\n"))
                self.assertEqual(code, 1)
                self.assertRegex(text, r"Строка \d+ в expected\.md должна начинаться со знака «\|»: ADM-01 \| x")

    def test_wrong_count_of_skipped_lines_is_noticed(self):
        folder = self.project()
        script = folder / "find_software.py"
        text = script.read_text(encoding="utf-8")
        script.write_text(text.replace("skipped += 1", "skipped += 11"), encoding="utf-8")
        code, text = self.unittest(folder)
        self.assertEqual(code, 1)
        self.assertIn("Пропущена одна строка", text)

    def test_broken_training_line_is_explained(self):
        folder = self.project()
        with open(folder / "logs" / "training.jsonl", "a", encoding="utf-8") as file:
            file.write('{"host.name": "PC-030"\n')
        code, text = self.unittest(folder)
        self.assertEqual(code, 1)
        self.assertRegex(text, r"Строка \d+ в logs/training\.jsonl записана с ошибкой")

    def test_old_consoles(self):
        folder = self.project(rows=LEARNER_ROWS)
        for encoding in ("cp866", "cp1251"):
            with self.subTest(encoding=encoding):
                code, text = self.unittest(folder, PYTHONIOENCODING=encoding, PYTHONUTF8="0")
                self.assertEqual(code, 1)
                self.assertIn("ADM-01: ожидание «молчать», факт «сообщить»", text)


class Build(Folder):
    def test_files_are_up_to_date(self):
        result = run(BUILD, "--check")
        self.assertEqual(result.returncode, 0, result.stderr)

    def test_check_notices_an_old_file(self):
        copy = self.folder / "repository"
        for name in ("practice", "reference", "downloads", "tools"):
            shutil.copytree(ROOT / name, copy / name, ignore=shutil.ignore_patterns("__pycache__", "*.mjs"))
        for name in ("assets/js/content/control-answer.js", "tests/fixtures/control-outputs.json"):
            (copy / name).parent.mkdir(parents=True, exist_ok=True)
            shutil.copy(ROOT / name, copy / name)
        build = copy / "tools" / "build_practice.py"
        self.assertEqual(run(build, "--check").returncode, 0)

        # Git in Windows may give text files other line ends: that is not a change.
        for path in (copy / "practice" / "README.md", copy / "downloads" / "control-logs.jsonl"):
            path.write_bytes(path.read_bytes().replace(b"\r\n", b"\n").replace(b"\n", b"\r\n"))
        self.assertEqual(run(build, "--check").returncode, 0)

        with open(copy / "practice" / "README.md", "a", encoding="utf-8") as file:
            file.write("new line\n")
        result = run(build, "--check")
        self.assertEqual(result.returncode, 1)
        self.assertIn("practice.zip", result.stderr)
        self.assertEqual(run(build).returncode, 0)
        self.assertEqual(run(build, "--check").returncode, 0)

    def test_archive(self):
        data = (ROOT / "downloads" / "practice.zip").read_bytes()
        with zipfile.ZipFile(io.BytesIO(data)) as archive:
            names = archive.namelist()
            dates = {item.date_time for item in archive.infolist()}
        self.assertEqual(sorted(names), sorted(
            "practice/" + name for name in (
                ".gitignore", "AGENTS.md", "CLAUDE.md", "README.md", "allowed_hosts.txt", "expected.md",
                "find_software.py", "logs/training.jsonl", "test_find_software.py",
            )
        ))
        self.assertTrue(all(name.isascii() for name in names))
        self.assertEqual(len(dates), 1)
        for line in CONTROL.read_bytes().splitlines():
            self.assertNotIn(line, data)

    def test_answer_for_the_site(self):
        outputs = json.loads((ROOT / "tests/fixtures/control-outputs.json").read_text(encoding="utf-8"))
        self.assertEqual(sorted(outputs), sorted(("solution",) + WRONG))
        report, manual = outputs["solution"].split("CHECK MANUALLY\n")
        answer = (ROOT / "assets/js/content/control-answer.js").read_text(encoding="utf-8")
        value = answer.split("Course.controlAnswer = ", 1)[1].split(";\n", 1)[0]
        self.assertEqual(json.loads(value), {"report": report.split()[1:], "manual": manual.split()})
        value = answer.split("Course.controlWithoutList = ", 1)[1].split(";\n", 1)[0]
        report, manual = self.output(SCRIPT, "--input", CONTROL).split("CHECK MANUALLY\n")
        self.assertEqual(json.loads(value), {"report": report.split()[1:], "manual": manual.split()})


if __name__ == "__main__":
    unittest.main()
