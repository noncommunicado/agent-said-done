"""Находит в логах установки NetPult, в которых есть уязвимость.

Запуск:
    python find_software.py --input logs/training.jsonl --allowed allowed_hosts.txt
"""

import argparse
import json
import sys

PROGRAM = "netpult"
SAFE_VERSION = (5, 2)  # уязвимость есть только в версиях ниже этой
INSTALLED = "1033"  # событие Windows: установка закончилась
SUCCESS = "0"  # любой другой результат означает ошибку установки


def load_records(path):
    """Читает файл логов. Возвращает записи и число пропущенных строк."""
    records = []
    skipped = 0
    # utf-8-sig: программы Windows иногда ставят в начало файла невидимую метку.
    with open(path, encoding="utf-8-sig", errors="replace") as file:
        for line in file:
            if not line.strip():
                continue
            record = parse_line(line)
            if record is None:
                skipped += 1
            else:
                records.append(record)
    return records, skipped


def parse_line(line):
    """Превращает строку лога в запись. Для испорченной строки возвращает None."""
    try:
        record = json.loads(line)
    except ValueError:
        return None
    if not isinstance(record, dict):
        return None
    # Запись без имени компьютера бесполезна: непонятно, о ком сообщать.
    host = record.get("host.name")
    if not isinstance(host, str) or not host.strip():
        return None
    return record


def parse_version(text):
    """Делит версию на числа: "5.10" станет (5, 10). Если это не версия, возвращает None."""
    # Версии нельзя сравнивать как текст: тогда 5.10 окажется меньше 5.2.
    if not isinstance(text, str):
        return None
    parts = text.strip().split(".")
    if not all(part.isdecimal() for part in parts):
        return None
    return tuple(int(part) for part in parts)


def is_installed(record):
    """Отвечает, говорит ли запись об успешной установке NetPult."""
    name = str(record.get("package.name")).strip().lower()
    event = str(record.get("event.code"))
    status = str(record.get("install.status"))
    return name == PROGRAM and event == INSTALLED and status == SUCCESS


def short_name(host):
    """Приводит имя к одному виду: ADM-01, adm-01 и ADM-01.runo.example — один компьютер."""
    return host.strip().lower().split(".")[0]


def load_allowed(path):
    """Читает список исключений: одно имя на строку."""
    with open(path, encoding="utf-8-sig", errors="replace") as file:
        names = {short_name(line) for line in file}
    names.discard("")  # пустая строка не означает никакого компьютера
    return names


def is_allowed(host, allowed):
    """Отвечает, есть ли компьютер в списке. Имя должно совпасть целиком: ADM-011 — это не ADM-01."""
    return short_name(host) in allowed


def find(records, allowed=()):
    """Раскладывает компьютеры по двум спискам: сообщить и проверить вручную."""
    report = set()
    manual = set()
    for record in records:
        if not is_installed(record):
            continue
        host = record["host.name"].strip()
        if is_allowed(host, allowed):
            continue
        version = parse_version(record.get("package.version"))
        if version is None:
            manual.add(host)
        elif version < SAFE_VERSION:
            report.add(host)
    # О компьютере из первого списка уже сообщили, проверять его вручную незачем.
    return sorted(report), sorted(manual - report)


def format_output(report, manual):
    """Собирает текст вывода: два заголовка, под ними по одному имени на строку."""
    return "\n".join(["REPORT", *report, "CHECK MANUALLY", *manual])


def main():
    parser = argparse.ArgumentParser(description="Find computers with NetPult older than 5.2.")
    parser.add_argument("--input", required=True, help="log file, one JSON record per line")
    parser.add_argument("--allowed", help="list of computers to leave out, one name per line")
    arguments = parser.parse_args()

    # Если в имени есть буква, которой нет в шрифте консоли, выводим «?», а не ошибку.
    sys.stdout.reconfigure(errors="replace")
    try:
        records, skipped = load_records(arguments.input)
        allowed = load_allowed(arguments.allowed) if arguments.allowed else ()
    except OSError as error:
        sys.exit(f"Cannot read {error.filename}: {error.strerror}")

    report, manual = find(records, allowed)
    print(format_output(report, manual))
    if skipped:
        print(f"Skipped lines: {skipped}", file=sys.stderr)


if __name__ == "__main__":
    main()
