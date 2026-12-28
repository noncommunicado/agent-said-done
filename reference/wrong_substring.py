"""Ошибка: имя из списка ищется внутри имени компьютера. Вместе с ADM-01 исчезает и ADM-011.

Остальное взято из solution.py.
"""

import solution


def is_allowed(host, allowed):
    return any(name in solution.short_name(host) for name in allowed)


solution.is_allowed = is_allowed

if __name__ == "__main__":
    solution.main()
