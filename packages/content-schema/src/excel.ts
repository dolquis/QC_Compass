import type {
  ExcelAvailability,
  ExcelBehaviorCase,
  ExcelCapabilityId,
  ExcelGuideEntry,
  ExcelMethod,
  ExcelRelease,
  ExcelSupport,
} from "./schema.ts";

export const EXCEL_RELEASES = [
  "excel-2016",
  "excel-2019",
  "excel-2021",
  "excel-2024",
  "microsoft-365",
] as const satisfies readonly ExcelRelease[];

export const EXCEL_CAPABILITY_MATRIX: Record<
  ExcelCapabilityId,
  Record<ExcelRelease, ExcelAvailability>
> = {
  "dynamic-array": {
    "excel-2016": "unavailable",
    "excel-2019": "unverified",
    "excel-2021": "available",
    "excel-2024": "available",
    "microsoft-365": "available",
  },
  xlookup: {
    "excel-2016": "unavailable",
    "excel-2019": "unavailable",
    "excel-2021": "available",
    "excel-2024": "available",
    "microsoft-365": "available",
  },
  let: {
    "excel-2016": "unavailable",
    "excel-2019": "unverified",
    "excel-2021": "available",
    "excel-2024": "available",
    "microsoft-365": "available",
  },
  lambda: {
    "excel-2016": "unavailable",
    "excel-2019": "unverified",
    "excel-2021": "unverified",
    "excel-2024": "available",
    "microsoft-365": "available",
  },
  "text-join-ifs": {
    "excel-2016": "unavailable",
    "excel-2019": "available",
    "excel-2021": "available",
    "excel-2024": "available",
    "microsoft-365": "available",
  },
  "text-array": {
    "excel-2016": "unverified",
    "excel-2019": "unverified",
    "excel-2021": "unverified",
    "excel-2024": "available",
    "microsoft-365": "available",
  },
  "analysis-toolpak": {
    "excel-2016": "unverified",
    "excel-2019": "unverified",
    "excel-2021": "available",
    "excel-2024": "available",
    "microsoft-365": "available",
  },
};

export function methodAvailability(
  method: ExcelMethod,
  release: ExcelRelease,
): ExcelAvailability {
  const states = method.requires.map(
    (capability) => EXCEL_CAPABILITY_MATRIX[capability][release],
  );
  if (states.includes("unavailable")) return "unavailable";
  if (states.includes("unverified")) return "unverified";
  return "available";
}

export function supportedReleases(support: ExcelSupport): {
  available: ExcelRelease[];
  unverified: ExcelRelease[];
  unavailable: ExcelRelease[];
} {
  const result = {
    available: [] as ExcelRelease[],
    unverified: [] as ExcelRelease[],
    unavailable: [] as ExcelRelease[],
  };
  const methods = [
    support.primary,
    ...support.fallbacks.map(({ method }) => method),
  ];
  for (const release of EXCEL_RELEASES) {
    const states = methods.map((method) => methodAvailability(method, release));
    const best = states.includes("available")
      ? "available"
      : states.includes("unverified")
        ? "unverified"
        : "unavailable";
    result[best].push(release);
  }
  return result;
}

export interface ExcelMethodSelection {
  availability: ExcelAvailability;
  method?: ExcelMethod;
  fallbackId?: string;
  differenceNote?: string;
  unavailableCapabilities: ExcelCapabilityId[];
  unverifiedCapabilities: ExcelCapabilityId[];
  noFallbackReason?: string;
}

export function selectExcelMethod(
  support: ExcelSupport,
  release: ExcelRelease,
): ExcelMethodSelection {
  const candidates: Array<{
    method: ExcelMethod;
    fallbackId?: string;
    differenceNote?: string;
  }> = [
    { method: support.primary },
    ...support.fallbacks.map((fallback) => ({
      method: fallback.method,
      fallbackId: fallback.id,
      differenceNote: fallback.differenceNote,
    })),
  ];
  const evaluated = candidates.map((candidate) => ({
    ...candidate,
    availability: methodAvailability(candidate.method, release),
  }));
  const selected =
    evaluated.find(({ availability }) => availability === "available") ??
    evaluated.find(({ availability }) => availability === "unverified");
  const allCapabilities = new Set(
    candidates.flatMap(({ method }) => method.requires),
  );
  const unavailableCapabilities = [...allCapabilities].filter(
    (capability) =>
      EXCEL_CAPABILITY_MATRIX[capability][release] === "unavailable",
  );
  const unverifiedCapabilities = [...allCapabilities].filter(
    (capability) =>
      EXCEL_CAPABILITY_MATRIX[capability][release] === "unverified",
  );
  const base: ExcelMethodSelection = {
    availability: selected?.availability ?? "unavailable",
    unavailableCapabilities,
    unverifiedCapabilities,
  };
  if (selected) {
    base.method = selected.method;
    if (selected.fallbackId) base.fallbackId = selected.fallbackId;
    if (selected.differenceNote) base.differenceNote = selected.differenceNote;
  } else if (support.noFallbackReason) {
    base.noFallbackReason = support.noFallbackReason;
  }
  return base;
}

export function selectableExcelReleases(
  guides: readonly ExcelGuideEntry[],
): ExcelRelease[] {
  return EXCEL_RELEASES.filter((release) =>
    guides.every(
      ({ support }) =>
        selectExcelMethod(support, release).availability !== "unverified",
    ),
  );
}

function behaviorRange(caseItem: ExcelBehaviorCase): string {
  const match = /^([A-Za-z]+)([1-9][0-9]*)$/u.exec(caseItem.anchor);
  if (!match?.[1] || !match[2]) {
    throw new TypeError(`不正な Excel セル位置です: ${caseItem.anchor}`);
  }
  const firstRow = Number(match[2]);
  const lastRow = firstRow + caseItem.range.length - 1;
  return `${match[1].toUpperCase()}${firstRow}:${match[1].toUpperCase()}${lastRow}`;
}

export function formatBehaviorFormula(
  caseItem: ExcelBehaviorCase,
  cases: readonly ExcelBehaviorCase[] = [caseItem],
  resolving = new Set<string>(),
): string {
  if (caseItem.call.fn === "sum-of-cases") {
    if (resolving.has(caseItem.id)) {
      throw new TypeError(`Excel 挙動事例が循環参照しています: ${caseItem.id}`);
    }
    const nextResolving = new Set(resolving).add(caseItem.id);
    return caseItem.call.caseIds
      .map((id) => {
        const referenced = cases.find((candidate) => candidate.id === id);
        if (!referenced) {
          throw new TypeError(`Excel 挙動事例の参照先がありません: ${id}`);
        }
        return formatBehaviorFormula(referenced, cases, nextResolving).slice(1);
      })
      .join("+")
      .replace(/^/u, "=");
  }
  if (caseItem.call.fn === "ISBLANK") {
    const match = /^([A-Za-z]+)([1-9][0-9]*)$/u.exec(caseItem.anchor);
    if (!match?.[1] || !match[2]) {
      throw new TypeError(`不正な Excel セル位置です: ${caseItem.anchor}`);
    }
    return `=ISBLANK(${match[1].toUpperCase()}${Number(match[2]) + caseItem.call.index})`;
  }
  const range = behaviorRange(caseItem);
  if (caseItem.call.fn === "COUNTIF") {
    const criteria = caseItem.call.criteria.replaceAll('"', '""');
    return `=COUNTIF(${range},"${criteria}")`;
  }
  return `=${caseItem.call.fn}(${range})`;
}
