#!/usr/bin/env python3
"""期待値 JSON スキーマの正例と負例を固定する。

`schema/examples/*.example.json` が通ること（正例）と、そこへ加えた個々の
改変が確実に失格すること（負例）を検査する。スキーマが緩む方向の変更を
検出するための回帰試験であり、docs/design/s0-d3-golden-test-spec.md 5 章の
書式に対応する。

使い方:
    python3 tests/golden/tools/check_schema_examples.py
"""

from __future__ import annotations

import copy
import json
import sys
from pathlib import Path

from jsonschema import Draft202012Validator

GOLDEN_ROOT = Path(__file__).resolve().parent.parent
SCHEMA_PATH = GOLDEN_ROOT / "schema" / "golden-case.schema.json"
EXAMPLES_DIR = GOLDEN_ROOT / "schema" / "examples"


def drop(case: dict, key: str) -> None:
    case.pop(key, None)


# 負例。(名前, 元にする正例, 改変) の組で、いずれも失格しなければならない。
NEGATIVE_CASES = [
    (
        "pending なのに resolvedBy が無い",
        "pending-handoff",
        lambda c: drop(c, "resolvedBy"),
    ),
    (
        "pending なのに期待値が確定している",
        "pending-handoff",
        lambda c: c["expectations"].__setitem__(
            0,
            {
                "statistic": "mean",
                "kind": "value",
                "expected": "1",
                "tolerance": {"kind": "relative", "value": 1e-13},
                "origin": {"kind": "nist-certified", "dataset": "X", "statement": "y"},
            },
        ),
    ),
    (
        "pending なのに result を持つ",
        "pending-handoff",
        lambda c: c.update(result={"kind": "value-present"}),
    ),
    (
        "pending なのに expectedWarnings を持つ",
        "pending-handoff",
        lambda c: c.update(expectedWarnings=[]),
    ),
    (
        "pending の採取対象が 0 件",
        "pending-handoff",
        lambda c: c.update(expectations=[]),
    ),
    (
        "certified なのに採取待ちの期待値が残っている",
        "certified-excel",
        lambda c: c["expectations"].__setitem__(0, {"statistic": "mean", "kind": "pending"}),
    ),
    (
        "certified なのに result が無い",
        "certified-excel",
        lambda c: drop(c, "result"),
    ),
    (
        "certified なのに expectedWarnings が無い",
        "certified-excel",
        lambda c: drop(c, "expectedWarnings"),
    ),
    (
        "value-present なのに期待値が 0 件",
        "certified-excel",
        lambda c: c.update(expectations=[]),
    ),
    (
        "value-omitted なのに期待値がある",
        "certified-excel",
        lambda c: c.update(
            result={"kind": "value-omitted", "diagnostic": {"code": "STAT-INPUT-001", "severity": "error"}}
        ),
    ),
    (
        "相対許容誤差が下限 1e-15 を下回る",
        "certified-excel",
        lambda c: c["expectations"][0].update(tolerance={"kind": "relative", "value": 1e-17}),
    ),
    (
        "期待値を JSON の数値で書いている",
        "certified-excel",
        lambda c: c["expectations"][0].update(expected=0.429123454003053),
    ),
    (
        "実機 Excel の期待値を人間以外が採ったことにしている",
        "certified-excel",
        lambda c: c["expectations"][0]["origin"].update(capturedBy="ai"),
    ),
    (
        "excel モードなのに excelVersion が無い",
        "certified-excel",
        lambda c: drop(c["conditions"], "excelVersion"),
    ),
    (
        "excel モード以外で excelVersion を指定している",
        "certified-excel",
        lambda c: c["conditions"].update(definitionMode="general"),
    ),
    (
        "診断コードが 7.1 の書式に適合しない",
        "certified-excel",
        lambda c: c.update(expectedWarnings=["STAT-N-001"]),
    ),
    (
        "未知の統計量キー",
        "certified-excel",
        lambda c: c["expectations"][0].update(statistic="kurtosis"),
    ),
]


def main() -> None:
    validator = Draft202012Validator(json.loads(SCHEMA_PATH.read_text(encoding="utf-8")))

    examples = {}
    paths = sorted(EXAMPLES_DIR.glob("*.example.json"))
    if not paths:
        raise SystemExit("正例が 1 件も見つからない")

    problems: list[str] = []
    for path in paths:
        name = path.name.removesuffix(".example.json")
        case = json.loads(path.read_text(encoding="utf-8"))
        examples[name] = case
        errors = [e.message for e in validator.iter_errors(case)]
        if errors:
            problems.append(f"正例 {name} が失格した: {errors[0]}")

    for label, source, mutate in NEGATIVE_CASES:
        if source not in examples:
            problems.append(f"負例 {label!r} が参照する正例 {source} が無い")
            continue
        case = copy.deepcopy(examples[source])
        mutate(case)
        if validator.is_valid(case):
            problems.append(f"負例 {label!r} が素通りした。スキーマが緩んでいる")

    if problems:
        for problem in problems:
            print(problem, file=sys.stderr)
        raise SystemExit(f"{len(problems)} 件の問題がある")

    print(f"正例 {len(examples)} 件、負例 {len(NEGATIVE_CASES)} 件。問題なし")


if __name__ == "__main__":
    main()
