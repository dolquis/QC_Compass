import { mkdtemp, mkdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, expectTypeOf, it } from "vitest";
import { z } from "zod";
import {
  interactiveLessonSchema,
  methodEntrySchema,
  type ExcelGuideEntry,
  type InteractiveLesson,
  type MethodEntry,
} from "./index.ts";
import {
  buildSearchDocuments,
  formatFinding,
  normalizeSearchTerm,
  validateContentDirectory,
  validateContentDocuments,
  validationExitCode,
  validationSummary,
  type ContentDocument,
  type QualityCode,
  type ValidationOptions,
} from "./validation.ts";

const meanMethod: MethodEntry = {
  schemaVersion: "0",
  id: "method:mean",
  kind: "metric",
  category: "atlas",
  name: "平均",
  funTitle: "みんなで山分け",
  subtitle: "値の合計を件数で割る代表値",
  humorLevel: 1,
  aliases: ["算術平均"],
  searchTerms: ["平均値"],
  summary: "データ全体の中心を合計と件数から表します。",
  problemIntents: ["データの中心を知りたい"],
  dataRequirements: [
    {
      role: "measurement",
      columnTypes: ["number"],
      required: true,
      minRows: 1,
      note: "数値列が必要です。",
    },
  ],
  answers: ["データの中心"],
  cannotAnswer: ["分布の形"],
  assumptions: [
    {
      id: "assume:numeric-scale",
      statement: "数値尺度であること",
      checkHint: "列の意味を確認します。",
      ifViolated: "別の要約方法を選びます。",
    },
  ],
  risks: [
    {
      id: "outlier-sensitive",
      statement: "外れ値の影響を受けます。",
      severity: "medium",
      mitigation: "中央値も確認します。",
    },
  ],
  avoidWhen: ["極端な外れ値だけで判断したくない場合"],
  companions: [{ targetId: "method:median", reason: "外れ値への頑健性を比較します。" }],
  alternatives: [{ targetId: "method:median", reason: "順位に基づく中心を使います。" }],
  excelIds: ["excel:average"],
  formulas: [
    {
      id: "formula:mean",
      label: "算術平均",
      notation: "unicode-math",
      levels: { none: "合計を件数で割ります。", practical: "x̄ = Σx / n" },
      variables: [{ symbol: "n", meaning: "件数" }],
      sourceRefIds: ["ref:nist"],
    },
  ],
  caseIds: ["case:mean"],
  lessonIds: ["lesson:mean-vs-median"],
  recipeIds: ["recipe:basic"],
  references: [
    {
      id: "ref:nist",
      title: "NIST Engineering Statistics Handbook",
      publisher: "NIST",
    },
  ],
  difficulty: 1,
  estimatedMinutes: 5,
  accessibilitySummary: "平均値をテキストでも説明します。",
  contentVersion: "0.1.0",
};

const medianMethod: MethodEntry = {
  ...structuredClone(meanMethod),
  id: "method:median",
  name: "中央値",
  funTitle: "真ん中の席",
  subtitle: "並べた値の中央にある代表値",
  aliases: ["メディアン"],
  searchTerms: ["中央"],
  companions: [{ targetId: "method:mean", reason: "代表値どうしを比較します。" }],
  alternatives: [{ targetId: "method:mean", reason: "全データを使う中心を確認します。" }],
  excelIds: ["excel:median"],
  formulas: [
    {
      id: "formula:median",
      label: "中央値",
      notation: "plain",
      levels: { none: "並べた中央の値です。", practical: "median(x)" },
      variables: [{ symbol: "x", meaning: "観測値" }],
      sourceRefIds: ["ref:nist-median"],
    },
  ],
  references: [
    {
      id: "ref:nist-median",
      title: "NIST Median",
      publisher: "NIST",
    },
  ],
};

const lesson: InteractiveLesson = {
  schemaVersion: "0",
  id: "lesson:mean-vs-median",
  category: "intuition-lab",
  name: "平均と中央値",
  funTitle: "外れ値を一つ足してみる",
  subtitle: "外れ値で二つの代表値がどう動くか比べる",
  humorLevel: 1,
  question: "外れ値を足すと何が変わるでしょうか。",
  prediction: {
    question: "どちらが大きく動きますか。",
    options: [
      {
        id: "mean",
        label: "平均",
        isTypicalMisconception: false,
        feedback: "平均はすべての値の影響を受けます。",
      },
    ],
    revealAfter: "first-interaction",
  },
  simulation: {
    kind: "dataset-edit",
    datasetId: "dataset:mean-median",
    controls: [
      {
        kind: "add-outlier",
        id: "add-outlier",
        label: "外れ値を追加",
        valueRange: [0, 100],
      },
    ],
    seed: 648,
    generatorVersion: "0",
  },
  metrics: [
    {
      id: "mean",
      methodId: "method:mean",
      label: "平均",
      statistic: "mean",
      decimals: 1,
      emphasizeOnChange: true,
    },
    {
      id: "median",
      methodId: "method:median",
      label: "中央値",
      statistic: "median",
      decimals: 1,
      emphasizeOnChange: true,
    },
  ],
  observations: [
    {
      id: "after-outlier",
      when: { kind: "control-used", controlId: "add-outlier" },
      message: {
        lead: "平均のほうが大きく動きます。",
        why: "平均はすべての値を使うためです。",
        checkNext: "元データも確認してください。",
      },
      humorLevel: 1,
    },
  ],
  fallbackObservation: {
    lead: "まだ操作していません。",
    why: "基準データだけを表示しているためです。",
    checkNext: "外れ値を追加してください。",
  },
  pitfalls: [
    {
      id: "outlier",
      label: "外れ値の影響",
      controlId: "add-outlier",
      expectedEffect: "平均が大きく動きます。",
      organization: "outlier-committee",
    },
  ],
  comparison: [
    {
      id: "center",
      label: "中心の比較",
      methodIds: ["method:mean", "method:median"],
      point: "外れ値への反応が異なります。",
    },
  ],
  excelLinks: [
    {
      excelId: "excel:average",
      methodId: "method:mean",
      note: "AVERAGE 関数で再現できます。",
    },
  ],
  conclusion: {
    takeaways: ["平均と中央値を併記します。"],
    fieldCheckPrompt: "外れ値の有無を確認してください。",
    relatedMethodIds: ["method:mean", "method:median"],
  },
  methodIds: ["method:mean", "method:median"],
  accessibilitySummary: "操作結果を数値と文章で通知します。",
  estimatedMinutes: 10,
  contentVersion: "0.1.0",
};

const knownIds = [
  "case:mean",
  "recipe:basic",
  "dataset:mean-median",
  "excel:average",
  "excel:median",
];
const temporaryDirectories: string[] = [];

afterEach(async () => {
  await Promise.all(
    temporaryDirectories.splice(0).map((path) => rm(path, { recursive: true, force: true })),
  );
});

function validDocuments(): ContentDocument[] {
  return [
    {
      relativePath: "content/methods/mean.md",
      frontMatter: structuredClone(meanMethod),
      body: "# 平均\n",
    },
    {
      relativePath: "content/methods/median.md",
      frontMatter: structuredClone(medianMethod),
      body: "# 中央値\n",
    },
    {
      relativePath: "content/lessons/mean-vs-median.md",
      frontMatter: structuredClone(lesson),
      body:
        "# 平均と中央値\n\n## 現場の相談\n\n外れ値を確認します。\n\n## 種明かし\n\n指標を組み合わせます。\n",
    },
  ];
}

function excelGuideDocument(
  id: "excel:average" | "excel:median",
  methodId: "method:mean" | "method:median",
): ContentDocument {
  const name = id === "excel:average" ? "AVERAGE 関数" : "MEDIAN 関数";
  const entry: ExcelGuideEntry = {
    schemaVersion: "0",
    id,
    kind: "function",
    category: "excel-workshop",
    name,
    funTitle: "Excel 集計係",
    subtitle: "数値範囲から代表値を求める",
    humorLevel: 2,
    aliases: [name.replace(" 関数", "")],
    searchTerms: [name],
    summary: `${name}を使います。`,
    purposes: ["代表値をExcelで求めたい"],
    support: {
      primary: {
        id: "primary",
        label: name,
        requires: [],
        formula: {
          text: id === "excel:average" ? "=AVERAGE(A1:A3)" : "=MEDIAN(A1:A3)",
          arguments: [
            {
              id: "range",
              match: "A1:A3",
              role: "範囲",
              description: "対象範囲",
              colorToken: "arg-1",
            },
          ],
        },
        procedures: [],
        resultCheck: "結果を確認します。",
      },
      fallbacks: [],
    },
    behaviors: [],
    methodIds: [methodId],
    caveats: ["対象範囲を確認します。"],
    references: [{ id: "ref:nist", title: "NIST", publisher: "NIST" }],
    accessibilitySummary: "数式と対象範囲を表示します。",
    difficulty: 1,
    estimatedMinutes: 5,
    contentVersion: "0.1.0",
  };
  return {
    relativePath: `content/excel/${id.replace("excel:", "")}.md`,
    frontMatter: entry,
    body: `# ${name}\n`,
  };
}

function serializeMarkdown(document: ContentDocument): string {
  return `---\n${JSON.stringify(document.frontMatter)}\n---\n${document.body}`;
}

function validateMutation(
  mutate: (documents: ContentDocument[]) => void,
  options: ValidationOptions = {},
) {
  const documents = validDocuments();
  mutate(documents);
  return validateContentDocuments(documents, { knownIds, ...options });
}

type MutableMethodEntry = Omit<MethodEntry, "accessibilitySummary" | "humorLevel"> & {
  accessibilitySummary?: string;
  humorLevel?: number;
};

function frontMatter(document: ContentDocument): MutableMethodEntry {
  return document.frontMatter as MutableMethodEntry;
}

describe("content schemas", () => {
  it("MethodEntry と InteractiveLesson の型と Zod スキーマが一致する", () => {
    expect(methodEntrySchema.parse(meanMethod)).toEqual(meanMethod);
    expect(interactiveLessonSchema.parse(lesson)).toEqual(lesson);
    expectTypeOf<z.infer<typeof methodEntrySchema>>().toEqualTypeOf<MethodEntry>();
    expectTypeOf<z.infer<typeof interactiveLessonSchema>>().toEqualTypeOf<InteractiveLesson>();
  });
});

describe("validateContentDocuments", () => {
  it("正常なコンテンツは strict モードでも成功する", () => {
    const report = validateContentDocuments(validDocuments(), { knownIds });

    expect(report.findings).toEqual([]);
    expect(validationExitCode(report, true)).toBe(0);
  });

  const errorCases: Array<{
    code: QualityCode;
    mutate: (documents: ContentDocument[]) => void;
  }> = [
    {
      code: "CONTENT-REQ-001",
      mutate: ([document]) => {
        frontMatter(document!).searchTerms = [];
      },
    },
    {
      code: "CONTENT-REF-001",
      mutate: ([document]) => {
        frontMatter(document!).caseIds = ["case:missing"];
      },
    },
    {
      code: "CONTENT-RISK-001",
      mutate: ([document]) => {
        frontMatter(document!).risks[0]!.mitigation = "";
      },
    },
    {
      code: "CONTENT-PAIR-001",
      mutate: ([document]) => {
        frontMatter(document!).companions[0]!.targetId = "method:mean";
      },
    },
    {
      code: "CONTENT-SRC-001",
      mutate: ([document]) => {
        frontMatter(document!).formulas[0]!.sourceRefIds = [];
      },
    },
    {
      code: "CONTENT-MATH-001",
      mutate: ([document]) => {
        document!.body = "```latex\nx = 1\n```\n";
      },
    },
    {
      code: "CONTENT-DUP-001",
      mutate: ([document]) => {
        document!.relativePath = "content/methods/wrong-name.md";
      },
    },
    {
      code: "CONTENT-TERM-001",
      mutate: ([document]) => {
        frontMatter(document!).aliases = ["ＡＶＥＲＡＧＥ", "average"];
      },
    },
    {
      code: "CONTENT-A11Y-001",
      mutate: ([document]) => {
        const value = frontMatter(document!);
        value.kind = "chart";
        delete value.accessibilitySummary;
      },
    },
    {
      code: "CONTENT-HUMOR-001",
      mutate: ([document]) => {
        delete frontMatter(document!).humorLevel;
      },
    },
    {
      code: "CONTENT-HUMOR-002",
      mutate: ([document]) => {
        frontMatter(document!).humorLevel = 3;
      },
    },
    {
      code: "CONTENT-TITLE-001",
      mutate: ([document]) => {
        frontMatter(document!).name = "";
      },
    },
    {
      code: "CONTENT-TITLE-002",
      mutate: ([document]) => {
        frontMatter(document!).funTitle = "平均";
      },
    },
    {
      code: "CONTENT-TITLE-003",
      mutate: ([document]) => {
        frontMatter(document!).subtitle = "平均";
      },
    },
    {
      code: "CONTENT-ORG-001",
      mutate: ([document]) => {
        document!.body = "統計異常対策庁という将来候補名はまだ使用できません。";
      },
    },
  ];

  it.each(errorCases)("$code を検出する", ({ code, mutate }) => {
    const report = validateMutation(mutate);
    expect(report.findings.map((finding) => finding.code)).toContain(code);
    expect(validationExitCode(report, false)).toBe(1);
  });

  it("複数のスキーマ違反をフィールド別のコードで報告する", () => {
    const report = validateMutation(([document]) => {
      const fields = document!.frontMatter as Record<string, unknown>;
      fields.name = 42;
      delete fields.humorLevel;
      fields.estimatedMinutes = 0;
    });

    expect(
      report.findings.map(({ code, fieldPath }) => ({ code, fieldPath })),
    ).toEqual(
      expect.arrayContaining([
        { code: "CONTENT-TITLE-001", fieldPath: "name" },
        { code: "CONTENT-HUMOR-001", fieldPath: "humorLevel" },
        { code: "CONTENT-REQ-001", fieldPath: "estimatedMinutes" },
      ]),
    );
    expect(report.findings.map((finding) => finding.fieldPath)).not.toContain(
      "(root)",
    );
  });

  it("重複 ID の各ファイルを報告し、先に現れた原稿も品質検査する", () => {
    const documents = validDocuments();
    documents[0]!.frontMatter = {
      ...structuredClone(meanMethod),
      summary: "統計異常対策庁が確認します。",
    };
    documents.push({
      relativePath: "content/atlas/mean.md",
      frontMatter: structuredClone(meanMethod),
      body: "# 平均の複製\n",
    });

    const report = validateContentDocuments(documents, { knownIds });
    const duplicatePaths = report.findings
      .filter((finding) => finding.code === "CONTENT-DUP-001")
      .map((finding) => finding.relativePath);

    expect(duplicatePaths).toEqual(
      expect.arrayContaining([
        "content/methods/mean.md",
        "content/atlas/mean.md",
      ]),
    );
    expect(report.findings).toContainEqual(
      expect.objectContaining({
        code: "CONTENT-ORG-001",
        relativePath: "content/methods/mean.md",
      }),
    );
  });

  it("複数ファイル間の参照を解決し、参照先削除を検出する", () => {
    const valid = validateContentDocuments(validDocuments(), { knownIds });
    const missing = validateContentDocuments(
      validDocuments().filter(
        (document) => document.relativePath !== "content/methods/median.md",
      ),
      { knownIds },
    );

    expect(valid.findings.map((finding) => finding.code)).not.toContain(
      "CONTENT-REF-001",
    );
    expect(missing.findings).toContainEqual(
      expect.objectContaining({
        code: "CONTENT-REF-001",
        scope: "method:median",
      }),
    );
  });

  it("aliases、recipeIds、lessonIds、observations は空配列を許可する", () => {
    const report = validateMutation(([document, , lessonDocument]) => {
      frontMatter(document!).aliases = [];
      frontMatter(document!).recipeIds = [];
      frontMatter(document!).lessonIds = [];
      const lessonFields = lessonDocument!.frontMatter as InteractiveLesson;
      lessonFields.observations = [];
    });

    expect(report.findings.map((finding) => finding.code)).not.toContain(
      "CONTENT-REQ-001",
    );
  });

  it("教材本文の H1 と規定 H2 の一致を検査する", () => {
    const invalid = validateMutation(([, , lessonDocument]) => {
      lessonDocument!.body =
        "# 別の教材\n\n## 種明かし\n\n先に答えます。\n\n## 現場の相談\n\nあとで相談します。\n";
    });

    expect(invalid.findings).toContainEqual(
      expect.objectContaining({ code: "CONTENT-LESSON-001" }),
    );
    expect(
      validateContentDocuments(validDocuments(), { knownIds }).findings,
    ).not.toContainEqual(
      expect.objectContaining({ code: "CONTENT-LESSON-001" }),
    );
  });

  it("観察文の3要素を空白だけにできない", () => {
    const invalid = validateMutation(([, , lessonDocument]) => {
      const lessonFields = lessonDocument!.frontMatter as InteractiveLesson;
      lessonFields.fallbackObservation.checkNext = "   ";
    });

    expect(invalid.findings).toContainEqual(
      expect.objectContaining({
        code: "CONTENT-LESSON-002",
        fieldPath: "fallbackObservation.checkNext",
      }),
    );
  });

  it("教材内の指標・操作参照先を検査する", () => {
    const invalid = validateMutation(([, , lessonDocument]) => {
      const lessonFields = lessonDocument!.frontMatter as InteractiveLesson;
      lessonFields.observations[0]!.when = {
        kind: "metric-delta",
        metric: "missing-metric",
        direction: "increase",
        comparator: ">=",
        threshold: 0,
        scale: "absolute",
      };
      lessonFields.pitfalls[0]!.controlId = "missing-control";
    });

    expect(
      invalid.findings
        .filter((finding) => finding.code === "CONTENT-REF-002")
        .map((finding) => finding.scope),
    ).toEqual(
      expect.arrayContaining(["missing-metric", "missing-control"]),
    );
  });

  it("教材内 ID の種別内重複を検査する", () => {
    const invalid = validateMutation(([, , lessonDocument]) => {
      const lessonFields = lessonDocument!.frontMatter as InteractiveLesson;
      lessonFields.metrics.push(structuredClone(lessonFields.metrics[0]!));
    });

    expect(invalid.findings).toContainEqual(
      expect.objectContaining({
        code: "CONTENT-DUP-002",
        fieldPath: "metrics.id",
      }),
    );
  });

  it("観察文と教材本体のネタ濃度を整合させる", () => {
    const invalidObservation = validateMutation(([, , lessonDocument]) => {
      const lessonFields = lessonDocument!.frontMatter as InteractiveLesson;
      lessonFields.observations[0]!.humorLevel = 2;
    });
    const invalidPitfall = validateMutation(([, , lessonDocument]) => {
      const lessonFields = lessonDocument!.frontMatter as InteractiveLesson;
      lessonFields.humorLevel = 0;
    });

    expect(invalidObservation.findings).toContainEqual(
      expect.objectContaining({ code: "CONTENT-HUMOR-004" }),
    );
    expect(invalidPitfall.findings).toContainEqual(
      expect.objectContaining({ code: "CONTENT-HUMOR-004" }),
    );
  });

  it("教材が参照するカルテにリスクと対策を要求する", () => {
    const invalid = validateMutation(([meanDocument, medianDocument]) => {
      frontMatter(meanDocument!).risks = [];
      frontMatter(medianDocument!).risks = [];
    });

    expect(invalid.findings).toContainEqual(
      expect.objectContaining({ code: "CONTENT-PIT-001" }),
    );
  });

  it("複数ファイルの humorLevel 上限違反をそれぞれ報告する", () => {
    const report = validateMutation(([method, , lessonDocument]) => {
      (method!.frontMatter as Record<string, unknown>).humorLevel = 3;
      (lessonDocument!.frontMatter as Record<string, unknown>).humorLevel = 3;
    });

    expect(
      report.findings
        .filter((finding) => finding.code === "CONTENT-HUMOR-002")
        .map((finding) => finding.relativePath),
    ).toEqual([
      "content/methods/mean.md",
      "content/lessons/mean-vs-median.md",
    ]);
  });

  it("frontmatter 内の架空組織名も検査する", () => {
    const future = validateMutation(([document]) => {
      frontMatter(document!).summary = "統計異常対策庁が確認します。";
    });
    const crowded = validateMutation(([document]) => {
      frontMatter(document!).summary = "Excel警察 QC課 が確認します。";
      document!.body = "分母保全機構も登場します。";
    });

    expect(future.findings.map((finding) => finding.code)).toContain(
      "CONTENT-ORG-001",
    );
    expect(crowded.findings.map((finding) => finding.code)).toContain(
      "CONTENT-ORG-002",
    );
  });

  it("同じフィールドにある異なる数式違反を両方報告する", () => {
    const report = validateMutation(([document]) => {
      document!.body = "```latex\nx = 1\n```\n```qc-formula\nformula: formula:mean\n";
    });

    expect(
      report.findings.filter(
        (finding) =>
          finding.code === "CONTENT-MATH-001" &&
          finding.fieldPath === "body",
      ),
    ).toHaveLength(2);
  });

  it("CONTENT-TERM-002 は同義語登録で解消する", () => {
    const mutate = ([, document]: ContentDocument[]) => {
      frontMatter(document!).aliases = ["算術平均"];
    };
    const withoutSynonym = validateMutation(mutate);
    const withSynonym = validateMutation(mutate, {
      synonyms: {
        synonyms: [
          {
            term: "算術平均",
            methodIds: ["method:mean", "method:median"],
            note: "教材内で意図的に共有する語です。",
          },
        ],
      },
    });

    expect(withoutSynonym.findings.map((finding) => finding.code)).toContain(
      "CONTENT-TERM-002",
    );
    expect(withSynonym.findings.map((finding) => finding.code)).not.toContain(
      "CONTENT-TERM-002",
    );
  });

  it("CONTENT-HUMOR-003 は strict のみ失敗し、例外登録で info に降格する", () => {
    const mutate = ([document]: ContentDocument[]) => {
      frontMatter(document!).humorLevel = 0;
    };
    const warningReport = validateMutation(mutate);
    const exceptionReport = validateMutation(mutate, {
      exceptions: {
        exceptions: [
          {
            code: "CONTENT-HUMOR-003",
            target: "method:mean",
            reason: "厳粛な導入として意図した表現です。",
            approvedBy: "content-owner",
            approvedAt: "2026-07-28",
          },
        ],
      },
    });

    expect(validationExitCode(warningReport, false)).toBe(0);
    expect(validationExitCode(warningReport, true)).toBe(1);
    expect(
      exceptionReport.findings.find((finding) => finding.code === "CONTENT-HUMOR-003")
        ?.severity,
    ).toBe("info");
    expect(validationExitCode(exceptionReport, true)).toBe(0);
  });

  it("CONTENT-ORG-002 を検出する", () => {
    const report = validateMutation(([document]) => {
      document!.body = "Excel警察 QC課 と 分母保全機構 が同時に登場します。";
    });

    expect(report.findings.map((finding) => finding.code)).toContain("CONTENT-ORG-002");
  });

  it("CONTENT-EXC-001 と CONTENT-EXC-002 を検出する", () => {
    const invalid = validateMutation(() => undefined, {
      exceptions: {
        exceptions: [
          {
            code: "CONTENT-REQ-001",
            target: "method:mean",
            reason: "error は例外にできません。",
            approvedBy: "content-owner",
            approvedAt: "2026-07-28",
          },
        ],
      },
    });
    const unused = validateMutation(() => undefined, {
      exceptions: {
        exceptions: [
          {
            code: "CONTENT-ORG-002",
            target: "method:mean",
            reason: "現在は不要な例外です。",
            approvedBy: "content-owner",
            approvedAt: "2026-07-28",
          },
        ],
      },
    });

    expect(invalid.findings.map((finding) => finding.code)).toContain("CONTENT-EXC-001");
    expect(unused.findings.map((finding) => finding.code)).toContain("CONTENT-EXC-002");
  });

  it("診断メッセージは code・path・field・修正案を含む", () => {
    const report = validateMutation(([document]) => {
      frontMatter(document!).searchTerms = [];
    });
    const rendered = formatFinding(report.findings[0]!);

    expect(rendered).toMatch(
      /^\[CONTENT-REQ-001\] content\/methods\/mean\.md#searchTerms: .+。.+$/u,
    );
  });

  it("重要度別の件数を集計する", () => {
    const report = validateMutation(([document]) => {
      frontMatter(document!).searchTerms = [];
      frontMatter(document!).humorLevel = 0;
    });

    expect(validationSummary(report)).toEqual({
      error: expect.any(Number),
      warning: 1,
      info: 0,
    });
    expect(validationSummary(report).error).toBeGreaterThan(0);
  });

  it("複数の Markdown をディレクトリから読み込んで検証する", async () => {
    const contentRoot = await mkdtemp(join(tmpdir(), "qc-compass-content-"));
    temporaryDirectories.push(contentRoot);
    await mkdir(join(contentRoot, "methods"), { recursive: true });
    await mkdir(join(contentRoot, "lessons"), { recursive: true });
    await mkdir(join(contentRoot, "excel"), { recursive: true });
    const documents = [
      ...validDocuments(),
      excelGuideDocument("excel:average", "method:mean"),
      excelGuideDocument("excel:median", "method:median"),
    ];
    await Promise.all(
      documents.map((document) =>
        writeFile(
          join(contentRoot, document.relativePath.replace(/^content\//u, "")),
          serializeMarkdown(document),
          "utf8",
        ),
      ),
    );

    await writeFile(
      join(contentRoot, "known-ids.yml"),
      "knownIds:\n  - case:mean\n  - recipe:basic\n  - dataset:mean-median\n",
      "utf8",
    );

    const report = await validateContentDirectory(contentRoot);

    expect(report.findings).toEqual([]);
    expect(report.entries).toHaveLength(5);
    expect(validationExitCode(report, true)).toBe(0);
  });

  it("壊れた例外 YAML を CONTENT-EXC-001 として報告する", async () => {
    const contentRoot = await mkdtemp(join(tmpdir(), "qc-compass-content-"));
    temporaryDirectories.push(contentRoot);
    await mkdir(join(contentRoot, "glossary"), { recursive: true });
    await writeFile(join(contentRoot, "gate-exceptions.yml"), "exceptions: [\n", "utf8");

    const report = await validateContentDirectory(contentRoot);

    expect(report.findings.map((finding) => finding.code)).toContain("CONTENT-EXC-001");
  });

  it("コメントだけの例外 YAML は空の例外登録として扱う", async () => {
    const contentRoot = await mkdtemp(join(tmpdir(), "qc-compass-content-"));
    temporaryDirectories.push(contentRoot);
    await mkdir(join(contentRoot, "glossary"), { recursive: true });
    await writeFile(
      join(contentRoot, "gate-exceptions.yml"),
      "# 現在、例外登録はありません。\n",
      "utf8",
    );

    const report = await validateContentDirectory(contentRoot);

    expect(report.findings.map((finding) => finding.code)).not.toContain(
      "CONTENT-EXC-001",
    );
  });

  it("壊れた同義語 YAML を品質ゲート違反として報告する", async () => {
    const contentRoot = await mkdtemp(join(tmpdir(), "qc-compass-content-"));
    temporaryDirectories.push(contentRoot);
    await mkdir(join(contentRoot, "glossary"), { recursive: true });
    await writeFile(
      join(contentRoot, "glossary", "synonyms.yml"),
      "synonyms: [\n",
      "utf8",
    );

    const report = await validateContentDirectory(contentRoot);

    expect(report.findings).toContainEqual(
      expect.objectContaining({
        code: "CONTENT-REQ-001",
        relativePath: "content/glossary/synonyms.yml",
      }),
    );
  });
});

describe("search metadata", () => {
  it("NFKC・小文字化・空白正規化を適用する", () => {
    expect(normalizeSearchTerm("  ＡＶＥＲＡＧＥ   関数  ")).toBe("average 関数");
  });

  it("検索キーに funTitle を含めない", () => {
    const [searchDocument] = buildSearchDocuments([meanMethod]);

    expect(searchDocument?.name).toBe("平均");
    expect(searchDocument).not.toHaveProperty("funTitle");
  });
});
