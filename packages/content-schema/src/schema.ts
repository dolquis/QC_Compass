import { z } from "zod";

const nonNegativeInteger = z.number().int().min(0);
const positiveInteger = z.number().int().positive();
const contentIdPattern =
  /^(method|lesson|recipe|case|dataset|excel|toolpak|glossary):[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const contentIdSchema = z.string().regex(contentIdPattern);
export const methodIdSchema = z.string().regex(/^method:[a-z0-9]+(?:-[a-z0-9]+)*$/);
export const lessonIdSchema = z.string().regex(/^lesson:[a-z0-9]+(?:-[a-z0-9]+)*$/);
export const recipeIdSchema = z.string().regex(/^recipe:[a-z0-9]+(?:-[a-z0-9]+)*$/);
export const caseIdSchema = z.string().regex(/^case:[a-z0-9]+(?:-[a-z0-9]+)*$/);
export const datasetIdSchema = z.string().regex(/^dataset:[a-z0-9]+(?:-[a-z0-9]+)*$/);
export const excelGuideIdSchema = z
  .string()
  .regex(/^(?:excel|toolpak):[a-z0-9]+(?:-[a-z0-9]+)*$/);
export const referenceIdSchema = z.string().regex(/^ref:[a-z0-9]+(?:-[a-z0-9]+)*$/);
export const assumptionIdSchema = z.string().regex(/^assume:[a-z0-9]+(?:-[a-z0-9]+)*$/);

export const humorLevelSchema = z.union([
  z.literal(0),
  z.literal(1),
  z.literal(2),
  z.literal(3),
  z.literal(4),
]);

export const contentCategorySchema = z.enum([
  "intuition-lab",
  "pitfall-lab",
  "excel-workshop",
  "advanced-lab",
  "atlas",
  "recipe",
  "own-data",
  "safety",
]);

const titleFields = {
  name: z.string(),
  funTitle: z.string().optional(),
  subtitle: z.string(),
  humorLevel: humorLevelSchema,
};

export const columnTypeSchema = z.enum([
  "number",
  "integer",
  "ratio",
  "category",
  "boolean",
  "date",
  "datetime",
  "time",
  "string",
  "id",
]);

export const columnRoleSchema = z.enum([
  "measurement",
  "group",
  "time",
  "count",
  "denominator",
  "id",
  "spec",
]);

export const statisticKeySchema = z.enum([
  "count",
  "missing-count",
  "mean",
  "median",
  "sample-variance",
  "population-variance",
  "sample-stddev",
  "population-stddev",
  "min",
  "max",
  "range",
  "interquartile-range",
  "sum",
  "descriptive-summary",
]);

// DefinitionOptions の数値計算モード専用。Excel 工房の表示版は
// excelReleaseSchema を使い、この型を広げない。
export const excelVersionSchema = z.enum(["excel-2016", "microsoft-365"]);
export const definitionOptionsSchema = z.discriminatedUnion("mode", [
  z.object({ mode: z.literal("general") }).strict(),
  z
    .object({ mode: z.literal("excel"), excelVersion: excelVersionSchema })
    .strict(),
]);

export const dataRequirementSchema = z
  .object({
    role: columnRoleSchema,
    columnTypes: z.array(columnTypeSchema),
    required: z.boolean(),
    minRows: positiveInteger.optional(),
    note: z.string(),
  })
  .strict();

export const assumptionSchema = z
  .object({
    id: assumptionIdSchema,
    statement: z.string(),
    checkHint: z.string(),
    ifViolated: z.string(),
  })
  .strict();

export const riskNoteSchema = z
  .object({
    id: z.string(),
    statement: z.string(),
    severity: z.enum(["low", "medium", "high"]),
    mitigation: z.string(),
  })
  .strict();

export const relationRefSchema = z
  .object({ targetId: methodIdSchema, reason: z.string() })
  .strict();

export const referenceEntrySchema = z
  .object({
    id: referenceIdSchema,
    title: z.string(),
    publisher: z.string(),
    year: positiveInteger.optional(),
    locator: z.string().optional(),
    url: z.url().optional(),
    accessedAt: z.iso.date().optional(),
  })
  .strict();

export const excelReleaseSchema = z.enum([
  "excel-2016",
  "excel-2019",
  "excel-2021",
  "excel-2024",
  "microsoft-365",
]);

export const excelCapabilityIdSchema = z.enum([
  "dynamic-array",
  "xlookup",
  "let",
  "lambda",
  "text-join-ifs",
  "text-array",
  "analysis-toolpak",
]);

export const excelAvailabilitySchema = z.enum([
  "available",
  "unavailable",
  "unverified",
]);

export const excelKeyStrokeSchema = z
  .object({
    modifiers: z.array(z.enum(["ctrl", "alt", "shift", "win"])),
    key: z.string().min(1),
    readingLabel: z.string().optional(),
  })
  .strict();

export const excelUiPathSchema = z
  .object({
    labels: z.array(z.string().min(1)).min(1),
    englishLabels: z.array(z.string().min(1)).optional(),
  })
  .strict();

export const excelStepSchema = z
  .object({
    text: z.string().min(1),
    keys: z.array(excelKeyStrokeSchema).optional(),
    uiPath: excelUiPathSchema.optional(),
  })
  .strict();

export const excelProcedureSchema = z
  .object({
    id: z.string().min(1),
    route: z.enum(["shortcut", "ribbon", "dialog", "toolpak"]),
    label: z.string().min(1),
    steps: z.array(excelStepSchema).min(1),
  })
  .strict();

export const excelArgumentLabelSchema = z
  .object({
    id: z.string().min(1),
    match: z.string().min(1),
    occurrence: positiveInteger.optional(),
    role: z.string().min(1),
    description: z.string().min(1),
    colorToken: z.enum(["arg-1", "arg-2", "arg-3", "arg-4"]),
  })
  .strict();

export const excelFormulaSchema = z
  .object({
    text: z.string().min(1),
    copyText: z.string().optional(),
    arguments: z.array(excelArgumentLabelSchema),
    localeNote: z.string().optional(),
  })
  .strict();

export const excelMethodSchema = z
  .object({
    id: z.string().min(1),
    label: z.string().min(1),
    requires: z.array(excelCapabilityIdSchema),
    formula: excelFormulaSchema.optional(),
    procedures: z.array(excelProcedureSchema),
    resultCheck: z.string().min(1),
  })
  .strict();

export const excelFallbackSchema = z
  .object({
    id: z.string().min(1),
    method: excelMethodSchema,
    whenMissing: z.array(excelCapabilityIdSchema),
    differenceNote: z.string().min(1),
  })
  .strict();

export const excelSupportSchema = z
  .object({
    primary: excelMethodSchema,
    fallbacks: z.array(excelFallbackSchema),
    noFallbackReason: z.string().optional(),
    toolpakPath: z.array(z.string().min(1)).optional(),
  })
  .strict();

export const excelErrorValueSchema = z.enum([
  "#N/A",
  "#DIV/0!",
  "#VALUE!",
  "#REF!",
  "#NAME?",
  "#NUM!",
  "#NULL!",
]);

export const excelCellValueSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("number"), value: z.number() }).strict(),
  z.object({ kind: z.literal("text"), value: z.string() }).strict(),
  z.object({ kind: z.literal("text-number"), value: z.string() }).strict(),
  z.object({ kind: z.literal("blank") }).strict(),
  z.object({ kind: z.literal("empty-string-formula") }).strict(),
  z.object({ kind: z.literal("space"), value: z.string() }).strict(),
  z.object({ kind: z.literal("error"), value: excelErrorValueSchema }).strict(),
]);

export const excelBehaviorCallSchema = z.discriminatedUnion("fn", [
  z.object({ fn: z.enum(["COUNT", "COUNTA", "COUNTBLANK", "SUM", "AVERAGE"]) }).strict(),
  z.object({ fn: z.literal("COUNTIF"), criteria: z.string() }).strict(),
  z.object({ fn: z.literal("ISBLANK"), index: nonNegativeInteger }).strict(),
  z.object({ fn: z.literal("sum-of-cases"), caseIds: z.array(z.string()).min(1) }).strict(),
]);

export const excelBehaviorResultSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("number"), value: z.number() }).strict(),
  z.object({ kind: z.literal("text"), value: z.string() }).strict(),
  z.object({ kind: z.literal("boolean"), value: z.boolean() }).strict(),
  z.object({ kind: z.literal("error"), value: excelErrorValueSchema }).strict(),
]);

export const excelEvidenceSchema = z
  .object({
    status: z.enum(["documented", "verified"]),
    sourceRefIds: z.array(referenceIdSchema).min(1),
    verifiedOn: z
      .array(
        z
          .object({ release: excelReleaseSchema, date: z.iso.date() })
          .strict(),
      )
      .optional(),
  })
  .strict();

export const excelBehaviorCaseSchema = z
  .object({
    id: z.string().min(1),
    label: z.string().min(1),
    call: excelBehaviorCallSchema,
    anchor: z.string().min(1),
    range: z.array(excelCellValueSchema).min(1),
    expected: excelBehaviorResultSchema,
    reading: z.string().min(1),
    evidence: excelEvidenceSchema,
  })
  .strict();

export const excelGuideEntrySchema = z
  .object({
    schemaVersion: z.literal("0"),
    id: excelGuideIdSchema,
    kind: z.enum(["function", "operation", "toolpak"]),
    category: contentCategorySchema,
    ...titleFields,
    aliases: z.array(z.string()),
    searchTerms: z.array(z.string()),
    summary: z.string().min(1),
    purposes: z.array(z.string().min(1)).min(1),
    support: excelSupportSchema,
    behaviors: z.array(excelBehaviorCaseSchema),
    sampleDatasetId: datasetIdSchema.optional(),
    methodIds: z.array(methodIdSchema),
    caveats: z.array(z.string().min(1)).min(1),
    references: z.array(referenceEntrySchema).min(1),
    accessibilitySummary: z.string().min(1),
    difficulty: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4)]),
    estimatedMinutes: positiveInteger,
    contentVersion: z.string(),
  })
  .strict();

export const formulaDefinitionSchema = z
  .object({
    id: z.string().regex(/^formula:[a-z0-9]+(?:-[a-z0-9]+)*$/),
    label: z.string(),
    notation: z.enum(["plain", "unicode-math"]),
    levels: z
      .object({
        none: z.string(),
        diagram: z.string().optional(),
        practical: z.string().optional(),
        detailed: z.string().optional(),
      })
      .strict(),
    variables: z.array(
      z
        .object({
          symbol: z.string(),
          meaning: z.string(),
          unit: z.string().optional(),
        })
        .strict(),
    ),
    sourceRefIds: z.array(referenceIdSchema),
  })
  .strict();

export const methodEntrySchema = z
  .object({
    schemaVersion: z.literal("0"),
    id: methodIdSchema,
    kind: z.enum(["metric", "chart", "method", "excel-function", "toolpak"]),
    category: contentCategorySchema,
    ...titleFields,
    aliases: z.array(z.string()),
    searchTerms: z.array(z.string()),
    summary: z.string(),
    problemIntents: z.array(z.string()),
    dataRequirements: z.array(dataRequirementSchema),
    answers: z.array(z.string()),
    cannotAnswer: z.array(z.string()),
    assumptions: z.array(assumptionSchema),
    risks: z.array(riskNoteSchema),
    avoidWhen: z.array(z.string()),
    companions: z.array(relationRefSchema),
    alternatives: z.array(relationRefSchema),
    excelIds: z.array(excelGuideIdSchema),
    formulas: z.array(formulaDefinitionSchema),
    caseIds: z.array(caseIdSchema),
    lessonIds: z.array(lessonIdSchema),
    recipeIds: z.array(recipeIdSchema),
    references: z.array(referenceEntrySchema),
    difficulty: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4)]),
    estimatedMinutes: positiveInteger,
    accessibilitySummary: z.string().optional(),
    contentVersion: z.string(),
  })
  .strict();

const predictionStepSchema = z
  .object({
    question: z.string(),
    options: z.array(
      z
        .object({
          id: z.string(),
          label: z.string(),
          isTypicalMisconception: z.boolean(),
          feedback: z.string(),
        })
        .strict(),
    ),
    revealAfter: z.enum(["first-interaction", "explicit"]),
  })
  .strict();

const simulationControlSchema = z.discriminatedUnion("kind", [
  z
    .object({
      kind: z.literal("add-outlier"),
      id: z.string(),
      label: z.string(),
      valueRange: z.tuple([z.number(), z.number()]),
    })
    .strict(),
  z
    .object({ kind: z.literal("remove-point"), id: z.string(), label: z.string() })
    .strict(),
  z
    .object({
      kind: z.literal("sample-size"),
      id: z.string(),
      label: z.string(),
      min: z.number(),
      max: z.number(),
      step: z.number().positive(),
    })
    .strict(),
  z
    .object({
      kind: z.literal("distribution"),
      id: z.string(),
      label: z.string(),
      options: z.array(
        z.enum(["normal", "lognormal", "bimodal", "with-outlier", "drift"]),
      ),
    })
    .strict(),
  z
    .object({
      kind: z.literal("shuffle-time-order"),
      id: z.string(),
      label: z.string(),
    })
    .strict(),
]);

const comparatorSchema = z.enum([">", ">=", "<", "<="]);

const leafObservationConditionSchema = z.discriminatedUnion("kind", [
  z
    .object({ kind: z.literal("control-used"), controlId: z.string() })
    .strict(),
  z
    .object({
      kind: z.literal("metric-threshold"),
      metric: z.string(),
      comparator: comparatorSchema,
      threshold: z.number(),
    })
    .strict(),
  z
    .object({
      kind: z.literal("metric-gap"),
      metricA: z.string(),
      metricB: z.string(),
      comparator: comparatorSchema,
      threshold: z.number().nonnegative(),
      scale: z.enum(["absolute", "relative"]),
    })
    .strict(),
  z
    .object({
      kind: z.literal("metric-delta"),
      metric: z.string(),
      direction: z.enum(["increase", "decrease", "any"]),
      comparator: comparatorSchema,
      threshold: z.number().nonnegative(),
      scale: z.enum(["absolute", "relative"]),
    })
    .strict(),
]);

const observationConditionSchema = z.union([
  leafObservationConditionSchema,
  z
    .object({
      kind: z.literal("all"),
      conditions: z.array(leafObservationConditionSchema).min(1),
    })
    .strict(),
]);

const observationMessageSchema = z
  .object({
    lead: z.string(),
    why: z.string(),
    checkNext: z.string(),
  })
  .strict();

const flipConditionSchema = z.discriminatedUnion("kind", [
  z
    .object({
      kind: z.literal("metric-order"),
      metricA: z.string(),
      metricB: z.string(),
    })
    .strict(),
  z
    .object({
      kind: z.literal("threshold-cross"),
      metric: z.string(),
      threshold: z.number(),
    })
    .strict(),
  z
    .object({
      kind: z.literal("sign-change"),
      metric: z.string(),
    })
    .strict(),
]);

export const interactiveLessonSchema = z
  .object({
    schemaVersion: z.literal("0"),
    id: lessonIdSchema,
    category: contentCategorySchema,
    ...titleFields,
    question: z.string(),
    prediction: predictionStepSchema,
    simulation: z
      .object({
        kind: z.literal("dataset-edit"),
        datasetId: datasetIdSchema,
        controls: z.array(simulationControlSchema).min(1),
        seed: nonNegativeInteger,
        generatorVersion: z.string(),
      })
      .strict(),
    metrics: z
      .array(
        z
          .object({
            id: z.string(),
            methodId: methodIdSchema,
            label: z.string(),
            statistic: statisticKeySchema,
            definition: definitionOptionsSchema.optional(),
            decimals: nonNegativeInteger,
            emphasizeOnChange: z.boolean(),
          })
          .strict(),
      )
      .min(1),
    observations: z.array(
      z
        .object({
          id: z.string(),
          when: observationConditionSchema,
          message: observationMessageSchema,
          humorLevel: humorLevelSchema,
        })
        .strict(),
    ),
    fallbackObservation: observationMessageSchema,
    pitfalls: z
      .array(
        z
          .object({
            id: z.string(),
            label: z.string(),
            controlId: z.string(),
            expectedEffect: z.string(),
            warningLabel: z.string().optional(),
            organization: z
              .enum([
                "excel-police-qc",
                "denominator-preservation",
                "outlier-committee",
              ])
              .optional(),
            conclusionFlip: z
              .object({
                when: flipConditionSchema,
                notice: z.string(),
              })
              .strict()
              .optional(),
          })
          .strict(),
      )
      .min(1),
    comparison: z
      .array(
        z
          .object({
            id: z.string(),
            label: z.string(),
            methodIds: z.array(methodIdSchema),
            point: z.string(),
          })
          .strict(),
      )
      .min(1),
    excelLinks: z
      .array(
        z
          .object({
            excelId: z.string().regex(/^excel:[a-z0-9]+(?:-[a-z0-9]+)*$/),
            methodId: methodIdSchema,
            note: z.string().optional(),
          })
          .strict(),
      )
      .min(1),
    conclusion: z
      .object({
        takeaways: z.array(z.string()),
        fieldCheckPrompt: z.string(),
        relatedMethodIds: z.array(methodIdSchema),
      })
      .strict(),
    methodIds: z.array(methodIdSchema).min(1),
    accessibilitySummary: z.string(),
    estimatedMinutes: positiveInteger,
    contentVersion: z.string(),
  })
  .strict();

export const contentEntrySchema = z.union([
  methodEntrySchema,
  interactiveLessonSchema,
  excelGuideEntrySchema,
]);

export const gateExceptionFileSchema = z
  .object({
    exceptions: z.array(
      z
        .object({
          code: z.string().regex(/^CONTENT-[A-Z0-9]+-[0-9]{3}$/),
          target: contentIdSchema,
          scope: z.string().optional(),
          reason: z.string(),
          approvedBy: z.string(),
          approvedAt: z.iso.date(),
        })
        .strict(),
    ),
  })
  .strict();

export const synonymFileSchema = z
  .object({
    synonyms: z.array(
      z
        .object({
          term: z.string(),
          methodIds: z.array(methodIdSchema).min(2),
          note: z.string(),
        })
        .strict(),
    ),
  })
  .strict();

export const knownContentIdFileSchema = z
  .object({
    knownIds: z.array(
      z.string().regex(/^(?:case|dataset|recipe):[a-z0-9]+(?:-[a-z0-9]+)*$/),
    ),
  })
  .strict();

export type MethodEntry = z.infer<typeof methodEntrySchema>;
export type InteractiveLesson = z.infer<typeof interactiveLessonSchema>;
export type ExcelGuideEntry = z.infer<typeof excelGuideEntrySchema>;
export type ContentEntry = z.infer<typeof contentEntrySchema>;
export type GateExceptionFile = z.infer<typeof gateExceptionFileSchema>;
export type SynonymFile = z.infer<typeof synonymFileSchema>;
export type KnownContentIdFile = z.infer<typeof knownContentIdFileSchema>;
export type ContentCategory = z.infer<typeof contentCategorySchema>;
export type HumorLevel = z.infer<typeof humorLevelSchema>;
export type StatisticKey = z.infer<typeof statisticKeySchema>;
export type DefinitionOptions = z.infer<typeof definitionOptionsSchema>;
export type ExcelRelease = z.infer<typeof excelReleaseSchema>;
export type ExcelCapabilityId = z.infer<typeof excelCapabilityIdSchema>;
export type ExcelAvailability = z.infer<typeof excelAvailabilitySchema>;
export type ExcelMethod = z.infer<typeof excelMethodSchema>;
export type ExcelSupport = z.infer<typeof excelSupportSchema>;
export type ExcelBehaviorCase = z.infer<typeof excelBehaviorCaseSchema>;
export type ExcelBehaviorCall = z.infer<typeof excelBehaviorCallSchema>;
export type ExcelBehaviorResult = z.infer<typeof excelBehaviorResultSchema>;
export type ExcelCellValue = z.infer<typeof excelCellValueSchema>;
export type ReferenceEntry = z.infer<typeof referenceEntrySchema>;
export type ObservationMessage = z.infer<typeof observationMessageSchema>;
export type ObservationCondition = z.infer<typeof observationConditionSchema>;
export type FlipCondition = z.infer<typeof flipConditionSchema>;

export function isMethodEntry(entry: ContentEntry): entry is MethodEntry {
  return entry.id.startsWith("method:");
}

export function isExcelGuideEntry(entry: ContentEntry): entry is ExcelGuideEntry {
  return entry.id.startsWith("excel:") || entry.id.startsWith("toolpak:");
}

export function isInteractiveLesson(entry: ContentEntry): entry is InteractiveLesson {
  return entry.id.startsWith("lesson:");
}
