"""Ошибка: пустая строка списка остаётся в нём и находится внутри любого имени. Исчезают все компьютеры.

Остальное взято из solution.py.
"""

import solution


def load_allowed(path):
    with open(path, encoding="utf-8-sig") as file:
        return [solution.short_name(line) for line in file]


def is_allowed(host, allowed):
    return any(name in solution.short_name(host) for name in allowed)


solution.load_allowed = load_allowed
solution.is_allowed = is_allowed

if __name__ == "__main__":
    solution.main()
