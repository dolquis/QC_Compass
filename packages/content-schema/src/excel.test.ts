import { describe, expect, it } from "vitest";

import {
  EXCEL_CAPABILITY_MATRIX,
  formatBehaviorFormula,
  methodAvailability,
  selectExcelMethod,
  selectableExcelReleases,
  supportedReleases,
} from "./excel.js";
import type { ExcelGuideEntry } from "./schema.js";
import { validateContentDocuments } from "./validation.js";

const countRange = [
  { kind: "number" as const, value: 10 },
  { kind: "blank" as const },
  { kind: "empty-string-formula" as const },
];

const guide: ExcelGuideEntry = {
  schemaVersion: "0",
  id: "excel:count-family",
  kind: "function",
  category: "excel-workshop",
  name: "COUNT 系関数",
  funTitle: "空っぽ判定審議会",
  subtitle: "空欄と空文字を比べる",
  humorLevel: 2,
  aliases: ["COUNT"],
  searchTerms: ["空欄"],
  summary: "COUNT 系の違いを確認します。",
  purposes: ["空欄の数え方を確認したい"],
  support: {
    primary: {
      id: "count",
      label: "COUNT",
      requires: [],
      formula: {
        text: "=COUNT(A1:A3)",
        arguments: [
          {
            id: "range",
            match: "A1:A3",
            role: "範囲",
            description: "数える範囲",
            colorToken: "arg-1",
          },
        ],
      },
      procedures: [],
      resultCheck: "結果を確認します。",
    },
    fallbacks: [],
  },
  behaviors: [
    {
      id: "counta",
      label: "COUNTA",
      call: { fn: "COUNTA" },
      anchor: "A1",
      range: countRange,
      expected: { kind: "number", value: 2 },
      reading: "空文字も数えます。",
      evidence: { status: "documented", sourceRefIds: ["ref:counta"] },
    },
    {
      id: "countblank",
      label: "COUNTBLANK",
      call: { fn: "COUNTBLANK" },
      anchor: "A1",
      range: countRange,
      expected: { kind: "number", value: 2 },
      reading: "空文字も空白として数えます。",
      evidence: { status: "documented", sourceRefIds: ["ref:countblank"] },
    },
    {
      id: "sum",
      label: "合算",
      call: { fn: "sum-of-cases", caseIds: ["counta", "countblank"] },
      anchor: "A1",
      range: countRange,
      expected: { kind: "number", value: 4 },
      reading: "重複して数えます。",
      evidence: {
        status: "documented",
        sourceRefIds: ["ref:counta", "ref:countblank"],
      },
    },
  ],
  methodIds: [],
  caveats: ["見た目だけで判定しません。"],
  references: [
    { id: "ref:counta", title: "COUNTA", publisher: "Microsoft" },
    { id: "ref:countblank", title: "COUNTBLANK", publisher: "Microsoft" },
  ],
  accessibilitySummary: "セル種類と結果を文章でも表示します。",
  difficulty: 2,
  estimatedMinutes: 5,
  contentVersion: "0.1.0",
};

function validate(candidate: ExcelGuideEntry) {
  return validateContentDocuments([
    {
      relativePath: "content/excel/count-family.md",
      frontMatter: candidate,
      body: "# COUNT 系関数\n",
    },
  ]);
}

describe("Excel 工房の版選択", () => {
  it("確定した機能表と4段階選択を使う", () => {
    expect(EXCEL_CAPABILITY_MATRIX["dynamic-array"]["excel-2016"]).toBe(
      "unavailable",
    );
    const support = structuredClone(guide.support);
    support.primary.requires = ["dynamic-array"];
    support.fallbacks = [
      {
        id: "legacy",
        whenMissing: ["dynamic-array"],
        differenceNote: "従来式を使います。",
        method: { ...support.primary, id: "legacy", requires: [] },
      },
    ];
    expect(methodAvailability(support.primary, "excel-2016")).toBe(
      "unavailable",
    );
    expect(selectExcelMethod(support, "excel-2016")).toMatchObject({
      availability: "available",
      fallbackId: "legacy",
    });
    expect(supportedReleases(support).available).toContain("excel-2016");
    expect(
      selectableExcelReleases([
        { ...guide, support: { ...support, fallbacks: [] } },
      ]),
    ).not.toContain("excel-2019");
  });

  it("挙動式を構造から生成する", () => {
    expect(formatBehaviorFormula(guide.behaviors[0]!, guide.behaviors)).toBe(
      "=COUNTA(A1:A3)",
    );
    expect(formatBehaviorFormula(guide.behaviors[2]!, guide.behaviors)).toBe(
      "=COUNTA(A1:A3)+COUNTBLANK(A1:A3)",
    );
  });
});

describe("Excel 工房の品質ゲート", () => {
  const cases: Array<{
    code: `CONTENT-EXCEL-00${1 | 2 | 3 | 4 | 5 | 6 | 7}`;
    mutate: (candidate: ExcelGuideEntry) => void;
  }> = [
    {
      code: "CONTENT-EXCEL-001",
      mutate: (candidate) => {
        delete candidate.support.primary.formula;
        candidate.support.primary.procedures = [];
      },
    },
    {
      code: "CONTENT-EXCEL-002",
      mutate: (candidate) => {
        candidate.support.primary.requires = ["dynamic-array"];
        candidate.support.fallbacks = [
          {
            id: "bad",
            whenMissing: ["xlookup"],
            differenceNote: "不整合な代替",
            method: { ...candidate.support.primary, id: "bad", requires: [] },
          },
        ];
      },
    },
    {
      code: "CONTENT-EXCEL-003",
      mutate: (candidate) => {
        candidate.support.primary.formula!.arguments[0]!.match = "B1:B3";
      },
    },
    {
      code: "CONTENT-EXCEL-004",
      mutate: (candidate) => {
        candidate.kind = "operation";
      },
    },
    {
      code: "CONTENT-EXCEL-005",
      mutate: (candidate) => {
        candidate.behaviors[0]!.evidence.sourceRefIds = ["ref:missing"];
      },
    },
    {
      code: "CONTENT-EXCEL-006",
      mutate: (candidate) => {
        candidate.kind = "toolpak";
      },
    },
    {
      code: "CONTENT-EXCEL-007",
      mutate: (candidate) => {
        candidate.behaviors[0]!.anchor = "1A";
      },
    },
  ];

  for (const { code, mutate } of cases) {
    it(`${code} を検出する`, () => {
      const candidate = structuredClone(guide);
      mutate(candidate);
      expect(validate(candidate).findings.map((finding) => finding.code)).toContain(
        code,
      );
    });
  }
});
