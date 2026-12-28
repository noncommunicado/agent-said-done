"""Ошибка: большие и маленькие буквы считаются разными. adm-01 и ADM-01 становятся двумя компьютерами.

Остальное взято из solution.py.
"""

import solution


def short_name(host):
    return host.strip().split(".")[0]


solution.short_name = short_name

if __name__ == "__main__":
    solution.main()
