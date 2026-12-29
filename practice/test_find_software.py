"""Автоматические проверки скрипта find_software.py.

Запуск из папки проекта:
    python -m unittest

Проверки запускают скрипт так же, как вы: командой. Ожидания они берут из expected.md.
"""

import json
import os
import re
import subprocess
import sys
import tempfile
import unittest

FOLDER = os.path.dirname(os.path.abspath(__file__))
SCRIPT = os.path.join(FOLDER, "find_software.py")
TRAINING = os.path.join(FOLDER, "logs", "training.jsonl")
EXPECTED = os.path.join(FOLDER, "expected.md")
ALLOWED = os.path.join(FOLDER, "allowed_hosts.txt")

REPORT = "сообщить"
MANUAL = "проверить вручную"
SILENT = "молчать"

# Без этого русские сообщения превращаются в набор знаков, если вывод читает агент или его пишут в файл.
for stream in (sys.stdout, sys.stderr):
    if hasattr(stream, "reconfigure"):
        stream.reconfigure(encoding="utf-8", errors="replace")


def run(*arguments):
    """Запускает скрипт и возвращает его вывод."""
    return subprocess.run(
        [sys.executable, SCRIPT, *arguments],
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        encoding="utf-8",
        errors="replace",
    )


def read_output(text):
    """Делит вывод скрипта на два списка имён: REPORT и CHECK MANUALLY."""
    sections = {"REPORT": [], "CHECK MANUALLY": []}
    current = None
    for line in text.splitlines():
        line = line.strip()
        if line in sections:
            current = sections[line]
        elif line and current is not None:
            current.append(line)
    return sections["REPORT"], sections["CHECK MANUALLY"]


def read_table(path):
    """Читает таблицу из expected.md. Возвращает её строки и замечания к тем, что записаны неверно."""
    header = None
    rows = []
    problems = []
    with open(path, encoding="utf-8-sig", errors="replace") as file:
        for number, line in enumerate(file, start=1):
            line = line.strip()
            if not line.startswith("|"):
                if "|" in line:
                    problems.append(f"Строка {number} в expected.md должна начинаться со знака «|»: {line}")
                continue
            cells = [cell.strip(" \t\u00a0`*") for cell in line.strip("|").split("|")]
            if header is None:
                header = cells
            elif set("".join(cells)) - set("-: "):
                rows.append(dict(zip(header, cells)))
    return rows, problems


def record(host, **changes):
    """Готовит вымышленную запись: успешная установка NetPult 5.1. Отличия задают аргументами."""
    fields = {
        "@timestamp": "2026-03-02T09:00:00Z",
        "host.name": host,
        "event.code": "1033",
        "package.name": "NetPult",
        "package.version": "5.1",
        "install.status": 0,
    }
    for name, value in changes.items():
        fields[name.replace("_", ".")] = value
    return fields


class ExpectedTable(unittest.TestCase):
    """Сверяет вывод скрипта на logs/training.jsonl с таблицей expected.md."""

    longMessage = False  # показывать только наше объяснение

    def test_every_row_of_expected_md(self):
        rows, problems = read_table(EXPECTED)
        total = len(rows) + len(problems)
        self.assertTrue(rows, "\n\nВ expected.md не нашлось ни одной строки таблицы.")
        hosts = self.hosts_in_training_logs()

        arguments = ["--input", TRAINING]
        knows_list = "--allowed" in run("--help").stdout
        if knows_list:
            arguments += ["--allowed", ALLOWED]
        result = run(*arguments)
        self.assertEqual(result.returncode, 0, "\n\nСкрипт завершился с ошибкой:\n" + result.stderr)
        report, manual = read_output(result.stdout)

        for row in rows:
            host = row.get("Компьютер", "")
            expected = " ".join(row.get("Ожидание", "").lower().split())
            if expected not in (REPORT, MANUAL, SILENT):
                problems.append(
                    f"{host}: в столбце «Ожидание» написано «{expected}», "
                    f"а нужно «{REPORT}», «{MANUAL}» или «{SILENT}»"
                )
                continue
            if host not in hosts:
                problems.append(f"{host}: такого имени нет в logs/training.jsonl")
                continue
            facts = []
            if host in report:
                facts.append(REPORT)
            if host in manual:
                facts.append(MANUAL)
            fact = " и ".join(facts) or SILENT
            if fact != expected:
                problems.append(f"{host}: ожидание «{expected}», факт «{fact}»")

        if problems:
            text = f"\n\nНе сошлось строк: {len(problems)} из {total}.\n  " + "\n  ".join(problems)
            if not knows_list:
                text += "\n\nСписок allowed_hosts.txt не использован: скрипт пока не знает параметра --allowed."
            self.fail(text)

    def hosts_in_training_logs(self):
        hosts = set()
        with open(TRAINING, encoding="utf-8-sig", errors="replace") as file:
            for number, line in enumerate(file, start=1):
                if not line.strip():
                    continue
                try:
                    hosts.add(json.loads(line)["host.name"])
                except (ValueError, KeyError, TypeError):
                    self.fail(
                        f"\n\nСтрока {number} в logs/training.jsonl записана с ошибкой. "
                        "Сравните кавычки, запятые и скобки с соседней строкой."
                    )
        return hosts


class KnownRules(unittest.TestCase):
    """Проверяет прежние правила на маленьких логах. Список исключений здесь не участвует."""

    longMessage = False  # показывать только наше объяснение

    def check(self, lines, report, manual, rule):
        """Записывает строки в отдельный файл, запускает на нём скрипт и сравнивает вывод."""
        with tempfile.TemporaryDirectory() as folder:
            path = os.path.join(folder, "logs.jsonl")
            with open(path, "w", encoding="utf-8") as file:
                for line in lines:
                    file.write((line if isinstance(line, str) else json.dumps(line)) + "\n")
            result = run("--input", path)
        self.assertEqual(result.returncode, 0, "\n\nСкрипт завершился с ошибкой:\n" + result.stderr)
        fact = read_output(result.stdout)
        if fact != (report, manual):
            self.fail(
                f"\n\nПравило: {rule}"
                f"\n  Ожидание: REPORT {report}, CHECK MANUALLY {manual}"
                f"\n  Факт:     REPORT {fact[0]}, CHECK MANUALLY {fact[1]}"
            )
        return result

    def test_empty_file(self):
        result = self.check([], [], [], "в пустом файле сообщать не о чем")
        self.assertEqual(
            result.stdout.split("\n"),
            ["REPORT", "CHECK MANUALLY", ""],
            "\n\nДля пустого файла скрипт выводит два заголовка без имён.",
        )

    def test_broken_line(self):
        result = self.check(
            [record("PC-001"), '{"host.name": "PC-002", ', record("PC-003")],
            ["PC-001", "PC-003"],
            [],
            "испорченная строка не мешает прочитать остальные",
        )
        self.assertEqual(
            re.findall(r"\d+", result.stderr),
            ["1"],
            f"\n\nПропущена одна строка, а скрипт сообщил: «{result.stderr.strip()}».",
        )

    def test_version_is_missing(self):
        without_version = record("PC-001")
        del without_version["package.version"]
        self.check(
            [without_version, record("PC-002", package_version=None), record("PC-003", package_version="unknown")],
            [],
            ["PC-001", "PC-002", "PC-003"],
            "если версию нельзя прочитать, компьютер проверяет человек",
        )

    def test_versions_are_numbers(self):
        self.check(
            [
                record("PC-001", package_version="5.1.9"),
                record("PC-002", package_version="5.2"),
                record("PC-003", package_version="5.2.0"),
                record("PC-004", package_version="5.10"),
                record("PC-005", package_version="10.0"),
            ],
            ["PC-001"],
            [],
            "сообщать только о версиях ниже 5.2; 5.10 новее 5.2",
        )

    def test_only_successful_installations(self):
        self.check(
            [record("PC-001", install_status=1603), record("PC-002", event_code="1034"), record("PC-003")],
            ["PC-003"],
            [],
            "учитывать только событие 1033 с результатом 0",
        )

    def test_program_name(self):
        self.check(
            [record("PC-001", package_name="NETPULT"), record("PC-002", package_name="NetPult Viewer")],
            ["PC-001"],
            [],
            "название NetPult может быть написано любыми буквами, но должно совпасть целиком",
        )

    def test_each_computer_once(self):
        self.check(
            [record("PC-002"), record("PC-001"), record("PC-002"), record("PC-001", package_version=None)],
            ["PC-001", "PC-002"],
            [],
            "имена идут по алфавиту и не повторяются; компьютер из REPORT не попадает в CHECK MANUALLY",
        )

    def test_without_the_list(self):
        self.check(
            [record("ADM-01"), record("PC-001.runo.example")],
            ["ADM-01", "PC-001.runo.example"],
            [],
            "без параметра --allowed скрипт сообщает обо всех и пишет имена так, как они записаны в логах",
        )


if __name__ == "__main__":
    unittest.main()
