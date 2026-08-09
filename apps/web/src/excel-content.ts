import type { ExcelGuideEntry } from "@qc-compass/content-schema";

import { excelGuideSources } from "../../../content/references/excel-guides";
import { parseJsonFrontMatter } from "./lesson-content";

export const excelGuides = excelGuideSources.map((source) =>
  parseJsonFrontMatter<ExcelGuideEntry>(source),
);
