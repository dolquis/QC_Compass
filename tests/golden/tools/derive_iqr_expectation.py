#!/usr/bin/env python3
"""CSV の数値列から type-7 定義の IQR を有理数で厳密に導出する。"""

from __future__ import annotations

import csv
import sys
from fractions import Fraction
from pathlib import Path


def percentile_type_7(values: list[Fraction], probability: Fraction) -> Fraction:
    ordered = sorted(values)
    position = (len(ordered) - 1) * probability
    lower_index = position.numerator // position.denominator
    fraction = position - lower_index
    lower = ordered[lower_index]
    upper = ordered[min(lower_index + 1, len(ordered) - 1)]
    return lower + (upper - lower) * fraction


def read_values(path: Path, column: str) -> list[Fraction]:
    with path.open(encoding="utf-8", newline="") as stream:
        rows = csv.DictReader(stream)
        values = [
            Fraction(row[column])
            for row in rows
            if row.get(column) not in (None, "")
        ]
    if not values:
        raise ValueError("数値が 1 件以上必要です")
    return values


def format_fraction(value: Fraction) -> str:
    if value.denominator == 1:
        return str(value.numerator)
    return format(value.numerator / value.denominator, ".17g")


def main() -> int:
    if len(sys.argv) != 3:
        print("usage: derive_iqr_expectation.py <input.csv> <column>", file=sys.stderr)
        return 2
    values = read_values(Path(sys.argv[1]), sys.argv[2])
    q1 = percentile_type_7(values, Fraction(1, 4))
    q3 = percentile_type_7(values, Fraction(3, 4))
    print(format_fraction(q3 - q1))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
