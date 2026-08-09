import { readdir, readFile } from "node:fs/promises";
import { basename, relative, resolve } from "node:path";
import { parse as parseYaml } from "yaml";
import {
  excelGuideEntrySchema,
  gateExceptionFileSchema,
  interactiveLessonSchema,
  isExcelGuideEntry,
  isMethodEntry,
  knownContentIdFileSchema,
  methodEntrySchema,
  synonymFileSchema,
  type ContentEntry,
  type ExcelBehaviorCase,
  type ExcelGuideEntry,
  type GateExceptionFile,
  type InteractiveLesson,
  type MethodEntry,
  type SynonymFile,
} from "./schema.ts";
import {
  EXCEL_RELEASES,
  selectExcelMethod,
  supportedReleases,
} from "./excel.ts";

export type ValidationSeverity = "error" | "warning" | "info";

export interface ContentDocument {
  relativePath: string;
  frontMatter: unknown;
  body: string;
}

export interface ValidationFinding {
  code: QualityCode;
  severity: ValidationSeverity;
  relativePath: string;
  fieldPath: string;
  message: string;
  targetId?: string;
  scope?: string;
}

export interface ValidationReport {
  findings: ValidationFinding[];
  entries: ContentEntry[];
}

export interface ValidationOptions {
  exceptions?: unknown;
  synonyms?: unknown;
  knownIds?: Iterable<string>;
  initialFindings?: ValidationFinding[];
}

export const qualityCodeSeverity = {
  "CONTENT-REQ-001": "error",
  "CONTENT-REF-001": "error",
  "CONTENT-EXCEL-001": "error",
  "CONTENT-EXCEL-002": "error",
  "CONTENT-EXCEL-003": "error",
  "CONTENT-EXCEL-004": "error",
  "CONTENT-EXCEL-005": "error",
  "CONTENT-EXCEL-006": "error",
  "CONTENT-EXCEL-007": "error",
  "CONTENT-RISK-001": "error",
  "CONTENT-PAIR-001": "error",
  "CONTENT-SRC-001": "error",
  "CONTENT-MATH-001": "error",
  "CONTENT-DUP-001": "error",
  "CONTENT-TERM-001": "error",
  "CONTENT-TERM-002": "warning",
  "CONTENT-A11Y-001": "error",
  "CONTENT-HUMOR-001": "error",
  "CONTENT-HUMOR-002": "error",
  "CONTENT-HUMOR-003": "warning",
  "CONTENT-TITLE-001": "error",
  "CONTENT-TITLE-002": "error",
  "CONTENT-TITLE-003": "error",
  "CONTENT-ORG-001": "error",
  "CONTENT-ORG-002": "warning",
  "CONTENT-LESSON-001": "error",
  "CONTENT-LESSON-002": "error",
  "CONTENT-REF-002": "error",
  "CONTENT-DUP-002": "error",
  "CONTENT-HUMOR-004": "error",
  "CONTENT-PIT-001": "error",
  "CONTENT-EXC-001": "error",
  "CONTENT-EXC-002": "warning",
} as const satisfies Record<string, ValidationSeverity>;

export type QualityCode = keyof typeof qualityCodeSeverity;

const humorBounds = {
  "intuition-lab": [1, 2],
  "pitfall-lab": [2, 3],
  "excel-workshop": [2, 3],
  "advanced-lab": [1, 2],
  atlas: [1, 2],
  recipe: [1, 2],
  "own-data": [0, 1],
  safety: [0, 0],
} as const;

const allowedOrganizations = [
  "Excel警察 QC課",
  "分母保全機構",
  "外れ値管理委員会",
] as const;
const futureOrganizations = [
  "統計異常対策庁",
  "相関監察室",
  "測定信頼性監査局",
  "Cpk適正利用推進本部",
  "データ層別庁",
  "管理限界警備隊",
  "残差解析部",
] as const;
const warningCodes = new Set<QualityCode>(
  Object.entries(qualityCodeSeverity)
    .filter(
      ([code, severity]) =>
        severity === "warning" && !code.startsWith("CONTENT-EXC-"),
    )
    .map(([code]) => code as QualityCode),
);

function nonBlank(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

export function normalizeSearchTerm(value: string): string {
  return value.normalize("NFKC").toLowerCase().trim().replace(/\s+/gu, " ");
}

function makeFinding(
  document: Pick<ContentDocument, "relativePath">,
  code: QualityCode,
  fieldPath: string,
  message: string,
  targetId?: string,
  scope?: string,
): ValidationFinding {
  return {
    code,
    severity: qualityCodeSeverity[code],
    relativePath: document.relativePath,
    fieldPath,
    message,
    ...(targetId ? { targetId } : {}),
    ...(scope ? { scope } : {}),
  };
}

function schemaCode(path: PropertyKey[]): QualityCode {
  const first = String(path[0] ?? "");
  if (first === "humorLevel") return "CONTENT-HUMOR-001";
  if (first === "name") return "CONTENT-TITLE-001";
  if (first === "subtitle") return "CONTENT-TITLE-003";
  if (first === "accessibilitySummary") return "CONTENT-A11Y-001";
  return "CONTENT-REQ-001";
}

function selectEntrySchema(frontMatter: unknown) {
  const fields =
    frontMatter && typeof frontMatter === "object"
      ? (frontMatter as Record<string, unknown>)
      : undefined;
  const id = typeof fields?.id === "string" ? fields.id : undefined;
  if (id?.startsWith("lesson:") || (fields && "question" in fields && !("kind" in fields))) {
    return interactiveLessonSchema;
  }
  if (id?.startsWith("excel:") || id?.startsWith("toolpak:")) {
    return excelGuideEntrySchema;
  }
  return methodEntrySchema;
}

function collectStringValues(value: unknown): string[] {
  if (typeof value === "string") return [value];
  if (Array.isArray(value)) return value.flatMap(collectStringValues);
  if (value && typeof value === "object") {
    return Object.values(value).flatMap(collectStringValues);
  }
  return [];
}

function validateFormulaFences(
  document: ContentDocument,
  method: MethodEntry | undefined,
  push: (finding: ValidationFinding) => void,
): void {
  const invalidFence = /^```(?:math|latex)\s*$/gimu.test(document.body);
  const formulaIds = new Set(method?.formulas.map((formula) => formula.id) ?? []);
  const lines = document.body.split(/\r?\n/u);
  let open = false;

  if (invalidFence) {
    push(
      makeFinding(
        document,
        "CONTENT-MATH-001",
        "body",
        "許可外の数式フェンスがあります。qc-formula を使ってください",
        method?.id,
      ),
    );
  }

  for (const [index, line] of lines.entries()) {
    if (/^```qc-formula\s*$/u.test(line)) {
      if (open) {
        push(
          makeFinding(
            document,
            "CONTENT-MATH-001",
            `body:${index + 1}`,
            "qc-formula フェンスが入れ子です。先のフェンスを閉じてください",
            method?.id,
          ),
        );
      }
      open = true;
      continue;
    }
    if (open && /^```\s*$/u.test(line)) {
      open = false;
      continue;
    }
    if (open) {
      const match = /^formula:\s*(\S+)\s*$/u.exec(line);
      if (match?.[1] && !formulaIds.has(match[1])) {
        push(
          makeFinding(
            document,
            "CONTENT-MATH-001",
            `body:${index + 1}`,
            `数式 ${match[1]} が formulas にありません。参照先を登録してください`,
            method?.id,
            match[1],
          ),
        );
      }
    }
  }

  if (open) {
    push(
      makeFinding(
        document,
        "CONTENT-MATH-001",
        "body",
        "qc-formula フェンスが閉じていません。終端の ``` を追加してください",
        method?.id,
      ),
    );
  }
}

function entryReferences(entry: ContentEntry): Array<readonly [string, string]> {
  if (isMethodEntry(entry)) {
    return [
      ...entry.companions.map((item) => ["companions", item.targetId] as const),
      ...entry.alternatives.map((item) => ["alternatives", item.targetId] as const),
      ...entry.caseIds.map((id) => ["caseIds", id] as const),
      ...entry.lessonIds.map((id) => ["lessonIds", id] as const),
      ...entry.recipeIds.map((id) => ["recipeIds", id] as const),
      ...entry.excelIds.map((id) => ["excelIds", id] as const),
      ...entry.formulas.flatMap((formula) =>
        formula.sourceRefIds.map((id) => ["sourceRefIds", id] as const),
      ),
    ];
  }
  if (isExcelGuideEntry(entry)) {
    return [
      ...entry.methodIds.map((id) => ["methodIds", id] as const),
      ...(entry.sampleDatasetId
        ? [["sampleDatasetId", entry.sampleDatasetId] as const]
        : []),
      ...entry.behaviors.flatMap((behavior) =>
        behavior.evidence.sourceRefIds.map(
          (id) => ["behaviors.evidence.sourceRefIds", id] as const,
        ),
      ),
    ];
  }
  return [
    ...entry.methodIds.map((id) => ["methodIds", id] as const),
    ["datasetId", entry.simulation.datasetId],
    ...entry.metrics.map((metric) => ["metrics.methodId", metric.methodId] as const),
    ...entry.comparison.flatMap((step) =>
      step.methodIds.map((id) => ["comparison.methodIds", id] as const),
    ),
    ...entry.excelLinks.flatMap((link) => [
      ["excelLinks.excelId", link.excelId] as const,
      ["excelLinks.methodId", link.methodId] as const,
    ]),
    ...entry.conclusion.relatedMethodIds.map(
      (id) => ["conclusion.relatedMethodIds", id] as const,
    ),
  ];
}

function observationReferences(
  condition: InteractiveLesson["observations"][number]["when"],
  fieldPath: string,
): Array<readonly [string, string, "metric" | "control"]> {
  if (condition.kind === "all") {
    return condition.conditions.flatMap((item, index) =>
      observationReferences(item, `${fieldPath}.conditions.${index}`),
    );
  }
  switch (condition.kind) {
    case "control-used":
      return [[`${fieldPath}.controlId`, condition.controlId, "control"]];
    case "metric-threshold":
    case "metric-delta":
      return [[`${fieldPath}.metric`, condition.metric, "metric"]];
    case "metric-gap":
      return [
        [`${fieldPath}.metricA`, condition.metricA, "metric"],
        [`${fieldPath}.metricB`, condition.metricB, "metric"],
      ];
  }
}

function flipReferences(
  condition: NonNullable<
    InteractiveLesson["pitfalls"][number]["conclusionFlip"]
  >["when"],
  fieldPath: string,
): Array<readonly [string, string, "metric"]> {
  switch (condition.kind) {
    case "metric-order":
      return [
        [`${fieldPath}.metricA`, condition.metricA, "metric"],
        [`${fieldPath}.metricB`, condition.metricB, "metric"],
      ];
    case "threshold-cross":
    case "sign-change":
      return [[`${fieldPath}.metric`, condition.metric, "metric"]];
  }
}

function duplicateValues(values: readonly string[]): string[] {
  const seen = new Set<string>();
  const duplicates = new Set<string>();
  for (const value of values) {
    if (seen.has(value)) duplicates.add(value);
    seen.add(value);
  }
  return [...duplicates];
}

function countOccurrences(haystack: string, needle: string): number {
  if (needle === "") return 0;
  let count = 0;
  let from = 0;
  while (from <= haystack.length - needle.length) {
    const index = haystack.indexOf(needle, from);
    if (index < 0) break;
    count += 1;
    from = index + needle.length;
  }
  return count;
}

function hasBehaviorCycle(
  behavior: ExcelBehaviorCase,
  behaviorsById: ReadonlyMap<string, ExcelBehaviorCase>,
  visiting = new Set<string>(),
): boolean {
  if (behavior.call.fn !== "sum-of-cases") return false;
  if (visiting.has(behavior.id)) return true;
  const next = new Set(visiting).add(behavior.id);
  return behavior.call.caseIds.some((id) => {
    const referenced = behaviorsById.get(id);
    return referenced ? hasBehaviorCycle(referenced, behaviorsById, next) : false;
  });
}

function validateExcelGuide(
  document: ContentDocument,
  entry: ExcelGuideEntry,
  push: (finding: ValidationFinding) => void,
): void {
  const methods = [
    entry.support.primary,
    ...entry.support.fallbacks.map(({ method }) => method),
  ];
  const releases = supportedReleases(entry.support);
  if (
    releases.available.length + releases.unverified.length === 0 ||
    methods.some(
      ({ formula, procedures }) => formula === undefined && procedures.length === 0,
    )
  ) {
    push(
      makeFinding(
        document,
        "CONTENT-EXCEL-001",
        "support",
        "各方法には数式または手順が必要で、少なくとも1つのExcel版で表示できる必要があります",
        entry.id,
      ),
    );
  }

  const hasUnavailableRelease = EXCEL_RELEASES.some(
    (release) => selectExcelMethod(entry.support, release).availability === "unavailable",
  );
  const inconsistentFallback = entry.support.fallbacks.some(
    ({ method, whenMissing }) =>
      whenMissing.some(
        (capability) =>
          !entry.support.primary.requires.includes(capability) ||
          method.requires.includes(capability),
      ),
  );
  if (
    (hasUnavailableRelease && !nonBlank(entry.support.noFallbackReason)) ||
    inconsistentFallback
  ) {
    push(
      makeFinding(
        document,
        "CONTENT-EXCEL-002",
        "support.fallbacks",
        "代替不能版の理由と、代替が回避する機能の宣言を整合させてください",
        entry.id,
      ),
    );
  }

  for (const [methodIndex, method] of methods.entries()) {
    const argumentsList = method.formula?.arguments ?? [];
    const duplicateArgumentIds = duplicateValues(argumentsList.map(({ id }) => id));
    if (
      duplicateArgumentIds.length > 0 ||
      argumentsList.some(
        ({ match, occurrence }) =>
          countOccurrences(method.formula?.text ?? "", match) < (occurrence ?? 1),
      )
    ) {
      push(
        makeFinding(
          document,
          "CONTENT-EXCEL-003",
          `support.methods.${methodIndex}.formula.arguments`,
          "数式の引数ラベルは重複しないIDを持ち、指定箇所が数式内に存在する必要があります",
          entry.id,
        ),
      );
    }
    for (const [procedureIndex, procedure] of method.procedures.entries()) {
      if (
        procedure.steps.some(
          ({ uiPath }) =>
            uiPath?.englishLabels !== undefined &&
            uiPath.labels.length !== uiPath.englishLabels.length,
        )
      ) {
        push(
          makeFinding(
            document,
            "CONTENT-EXCEL-004",
            `support.methods.${methodIndex}.procedures.${procedureIndex}.steps.uiPath`,
            "日本語版と英語版のUI経路は同じ要素数で指定してください",
            entry.id,
          ),
        );
      }
    }
  }

  if (
    entry.kind === "operation" &&
    (!entry.support.primary.procedures.some(({ route }) => route === "shortcut") ||
      !entry.support.primary.procedures.some(({ route }) => route === "ribbon"))
  ) {
    push(
      makeFinding(
        document,
        "CONTENT-EXCEL-004",
        "support.primary.procedures",
        "操作ガイドにはショートカットとリボンの両経路が必要です",
        entry.id,
      ),
    );
  }

  const referenceIds = new Set(entry.references.map(({ id }) => id));
  const behaviorsById = new Map(entry.behaviors.map((behavior) => [behavior.id, behavior]));
  for (const [index, behavior] of entry.behaviors.entries()) {
    const missingCaseReference =
      behavior.call.fn === "sum-of-cases" &&
      behavior.call.caseIds.some((id) => !behaviorsById.has(id));
    if (
      behavior.evidence.sourceRefIds.some((id) => !referenceIds.has(id)) ||
      (behavior.evidence.status === "verified" &&
        (behavior.evidence.verifiedOn?.length ?? 0) === 0) ||
      missingCaseReference ||
      hasBehaviorCycle(behavior, behaviorsById)
    ) {
      push(
        makeFinding(
          document,
          "CONTENT-EXCEL-005",
          `behaviors.${index}.evidence`,
          "挙動事例の出所、実機確認記録、事例参照を解決してください",
          entry.id,
          behavior.id,
        ),
      );
    }
    if (
      !/^[A-Za-z]+[1-9][0-9]*$/u.test(behavior.anchor) ||
      (behavior.call.fn === "ISBLANK" && behavior.call.index >= behavior.range.length)
    ) {
      push(
        makeFinding(
          document,
          "CONTENT-EXCEL-007",
          `behaviors.${index}.range`,
          "anchorはA1形式とし、ISBLANKのindexをrange内に収めてください",
          entry.id,
          behavior.id,
        ),
      );
    }
  }

  const invalidPlacement =
    entry.kind === "toolpak"
      ? !entry.id.startsWith("toolpak:") || !entry.support.toolpakPath?.length
      : !entry.id.startsWith("excel:");
  if (invalidPlacement) {
    push(
      makeFinding(
        document,
        "CONTENT-EXCEL-006",
        "kind",
        "toolpakはtoolpak:接頭辞とtoolpakPath、それ以外はexcel:接頭辞が必要です",
        entry.id,
      ),
    );
  }
}

function validateLesson(
  document: ContentDocument,
  lesson: InteractiveLesson,
  methodsById: ReadonlyMap<string, MethodEntry>,
  push: (finding: ValidationFinding) => void,
): void {
  const headings = document.body
    .split(/\r?\n/u)
    .flatMap((line) => {
      const match = /^(#{1,2})\s+(.+?)\s*$/u.exec(line);
      return match ? [{ level: match[1]!.length, text: match[2]! }] : [];
    });
  const levelOne = headings.filter((heading) => heading.level === 1);
  const levelTwo = headings
    .filter((heading) => heading.level === 2)
    .map((heading) => heading.text);
  if (
    levelOne.length !== 1 ||
    levelOne[0]?.text !== lesson.name ||
    levelTwo.length !== 2 ||
    levelTwo[0] !== "現場の相談" ||
    levelTwo[1] !== "種明かし"
  ) {
    push(
      makeFinding(
        document,
        "CONTENT-LESSON-001",
        "body",
        "H1 を教材名と一致させ、H2 は「現場の相談」「種明かし」の順で2件だけ記述してください",
        lesson.id,
      ),
    );
  }

  const messages = [
    ...lesson.observations.map((observation, index) => ({
      value: observation.message,
      path: `observations.${index}.message`,
    })),
    { value: lesson.fallbackObservation, path: "fallbackObservation" },
  ];
  for (const { value, path } of messages) {
    for (const key of ["lead", "why", "checkNext"] as const) {
      if (!nonBlank(value[key])) {
        push(
          makeFinding(
            document,
            "CONTENT-LESSON-002",
            `${path}.${key}`,
            "観察文の lead、why、checkNext は空白にできません",
            lesson.id,
          ),
        );
      }
    }
  }

  const metricIds = new Set(lesson.metrics.map((metric) => metric.id));
  const controlIds = new Set(
    lesson.simulation.controls.map((control) => control.id),
  );
  const internalReferences = [
    ...lesson.observations.flatMap((observation, index) =>
      observationReferences(observation.when, `observations.${index}.when`),
    ),
    ...lesson.pitfalls.flatMap((pitfall, index) => [
      [
        `pitfalls.${index}.controlId`,
        pitfall.controlId,
        "control" as const,
      ] as const,
      ...(pitfall.conclusionFlip
        ? flipReferences(
            pitfall.conclusionFlip.when,
            `pitfalls.${index}.conclusionFlip.when`,
          )
        : []),
    ]),
  ];
  for (const [fieldPath, referencedId, kind] of internalReferences) {
    const known = kind === "metric" ? metricIds : controlIds;
    if (!known.has(referencedId)) {
      push(
        makeFinding(
          document,
          "CONTENT-REF-002",
          fieldPath,
          `教材内の参照先 ${referencedId} がありません。${kind === "metric" ? "metrics" : "simulation.controls"} に登録してください`,
          lesson.id,
          referencedId,
        ),
      );
    }
  }

  const identifierGroups = [
    ["metrics", lesson.metrics.map((item) => item.id)],
    ["simulation.controls", lesson.simulation.controls.map((item) => item.id)],
    ["observations", lesson.observations.map((item) => item.id)],
    ["pitfalls", lesson.pitfalls.map((item) => item.id)],
    ["comparison", lesson.comparison.map((item) => item.id)],
    ["prediction.options", lesson.prediction.options.map((item) => item.id)],
  ] as const;
  for (const [fieldPath, values] of identifierGroups) {
    for (const duplicate of duplicateValues(values)) {
      push(
        makeFinding(
          document,
          "CONTENT-DUP-002",
          `${fieldPath}.id`,
          `教材内 ID ${duplicate} が重複しています。種別内で一意にしてください`,
          lesson.id,
          duplicate,
        ),
      );
    }
  }

  lesson.observations.forEach((observation, index) => {
    if (observation.humorLevel > lesson.humorLevel) {
      push(
        makeFinding(
          document,
          "CONTENT-HUMOR-004",
          `observations.${index}.humorLevel`,
          "観察文のネタ濃度が教材本体を超えています",
          lesson.id,
          observation.id,
        ),
      );
    }
  });
  if (
    lesson.humorLevel === 0 &&
    lesson.pitfalls.some(
      (pitfall) => pitfall.warningLabel || pitfall.organization,
    )
  ) {
    push(
      makeFinding(
        document,
        "CONTENT-HUMOR-004",
        "pitfalls",
        "ネタ濃度 0 の教材では warningLabel と organization を使用できません",
        lesson.id,
      ),
    );
  }

  if (
    !lesson.methodIds.some(
      (methodId) => (methodsById.get(methodId)?.risks.length ?? 0) > 0,
    )
  ) {
    push(
      makeFinding(
        document,
        "CONTENT-PIT-001",
        "methodIds",
        "参照する指標カルテのうち1件以上にリスクと対策を登録してください",
        lesson.id,
      ),
    );
  }
}

function applyExceptions(
  findings: ValidationFinding[],
  rawExceptions: unknown,
): ValidationFinding[] {
  if (rawExceptions == null) return findings;
  const parsed = gateExceptionFileSchema.safeParse(rawExceptions);
  if (!parsed.success) {
    return [
      ...findings,
      makeFinding(
        { relativePath: "content/gate-exceptions.yml" },
        "CONTENT-EXC-001",
        "(root)",
        "例外登録の形式が不正です。必須項目と日付書式を確認してください",
      ),
    ];
  }

  const matched = new Set<number>();
  const result = findings.map((finding) => {
    const index = parsed.data.exceptions.findIndex(
      (exception, candidateIndex) =>
        !matched.has(candidateIndex) &&
        exception.code === finding.code &&
        exception.target === finding.targetId &&
        (!exception.scope || exception.scope === finding.scope),
    );
    if (index < 0) return finding;
    const exception = parsed.data.exceptions[index];
    if (!exception || !warningCodes.has(finding.code)) return finding;
    matched.add(index);
    return { ...finding, severity: "info" as const };
  });

  for (const [index, exception] of parsed.data.exceptions.entries()) {
    if (!warningCodes.has(exception.code as QualityCode)) {
      result.push(
        makeFinding(
          { relativePath: "content/gate-exceptions.yml" },
          "CONTENT-EXC-001",
          `exceptions.${index}.code`,
          "error のコードは例外登録できません。原稿を修正してください",
          exception.target,
          exception.scope,
        ),
      );
    } else if (!matched.has(index)) {
      result.push(
        makeFinding(
          { relativePath: "content/gate-exceptions.yml" },
          "CONTENT-EXC-002",
          `exceptions.${index}`,
          "一致する指摘がありません。不要になった例外登録を削除してください",
          exception.target,
          exception.scope,
        ),
      );
    }
  }
  return result;
}

export function validateContentDocuments(
  documents: readonly ContentDocument[],
  options: ValidationOptions = {},
): ValidationReport {
  const findings = [...(options.initialFindings ?? [])];
  const entries: ContentEntry[] = [];
  const validatedDocuments: Array<{ document: ContentDocument; entry: ContentEntry }> = [];
  const push = (finding: ValidationFinding): void => {
    if (
      !findings.some(
        (item) =>
          item.code === finding.code &&
          item.relativePath === finding.relativePath &&
          item.fieldPath === finding.fieldPath &&
          item.scope === finding.scope &&
          item.message === finding.message,
      )
    ) {
      findings.push(finding);
    }
  };

  for (const document of documents) {
    const parsed = selectEntrySchema(document.frontMatter).safeParse(document.frontMatter);
    const targetId =
      document.frontMatter &&
      typeof document.frontMatter === "object" &&
      "id" in document.frontMatter &&
      typeof document.frontMatter.id === "string"
        ? document.frontMatter.id
        : undefined;
    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        push(
          makeFinding(
            document,
            schemaCode(issue.path),
            issue.path.join(".") || "(root)",
            `${issue.message}。S0-D1 の必須フィールドと型に合わせてください`,
            targetId,
          ),
        );
      }
      validateFormulaFences(document, undefined, push);
      continue;
    }
    entries.push(parsed.data);
    validatedDocuments.push({ document, entry: parsed.data });
  }

  const ids = new Set<string>(options.knownIds ?? []);
  const referenceIds = new Set<string>();
  for (const entry of entries) {
    ids.add(entry.id);
    if (isMethodEntry(entry)) {
      entry.references.forEach((item) => referenceIds.add(item.id));
    } else if (isExcelGuideEntry(entry)) {
      entry.references.forEach((item) => referenceIds.add(item.id));
    }
  }
  referenceIds.forEach((id) => ids.add(id));

  const duplicateGroups = new Map<
    string,
    Array<{ document: ContentDocument; entry: ContentEntry }>
  >();
  for (const validated of validatedDocuments) {
    const group = duplicateGroups.get(validated.entry.id) ?? [];
    group.push(validated);
    duplicateGroups.set(validated.entry.id, group);
  }
  for (const [id, duplicates] of duplicateGroups) {
    if (duplicates.length > 1) {
      for (const { document } of duplicates) {
        const conflicts = duplicates
          .map((item) => item.document.relativePath)
          .filter((path) => path !== document.relativePath);
        push(
          makeFinding(
            document,
            "CONTENT-DUP-001",
            "id",
            `ID ${id} が ${conflicts.join(", ")} と重複しています。一意な ID に変更してください`,
            id,
          ),
        );
      }
    }
  }

  const searchOwners = new Map<string, Set<string>>();
  const synonymResult = synonymFileSchema.safeParse(
    options.synonyms ?? { synonyms: [] },
  );
  if (!synonymResult.success) {
    push(
      makeFinding(
        { relativePath: "content/glossary/synonyms.yml" },
        "CONTENT-REQ-001",
        "(root)",
        "同義語辞書の形式が不正です。必須項目とIDを確認してください",
      ),
    );
  }
  const synonyms: SynonymFile =
    synonymResult.success ? synonymResult.data : { synonyms: [] };
  const methodsById = new Map(
    entries
      .filter(isMethodEntry)
      .map((entry) => [entry.id, entry] as const),
  );

  for (const { document, entry } of validatedDocuments) {
    const requiredArrays = isMethodEntry(entry)
      ? [
          "searchTerms",
          "problemIntents",
          "dataRequirements",
          "answers",
          "cannotAnswer",
          "assumptions",
          "risks",
          "avoidWhen",
          "companions",
          "alternatives",
          "excelIds",
          "formulas",
          "caseIds",
          "references",
        ]
      : isExcelGuideEntry(entry)
        ? [
            "aliases",
            "searchTerms",
            "purposes",
            "caveats",
            "references",
          ]
        : [
          "prediction.options",
          "simulation.controls",
          "metrics",
          "pitfalls",
          "comparison",
          "excelLinks",
          "conclusion.takeaways",
          "conclusion.relatedMethodIds",
          "methodIds",
        ];
    for (const field of requiredArrays) {
      const value = field
        .split(".")
        .reduce<unknown>(
          (candidate, key) =>
            candidate && typeof candidate === "object"
              ? (candidate as Record<string, unknown>)[key]
              : undefined,
          entry,
        );
      if (!Array.isArray(value) || value.length === 0) {
        push(
          makeFinding(
            document,
            "CONTENT-REQ-001",
            field,
            "必須配列が空です。1件以上登録してください",
            entry.id,
          ),
        );
      }
    }

    const slug = entry.id.slice(entry.id.indexOf(":") + 1);
    if (basename(document.relativePath, ".md") !== slug) {
      push(
        makeFinding(
          document,
          "CONTENT-DUP-001",
          "id",
          `ファイル名を ${slug}.md に合わせてください`,
          entry.id,
        ),
      );
    }

    if (!nonBlank(entry.name)) {
      push(
        makeFinding(
          document,
          "CONTENT-TITLE-001",
          "name",
          "正式名が空です。検索可能な正式名を設定してください",
          entry.id,
        ),
      );
    }
    if (!nonBlank(entry.subtitle) || entry.subtitle.trim() === entry.name.trim()) {
      push(
        makeFinding(
          document,
          "CONTENT-TITLE-003",
          "subtitle",
          "説明タイトルが空、または正式名と同じです。内容を説明する別の文を設定してください",
          entry.id,
        ),
      );
    }
    if (
      entry.humorLevel >= 1 &&
      (!nonBlank(entry.funTitle) || entry.funTitle.trim() === entry.name.trim())
    ) {
      push(
        makeFinding(
          document,
          "CONTENT-TITLE-002",
          "funTitle",
          "ネタ名が空、または正式名と同じです。三層タイトルを設定してください",
          entry.id,
        ),
      );
    }

    const [minimumHumor, maximumHumor] = humorBounds[entry.category];
    if (entry.humorLevel > maximumHumor) {
      push(
        makeFinding(
          document,
          "CONTENT-HUMOR-002",
          "humorLevel",
          `カテゴリ上限 ${maximumHumor} を超えています。ネタ濃度を下げてください`,
          entry.id,
        ),
      );
    } else if (entry.humorLevel < minimumHumor) {
      push(
        makeFinding(
          document,
          "CONTENT-HUMOR-003",
          "humorLevel",
          `カテゴリ下限 ${minimumHumor} を下回っています。演出意図を確認してください`,
          entry.id,
        ),
      );
    }

    for (const [field, referencedId] of entryReferences(entry)) {
      if (!ids.has(referencedId)) {
        push(
          makeFinding(
            document,
            "CONTENT-REF-001",
            field,
            `参照先 ${referencedId} がありません。IDを修正するか対象を追加してください`,
            entry.id,
            referencedId,
          ),
        );
      }
    }

    if (isMethodEntry(entry)) {
      if (
        entry.risks.length === 0 ||
        entry.risks.some(
          (risk) => !nonBlank(risk.statement) || !nonBlank(risk.mitigation),
        )
      ) {
        push(
          makeFinding(
            document,
            "CONTENT-RISK-001",
            "risks",
            "弱点または対策が空です。リスクと軽減策を記入してください",
            entry.id,
          ),
        );
      }
      if (
        entry.companions.length === 0 ||
        entry.companions.some(
          (companion) =>
            companion.targetId === entry.id || !nonBlank(companion.reason),
        )
      ) {
        push(
          makeFinding(
            document,
            "CONTENT-PAIR-001",
            "companions",
            "相棒手法が未登録、自己参照、または理由が空です。別の手法と理由を登録してください",
            entry.id,
          ),
        );
      }
      const localReferenceIds = new Set(entry.references.map((item) => item.id));
      if (
        entry.references.length === 0 ||
        entry.formulas.some((formula) =>
          formula.sourceRefIds.length === 0 ||
          formula.sourceRefIds.some((id) => !localReferenceIds.has(id)),
        )
      ) {
        push(
          makeFinding(
            document,
            "CONTENT-SRC-001",
            "references",
            "参考資料が無い、または数式の出所が references にありません。資料を登録してください",
            entry.id,
          ),
        );
      }
      const needsAccessibility =
        entry.kind === "chart" ||
        /!\[[^\]]*\]\(|```(?:mermaid|qc-formula)/u.test(document.body);
      if (needsAccessibility && !nonBlank(entry.accessibilitySummary)) {
        push(
          makeFinding(
            document,
            "CONTENT-A11Y-001",
            "accessibilitySummary",
            "図やグラフのアクセシビリティ要約が空です。読み上げ用の要約を追加してください",
            entry.id,
          ),
        );
      }
      validateFormulaFences(document, entry, push);
      const terms = [...entry.aliases, ...entry.searchTerms];
      const seen = new Set<string>();
      for (const term of terms) {
        const normalized = normalizeSearchTerm(term);
        if (seen.has(normalized)) {
          push(
            makeFinding(
              document,
              "CONTENT-TERM-001",
              "aliases/searchTerms",
              `検索語 ${term} が同一項目内で重複しています。片方を削除してください`,
              entry.id,
              normalized,
            ),
          );
        }
        seen.add(normalized);
        const owners = searchOwners.get(normalized) ?? new Set<string>();
        owners.add(entry.id);
        searchOwners.set(normalized, owners);
      }
    } else if (isExcelGuideEntry(entry)) {
      validateExcelGuide(document, entry, push);
    } else {
      validateLesson(document, entry, methodsById, push);
      if (!nonBlank(entry.accessibilitySummary)) {
        push(
          makeFinding(
            document,
            "CONTENT-A11Y-001",
            "accessibilitySummary",
            "教材のアクセシビリティ要約が空です。操作と変化を文章で説明してください",
            entry.id,
          ),
        );
      }
    }

    const contentText = [document.body, ...collectStringValues(entry)].join("\n");
    const presentAllowedOrganizations = allowedOrganizations.filter((name) =>
      contentText.includes(name),
    );
    const forbiddenOrganization = futureOrganizations.find((name) =>
      contentText.includes(name),
    );
    if (forbiddenOrganization) {
      push(
        makeFinding(
          document,
          "CONTENT-ORG-001",
          "body",
          `${forbiddenOrganization} はMVP対象外です。許可された3組織の表現へ変更してください`,
          entry.id,
          forbiddenOrganization,
        ),
      );
    }
    if (presentAllowedOrganizations.length > 1) {
      push(
        makeFinding(
          document,
          "CONTENT-ORG-002",
          "body",
          "1教材に複数の架空組織が登場しています。原則1組織に絞ってください",
          entry.id,
          presentAllowedOrganizations.join(","),
        ),
      );
    }
  }

  for (const [term, owners] of searchOwners) {
    if (owners.size < 2) continue;
    const covered = synonyms.synonyms.some(
      (synonym) =>
        normalizeSearchTerm(synonym.term) === term &&
        [...owners].every((owner) => synonym.methodIds.includes(owner)),
    );
    if (covered) continue;
    for (const owner of owners) {
      for (const { document } of validatedDocuments.filter(
        ({ entry }) => entry.id === owner,
      )) {
        push(
          makeFinding(
            document,
            "CONTENT-TERM-002",
            "aliases/searchTerms",
            `検索語 ${term} が別項目と衝突しています。同義語辞書または例外へ意図を登録してください`,
            owner,
            term,
          ),
        );
      }
    }
  }

  return {
    entries,
    findings: applyExceptions(findings, options.exceptions),
  };
}

export function formatFinding(finding: ValidationFinding): string {
  return `[${finding.code}] ${finding.relativePath}#${finding.fieldPath}: ${finding.message}`;
}

export function validationSummary(
  report: ValidationReport,
): Record<ValidationSeverity, number> {
  return report.findings.reduce<Record<ValidationSeverity, number>>(
    (counts, finding) => {
      counts[finding.severity] += 1;
      return counts;
    },
    { error: 0, warning: 0, info: 0 },
  );
}

export function validationExitCode(
  report: ValidationReport,
  strict: boolean,
): 0 | 1 {
  return report.findings.some(
    (finding) =>
      finding.severity === "error" ||
      (strict && finding.severity === "warning"),
  )
    ? 1
    : 0;
}

export function buildSearchDocuments(entries: readonly ContentEntry[]) {
  return entries.map((entry) =>
    isMethodEntry(entry)
      ? {
          id: entry.id,
          name: entry.name,
          subtitle: entry.subtitle,
          aliases: entry.aliases,
          searchTerms: entry.searchTerms,
          summary: entry.summary,
        }
      : isExcelGuideEntry(entry)
        ? {
            id: entry.id,
            name: entry.name,
            subtitle: entry.subtitle,
            aliases: entry.aliases,
            searchTerms: [...entry.searchTerms, ...entry.purposes],
            summary: entry.summary,
          }
        : {
          id: entry.id,
          name: entry.name,
          subtitle: entry.subtitle,
          aliases: [],
          searchTerms: [entry.question],
          summary: entry.conclusion.takeaways.join(" "),
          },
  );
}

function parseMarkdown(
  text: string,
  relativePath: string,
): ContentDocument | ValidationFinding {
  if (!text.startsWith("---")) {
    return makeFinding(
      { relativePath },
      "CONTENT-REQ-001",
      "frontMatter",
      "YAML front matter がありません。ファイル先頭へ --- で囲んだメタデータを追加してください",
    );
  }
  const match = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/u.exec(text);
  if (!match?.[1]) {
    return makeFinding(
      { relativePath },
      "CONTENT-REQ-001",
      "frontMatter",
      "YAML front matter が閉じていません。終端の --- を追加してください",
    );
  }
  try {
    return {
      relativePath,
      frontMatter: parseYaml(match[1]),
      body: match[2] ?? "",
    };
  } catch {
    return makeFinding(
      { relativePath },
      "CONTENT-REQ-001",
      "frontMatter",
      "YAMLを解析できません。インデントと引用符を確認してください",
    );
  }
}

async function collectMarkdown(root: string, current = root): Promise<string[]> {
  const paths: string[] = [];
  for (const entry of await readdir(current, { withFileTypes: true })) {
    const path = resolve(current, entry.name);
    if (entry.isDirectory()) {
      paths.push(...(await collectMarkdown(root, path)));
    } else if (
      entry.name.endsWith(".md") &&
      !(current === root && entry.name.toLowerCase() === "readme.md")
    ) {
      paths.push(path);
    }
  }
  return paths;
}

async function readOptionalYaml(path: string): Promise<unknown | undefined> {
  try {
    return parseYaml(await readFile(path, "utf8")) ?? undefined;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return undefined;
    return {};
  }
}

export async function validateContentDirectory(
  contentRoot: string,
  options: Pick<ValidationOptions, "knownIds"> = {},
): Promise<ValidationReport> {
  const documents: ContentDocument[] = [];
  const initialFindings: ValidationFinding[] = [];
  const knownIds = new Set<string>(options.knownIds ?? []);
  const knownIdFile = knownContentIdFileSchema.safeParse(
    (await readOptionalYaml(resolve(contentRoot, "known-ids.yml"))) ?? {
      knownIds: [],
    },
  );
  if (knownIdFile.success) {
    knownIdFile.data.knownIds.forEach((id) => knownIds.add(id));
  } else {
    initialFindings.push({
      code: "CONTENT-REQ-001",
      severity: "error",
      relativePath: "content/known-ids.yml",
      fieldPath: "(root)",
      message:
        "既知 ID 一覧の形式が不正です。case / dataset / recipe の ID を確認してください",
    });
  }
  for (const path of await collectMarkdown(contentRoot)) {
    const relativePath = `content/${relative(contentRoot, path).replaceAll("\\", "/")}`;
    const parsed = parseMarkdown(await readFile(path, "utf8"), relativePath);
    if ("code" in parsed) {
      initialFindings.push(parsed);
    } else {
      documents.push(parsed);
      if (
        parsed.frontMatter &&
        typeof parsed.frontMatter === "object" &&
        "id" in parsed.frontMatter &&
        typeof parsed.frontMatter.id === "string"
      ) {
        knownIds.add(parsed.frontMatter.id);
      }
    }
  }
  return validateContentDocuments(documents, {
    knownIds,
    initialFindings,
    exceptions: await readOptionalYaml(resolve(contentRoot, "gate-exceptions.yml")),
    synonyms: await readOptionalYaml(
      resolve(contentRoot, "glossary", "synonyms.yml"),
    ),
  });
}

export type { GateExceptionFile, SynonymFile };
