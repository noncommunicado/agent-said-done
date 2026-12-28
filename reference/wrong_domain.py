"""Ошибка: домен считается частью имени. ADM-01.runo.example и ADM-01 становятся двумя компьютерами.

Остальное взято из solution.py.
"""

import solution


def short_name(host):
    return host.strip().lower()


solution.short_name = short_name

if __name__ == "__main__":
    solution.main()
