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

export const excelSupportSchema = z
  .object({
    id: z.string().regex(/^excel:[a-z0-9]+(?:-[a-z0-9]+)*$/),
    versions: z.array(excelVersionSchema),
    formula: z.string().optional(),
    toolpakPath: z.array(z.string()).optional(),
    steps: z.array(z.string()),
    fallback: z.string().optional(),
    caveats: z.array(z.string()),
  })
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

const titleFields = {
  name: z.string(),
  funTitle: z.string().optional(),
  subtitle: z.string(),
  humorLevel: humorLevelSchema,
};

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
    excel: z.array(excelSupportSchema),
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
export type ContentEntry = z.infer<typeof contentEntrySchema>;
export type GateExceptionFile = z.infer<typeof gateExceptionFileSchema>;
export type SynonymFile = z.infer<typeof synonymFileSchema>;
export type KnownContentIdFile = z.infer<typeof knownContentIdFileSchema>;
export type ContentCategory = z.infer<typeof contentCategorySchema>;
export type HumorLevel = z.infer<typeof humorLevelSchema>;
export type StatisticKey = z.infer<typeof statisticKeySchema>;
export type DefinitionOptions = z.infer<typeof definitionOptionsSchema>;
export type ObservationMessage = z.infer<typeof observationMessageSchema>;
export type ObservationCondition = z.infer<typeof observationConditionSchema>;
export type FlipCondition = z.infer<typeof flipConditionSchema>;

export function isMethodEntry(entry: ContentEntry): entry is MethodEntry {
  return "kind" in entry;
}
