#!/usr/bin/env python3
"""tests/golden/descriptive の入力 CSV と期待値 JSON を生成する。

仕様は docs/design/s0-d3-golden-test-spec.md（S0-D3、Linear DEV-646）。

期待値は入力 CSV に書かれた 10 進数そのもの（浮動小数点へ丸める前の値）から
厳密に計算する。有理数は fractions.Fraction、平方根は decimal を 60 桁精度で
評価し、最後に spec 5.4 の 10 進文字列へ書き出す。

NIST StRD のデータセットについては、算出した平均と標本標準偏差が NIST の
認証値と一致することを実行時に検証する。一致しない場合は生成せず異常終了する。

使い方:
    python3 tests/golden/tools/derive_descriptive_expectations.py <NIST .dat のディレクトリ>
"""

from __future__ import annotations

import json
import math
import re
import sys
from decimal import Decimal, getcontext, localcontext
from fractions import Fraction
from pathlib import Path

getcontext().prec = 60

GOLDEN_ROOT = Path(__file__).resolve().parent.parent
DESCRIPTIVE_ROOT = GOLDEN_ROOT / "descriptive"

PYTHON_VERSION = "%d.%d.%d" % sys.version_info[:3]
SCRIPT_REF = "tests/golden/tools/derive_descriptive_expectations.py"

# spec 6.3。標本数がこの値を下回ると STAT-N-001 を出す。
SMALL_SAMPLE_THRESHOLD = 30

# spec 5.5。NIST 認証値は 15 有効桁で公表されるため、相対許容誤差の既定は 1e-13。
DEFAULT_RELATIVE_TOLERANCE = 1e-13

NIST_DATASETS = [
    ("NumAcc1", "8 桁整数が下 1 桁だけ異なる。二乗和法では標準偏差の桁が全て失われる"),
    ("NumAcc2", "1.2 を中心に 0.1 だけ振れる 1001 点。平均と標準偏差の比は 12"),
    ("NumAcc3", "1000000.2 を中心に 0.1 だけ振れる 1001 点。平均と標準偏差の比は 1e7"),
    ("NumAcc4", "10000000.2 を中心に 0.1 だけ振れる 1001 点。平均と標準偏差の比は 1e8"),
    ("PiDigits", "円周率の小数点以下 5000 桁。0 から 9 の一様分布に近い"),
    ("Lew", "電子部品の測定値 200 点。平均が負で、標準偏差が平均より大きい"),
    ("Lottery", "抽選番号 218 点。標本数が偶数のため中央値は中央 2 点の平均になる"),
    ("Mavro", "膜厚の測定値 50 点。標準偏差が平均の 2e-4 しかない"),
    ("Michelso", "マイケルソンの光速測定 100 点"),
]


# ---------------------------------------------------------------- NIST 読み込み


def parse_nist(path: Path) -> dict:
    """NIST StRD の .dat から認証値とデータ行を取り出す。"""
    lines = path.read_text(encoding="utf-8").splitlines()

    span = re.search(r"Data\s+:\s+lines\s+(\d+)\s+to\s+(\d+)", "\n".join(lines[:20]))
    if span is None:
        raise ValueError(f"{path.name}: データ行の範囲を読み取れない")
    first, last = int(span.group(1)), int(span.group(2))

    def certified(label: str, pattern: str) -> str:
        for line in lines:
            if line.startswith(label):
                found = re.search(pattern, line)
                if found is None:
                    raise ValueError(f"{path.name}: 認証値の行 {line!r} を解釈できない")
                return found.group(1)
        raise ValueError(f"{path.name}: 認証値 {label!r} が見つからない")

    mean = certified("Sample Mean", r"ybar:\s*(\S+)")
    stddev = certified("Sample Standard Deviation", r"\bs:\s*(\S+)")

    values = [line.strip() for line in lines[first - 1:last]]
    if any(not v for v in values):
        raise ValueError(f"{path.name}: データ行に空行が混ざっている")

    return {"mean": mean, "sampleStdDev": stddev, "values": values}


# ---------------------------------------------------------------- 厳密計算


def exact_sqrt(value: Fraction) -> Decimal:
    if value < 0:
        raise ValueError("負の値の平方根は取らない")
    return (Decimal(value.numerator) / Decimal(value.denominator)).sqrt()


def to_decimal_string(value: Decimal | Fraction, significant: int = 25) -> str:
    """期待値を spec 5.4 の 10 進文字列へ整える。

    有理数として厳密に表せる値はそのまま、無理数は significant 桁へ丸める。
    """
    if isinstance(value, int):
        return str(value)
    if isinstance(value, Fraction):
        # 有限小数で表せるなら厳密。表せないなら significant 桁へ丸まる。
        dec = Decimal(value.numerator) / Decimal(value.denominator)
    else:
        dec = value
    with localcontext() as ctx:
        ctx.prec = significant
        quantized = +dec.normalize()
    text = format(quantized, "f")
    if "." in text:
        text = text.rstrip("0").rstrip(".")
    return text or "0"


def exact_statistics(values: list[str]) -> dict:
    """CSV に書かれた 10 進数から記述統計を厳密に計算する。"""
    fractions = [Fraction(v) for v in values]
    n = len(fractions)
    if n == 0:
        return {"count": 0}

    total = sum(fractions, Fraction(0))
    mean = total / n
    ordered = sorted(fractions)
    if n % 2 == 1:
        median = ordered[n // 2]
    else:
        median = (ordered[n // 2 - 1] + ordered[n // 2]) / 2

    squared = sum((x - mean) ** 2 for x in fractions)
    population_variance = squared / n
    sample_variance = squared / (n - 1) if n >= 2 else None

    result = {
        "count": n,
        "sum": total,
        "mean": mean,
        "median": median,
        "min": ordered[0],
        "max": ordered[-1],
        "range": ordered[-1] - ordered[0],
        "populationVariance": population_variance,
        "populationStdDev": exact_sqrt(population_variance),
        "sampleVariance": sample_variance,
        "sampleStdDev": exact_sqrt(sample_variance) if sample_variance is not None else None,
    }
    return result


# ---------------------------------------------------------------- 精度の実測


def neumaier_sum(values: list[float]) -> float:
    """spec 6.2 が S0-I3 へ指定する合計。Neumaier の補償和。"""
    total = 0.0
    compensation = 0.0
    for x in values:
        t = total + x
        if abs(total) >= abs(x):
            compensation += (total - t) + x
        else:
            compensation += (x - t) + total
        total = t
    return total + compensation


def naive_sum(values: list[float]) -> float:
    """比較用。補償を持たない逐次加算。"""
    total = 0.0
    for x in values:
        total += x
    return total


def order_statistics(values: list[float]) -> dict[str, float]:
    """並べ替えで決まる統計量。倍精度でも算術誤差は入らない（range を除く）。"""
    ordered = sorted(values)
    n = len(ordered)
    median = ordered[n // 2] if n % 2 == 1 else (ordered[n // 2 - 1] + ordered[n // 2]) / 2
    return {
        "median": median,
        "min": ordered[0],
        "max": ordered[-1],
        "range": ordered[-1] - ordered[0],
    }


def reference_summary(values: list[float]) -> dict[str, float]:
    """spec 6.2 が S0-I3 へ指定するアルゴリズムを倍精度で実行する。"""
    n = 0
    mean = 0.0
    m2 = 0.0
    for x in values:
        n += 1
        delta = x - mean
        mean += delta / n
        m2 += delta * (x - mean)
    sample_variance = m2 / (n - 1) if n >= 2 else None
    population_variance = m2 / n

    summary = {
        "sum": neumaier_sum(values),
        "mean": mean,
        "sample-variance": sample_variance,
        "population-variance": population_variance,
        "sample-stddev": math.sqrt(sample_variance) if sample_variance else sample_variance,
        "population-stddev": math.sqrt(population_variance) if population_variance else population_variance,
    }
    summary.update(order_statistics(values))
    return summary


def rejected_summary(values: list[float]) -> dict[str, float]:
    """比較用。spec 6.2 が禁じる二乗和法と、補償を持たない逐次加算。"""
    n = len(values)
    total = 0.0
    total_sq = 0.0
    for x in values:
        total += x
        total_sq += x * x
    mean = total / n
    m2 = total_sq - total * total / n
    sample_variance = m2 / (n - 1) if n >= 2 else None
    population_variance = m2 / n

    def root(v):
        if v is None:
            return None
        return math.sqrt(v) if v > 0 else 0.0

    return {
        "sum": naive_sum(values),
        "mean": mean,
        "sample-variance": sample_variance,
        "population-variance": population_variance,
        "sample-stddev": root(sample_variance),
        "population-stddev": root(population_variance),
    }


def log_relative_error(actual: float | None, expected: Decimal) -> float:
    """NIST が使う正しい桁数の指標（log relative error）。大きいほど良い。"""
    if actual is None:
        return 0.0
    if expected == 0:
        return math.inf if actual == 0 else 0.0
    err = abs(Decimal(repr(actual)) - expected) / abs(expected)
    if err == 0:
        return math.inf
    return float(-err.log10())


def as_decimal(value) -> Decimal:
    if isinstance(value, Fraction):
        return Decimal(value.numerator) / Decimal(value.denominator)
    if isinstance(value, int):
        return Decimal(value)
    return value


# 較正の対象。値は (厳密統計のフィールド名, 採用アルゴリズム, 比較対象アルゴリズム)。
# 比較対象が None の統計量は、誤差の入りにくい経路であり退化した実装との差が出ない。
CALIBRATED = {
    "sum": ("sum", "neumaier-sum", "naive-sum"),
    "mean": ("mean", "welford", "sum-of-squares"),
    "median": ("median", "sort-and-select", None),
    "min": ("min", "scan", None),
    "max": ("max", "scan", None),
    "range": ("range", "max-minus-min", None),
    "sample-variance": ("sampleVariance", "welford", "sum-of-squares"),
    "population-variance": ("populationVariance", "welford", "sum-of-squares"),
    "sample-stddev": ("sampleStdDev", "welford", "sum-of-squares"),
    "population-stddev": ("populationStdDev", "welford", "sum-of-squares"),
}


def calibrate(values: list[str], stats: dict) -> dict[str, dict]:
    """採用アルゴリズムと禁止アルゴリズムの誤差を実測する（spec 5.5）。"""
    floats = [float(v) for v in values]
    if not floats:
        return {}
    reference = reference_summary(floats)
    rejected = rejected_summary(floats)

    measured = {}
    for key, (field, ref_name, rej_name) in CALIBRATED.items():
        exact = stats.get(field)
        if exact is None:
            continue
        expected = as_decimal(exact)
        entry = {
            "referenceAlgorithm": ref_name,
            "referenceLre": log_relative_error(reference.get(key), expected),
        }
        if rej_name is not None:
            entry["rejectedAlgorithm"] = rej_name
            entry["rejectedLre"] = log_relative_error(rejected.get(key), expected)
        measured[key] = entry
    return measured


# ---------------------------------------------------------------- 期待値の組み立て


def tolerance_from_lre(lre: float) -> float:
    """実測した正しい桁数から相対許容誤差を決める（spec 5.5）。

    正しい桁数を 1 桁切り下げ、さらに 1 桁の余裕を取る。既定の 1e-13 より
    厳しくはしない（10 進文字列を倍精度へ読む際の丸めに埋もれるため）。
    """
    if math.isinf(lre):
        return DEFAULT_RELATIVE_TOLERANCE
    return max(DEFAULT_RELATIVE_TOLERANCE, 10.0 ** -(math.floor(lre) - 1))


def zero_absolute_tolerance(values: list[str]) -> float:
    """期待値が厳密に 0 のときの絶対許容誤差（spec 5.5）。

    相対誤差が定義できないため、データの代表尺度へ既定の相対許容誤差を掛ける。
    """
    scale = max((abs(float(v)) for v in values), default=1.0)
    return DEFAULT_RELATIVE_TOLERANCE * max(1.0, scale)


def tolerance_for(expected_text: str, calibration: dict | None, values: list[str]) -> dict:
    if Decimal(expected_text) == 0:
        return {"kind": "absolute", "value": zero_absolute_tolerance(values)}
    if calibration is None:
        return {"kind": "relative", "value": DEFAULT_RELATIVE_TOLERANCE}
    return {"kind": "relative", "value": tolerance_from_lre(calibration["referenceLre"])}


def exact_origin(note: str) -> dict:
    return {
        "kind": "exact-arithmetic",
        "tool": "Python",
        "toolVersion": PYTHON_VERSION,
        "script": SCRIPT_REF,
        "note": note,
    }


def nist_origin(dataset: str, statement: str) -> dict:
    return {
        "kind": "nist-certified",
        "dataset": dataset,
        "statement": statement,
    }


EXACT_NOTE = "入力 CSV の 10 進値から fractions.Fraction で厳密に計算した"
SQRT_NOTE = "入力 CSV の 10 進値から厳密な有理数の分散を求め、平方根を decimal の 60 桁精度で評価した"

STATISTIC_ORDER = [
    ("count", "count"),
    ("sum", "sum"),
    ("mean", "mean"),
    ("median", "median"),
    ("min", "min"),
    ("max", "max"),
    ("range", "range"),
    ("sampleVariance", "sample-variance"),
    ("populationVariance", "population-variance"),
    ("sampleStdDev", "sample-stddev"),
    ("populationStdDev", "population-stddev"),
]


def build_expectations(
    stats: dict,
    calibration: dict[str, dict],
    values: list[str],
    nist: dict | None = None,
    dataset: str | None = None,
) -> list[dict]:
    expectations = []
    for field, key in STATISTIC_ORDER:
        value = stats.get(field)
        if value is None:
            continue
        text = to_decimal_string(value)
        origin = exact_origin(SQRT_NOTE if "StdDev" in field else EXACT_NOTE)
        if nist is not None and field == "mean":
            origin = nist_origin(dataset, f"Sample Mean ybar: {nist['mean']}")
        if nist is not None and field == "sampleStdDev":
            origin = nist_origin(
                dataset,
                f"Sample Standard Deviation (denom. = n-1) s: {nist['sampleStdDev']}",
            )
        measured = calibration.get(key)
        expectation = {
            "statistic": key,
            "kind": "value",
            "expected": text,
            "tolerance": tolerance_for(text, measured, values),
            "origin": origin,
        }
        if measured is not None:
            expectation["calibration"] = {
                key_name: (None if math.isinf(v) else round(v, 2)) if isinstance(v, float) else v
                for key_name, v in measured.items()
            }
        expectations.append(expectation)
    return expectations


def missing_count_expectation(count: int) -> dict:
    return {
        "statistic": "missing-count",
        "kind": "value",
        "expected": str(count),
        "tolerance": {"kind": "absolute", "value": 0},
        "origin": exact_origin("入力 CSV の空セルを数えた"),
    }


def count_expectation_tolerance(expectations: list[dict]) -> None:
    """件数系は整数なので許容誤差 0 にする。"""
    for e in expectations:
        if e["statistic"] in ("count", "missing-count"):
            e["tolerance"] = {"kind": "absolute", "value": 0}


def warnings_for(count: int, all_equal: bool) -> list[str]:
    codes = []
    if 0 < count < SMALL_SAMPLE_THRESHOLD:
        codes.append("STAT-SIZE-001")
    if count >= 2 and all_equal:
        codes.append("STAT-CONST-001")
    return sorted(codes)


def write_case(case: dict, values: list[str]) -> None:
    """入力 CSV と期待値 JSON を書き出す。

    CSV は必ず row_id と value の 2 列にする。単一列では末尾の空行と空セルを
    区別できず、欠損の件数が入力の書き方に依存してしまう（spec 4.3）。
    """
    directory = DESCRIPTIVE_ROOT / case["caseId"]
    directory.mkdir(parents=True, exist_ok=True)
    csv_lines = ["row_id,value"]
    csv_lines += [f"{i},{v}" for i, v in enumerate(values, start=1)]
    (directory / "input.csv").write_text("\n".join(csv_lines) + "\n", encoding="utf-8")
    (directory / "expected.json").write_text(
        json.dumps(case, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
    )


# ---------------------------------------------------------------- NIST ケース


def build_nist_case(dataset: str, description: str, source_dir: Path) -> tuple[dict, list[str], dict]:
    nist = parse_nist(source_dir / f"{dataset}.dat")
    values = nist["values"]
    stats = exact_statistics(values)

    # 認証値との突き合わせ。ここが通らなければ生成しない。
    checks = {}
    for field, certified_text in (("mean", nist["mean"]), ("sampleStdDev", nist["sampleStdDev"])):
        certified = Decimal(certified_text)
        derived = stats[field]
        derived_dec = (
            Decimal(derived.numerator) / Decimal(derived.denominator)
            if isinstance(derived, Fraction)
            else derived
        )
        if certified == 0:
            agrees = abs(derived_dec) < Decimal("1e-30")
            digits = math.inf if agrees else 0.0
        else:
            digits = (
                float(-(abs(derived_dec - certified) / abs(certified)).log10())
                if derived_dec != certified
                else math.inf
            )
            # NIST は 15 有効桁で公表する。切り捨てた分を見込んで 14 桁一致を要求する。
            agrees = digits >= 14
        if not agrees:
            raise SystemExit(
                f"{dataset}: 厳密計算が NIST 認証値と一致しない（{field}、一致桁数 {digits}）"
            )
        checks[field] = digits

    calibration = calibrate(values, stats)
    measured = {"dataset": dataset, "n": len(values), "certifiedAgreementDigits": checks}
    measured.update({k: v for k, v in calibration.items()})

    expectations = build_expectations(stats, calibration, values, nist, dataset)
    expectations.insert(1, missing_count_expectation(0))
    count_expectation_tolerance(expectations)

    case = {
        "schemaVersion": "0",
        "caseId": f"desc-nist-{dataset.lower()}",
        "title": f"NIST StRD {dataset}",
        "description": description,
        "status": "certified",
        "target": "descriptive",
        "input": {"file": "input.csv", "column": "value", "rowCount": len(values)},
        "conditions": {
            "missingPolicy": "reject",
            "definitionMode": "not-applicable",
            "parameters": {},
        },
        "dataProvenance": {
            "kind": "nist-strd",
            "collection": "Univariate Summary Statistics",
            "dataset": dataset,
            "url": f"https://www.itl.nist.gov/div898/strd/univ/data/{dataset}.dat",
            "retrievedAt": "2026-07-27",
            "license": "米国政府の著作物であり、権利の主張はない（NIST StRD の利用条件）",
        },
        "result": {"kind": "value-present"},
        "expectations": expectations,
        "expectedWarnings": warnings_for(len(values), len(set(values)) == 1),
    }
    return case, values, measured


# ---------------------------------------------------------------- 自作ケース


HAND_CASES = [
    {
        "caseId": "desc-edge-single-value",
        "title": "標本が 1 点",
        "description": "標本分散の自由度が不足する。ほかの統計量は算出できるため、"
                       "結果全体ではなく当該フィールドだけが null になる",
        "values": ["42.5"],
        "missingPolicy": "reject",
        "unavailable": {
            "sample-variance": "STAT-DF-002",
            "sample-stddev": "STAT-DF-002",
        },
    },
    {
        "caseId": "desc-edge-constant",
        "title": "全点が同一値",
        "description": "ばらつきが厳密に 0 になる。相対許容誤差が使えない代表例",
        "values": ["7", "7", "7", "7", "7"],
        "missingPolicy": "reject",
    },
    {
        "caseId": "desc-edge-even-count-median",
        "title": "偶数点の中央値",
        "description": "中央 2 点の平均を取る。データに現れない値が中央値になる",
        "values": ["1", "2", "3", "4"],
        "missingPolicy": "reject",
    },
    {
        "caseId": "desc-edge-signed-zero-mean",
        "title": "平均が厳密に 0",
        "description": "符号が混ざり平均が 0 になる。相対許容誤差が使えない代表例",
        "values": ["-2", "-1", "0", "1", "2"],
        "missingPolicy": "reject",
    },
    {
        "caseId": "desc-edge-missing-omit",
        "title": "欠損を除外して計算する",
        "description": "空セルを含む入力を missingPolicy = omit で計算する",
        "values": ["10", "", "20", "30", ""],
        "missingPolicy": "omit",
    },
    {
        "caseId": "desc-edge-missing-reject",
        "title": "欠損を拒否する",
        "description": "同じ入力を missingPolicy = reject で計算し、全統計量を返さない",
        "values": ["10", "", "20", "30", ""],
        "missingPolicy": "reject",
        "rejectAll": "STAT-MISS-001",
    },
    {
        "caseId": "desc-edge-empty",
        "title": "有効な値が 0 件",
        "description": "データ行が無い入力。全統計量を返さない",
        "values": [],
        "missingPolicy": "reject",
        "rejectAll": "STAT-INPUT-001",
    },
]


def build_hand_case(spec: dict) -> tuple[dict, list[str]]:
    raw = spec["values"]
    present = [v for v in raw if v != ""]
    missing = len(raw) - len(present)

    reject_all = spec.get("rejectAll")
    if reject_all:
        # data-contract 6.2。severity が error の警告があるとき value は省略される。
        result = {"kind": "value-omitted", "diagnostic": {"code": reject_all, "severity": "error"}}
        expectations = []
        expected_warnings = [reject_all]
    else:
        stats = exact_statistics(present)
        expectations = build_expectations(stats, calibrate(present, stats), present)
        expectations.insert(1, missing_count_expectation(missing))
        count_expectation_tolerance(expectations)
        for key, code in spec.get("unavailable", {}).items():
            expectations.append(
                {
                    "statistic": key,
                    "kind": "null",
                    "diagnostic": {"code": code, "severity": "warning"},
                    "origin": exact_origin("data-contract 6.2 の不変条件から導いた"),
                }
            )
        result = {"kind": "value-present"}
        expected_warnings = warnings_for(len(present), len(set(present)) == 1)
        expected_warnings += sorted(set(spec.get("unavailable", {}).values()))
        expected_warnings = sorted(set(expected_warnings))

    case = {
        "schemaVersion": "0",
        "caseId": spec["caseId"],
        "title": spec["title"],
        "description": spec["description"],
        "status": "certified",
        "target": "descriptive",
        "input": {"file": "input.csv", "column": "value", "rowCount": len(raw)},
        "conditions": {
            "missingPolicy": spec["missingPolicy"],
            "definitionMode": "not-applicable",
            "parameters": {},
        },
        "dataProvenance": {
            "kind": "authored",
            "author": "QC Compass（S0-D3）",
            "retrievedAt": "2026-07-27",
            "note": "境界条件を突くために自作した。業務由来の実データを含まない",
        },
        "result": result,
        "expectations": expectations,
        "expectedWarnings": expected_warnings,
    }
    return case, raw


# ---------------------------------------------------------------- 実行


def main() -> None:
    if len(sys.argv) != 2:
        raise SystemExit(f"使い方: {sys.argv[0]} <NIST .dat のディレクトリ>")
    source_dir = Path(sys.argv[1])

    measurements = []
    for dataset, description in NIST_DATASETS:
        case, values, measured = build_nist_case(dataset, description, source_dir)
        write_case(case, values)
        measurements.append(measured)

    for spec in HAND_CASES:
        case, values = build_hand_case(spec)
        write_case(case, values)

    verify_generated()

    def fmt(x: float | None) -> str:
        if x is None:
            return "    -"
        return "exact" if math.isinf(x) else f"{x:5.2f}"

    print("採用アルゴリズムと禁止アルゴリズムの正しい桁数（LRE。大きいほど良い）")
    print(f"{'dataset':<10} {'n':>5} {'mean':>13} {'s':>13} {'range':>7}")
    for m in measurements:
        row = [f"{m['dataset']:<10} {m['n']:>5}"]
        for key in ("mean", "sample-stddev"):
            c = m[key]
            row.append(f"{fmt(c['referenceLre']):>5}/{fmt(c.get('rejectedLre')):<7}")
        row.append(f"{fmt(m['range']['referenceLre']):>7}")
        print(" ".join(row))


def verify_generated() -> None:
    """生成物の自己検査。

    1. 採用アルゴリズムの誤差が、宣言した許容誤差の内側にあること。
    2. 禁止アルゴリズムを外側へ落とすケースが、ばらつきの統計量に存在すること。
    """
    discriminating = []
    for path in sorted(DESCRIPTIVE_ROOT.glob("*/expected.json")):
        case = json.loads(path.read_text(encoding="utf-8"))
        for expectation in case["expectations"]:
            calibration = expectation.get("calibration")
            if calibration is None:
                continue
            tolerance = expectation["tolerance"]
            reference_lre = calibration["referenceLre"]
            if reference_lre is not None and tolerance["kind"] == "relative":
                error = 10.0 ** -reference_lre
                if error > tolerance["value"]:
                    raise SystemExit(
                        f"{case['caseId']} / {expectation['statistic']}: "
                        f"採用アルゴリズムの誤差 {error:.2e} が許容誤差 "
                        f"{tolerance['value']:.2e} を超える"
                    )
            rejected_lre = calibration.get("rejectedLre")
            if rejected_lre is not None and tolerance["kind"] == "relative":
                if 10.0 ** -rejected_lre > tolerance["value"]:
                    discriminating.append((case["caseId"], expectation["statistic"]))

    variance_like = [
        pair for pair in discriminating if "stddev" in pair[1] or "variance" in pair[1]
    ]
    if not variance_like:
        raise SystemExit("禁止アルゴリズムを落とすケースが 1 件も無い。較正が緩すぎる")
    print(f"禁止アルゴリズムを許容誤差の外へ落とす期待値: {len(discriminating)} 件"
          f"（うちばらつきの統計量 {len(variance_like)} 件）")


if __name__ == "__main__":
    main()
