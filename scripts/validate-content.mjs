import { fileURLToPath } from "node:url";
import {
  formatFinding,
  validateContentDirectory,
  validationExitCode,
  validationSummary,
} from "../packages/content-schema/src/validation.ts";

const strict = process.argv.slice(2).includes("--strict");
const contentDirectory = fileURLToPath(new URL("../content/", import.meta.url));

try {
  const report = await validateContentDirectory(contentDirectory);
  for (const finding of report.findings) {
    const rendered = formatFinding(finding);
    if (finding.severity === "error") {
      console.error(rendered);
    } else if (finding.severity === "warning") {
      console.warn(rendered);
    } else {
      console.log(rendered);
    }
  }
  const summary = validationSummary(report);
  console.log(
    `[validate:content] ${report.entries.length} content item(s), ${report.findings.length} finding(s): ${summary.error} error(s), ${summary.warning} warning(s), ${summary.info} info.`,
  );
  process.exitCode = validationExitCode(report, strict);
} catch (error) {
  console.error(
    `[CONTENT-REQ-001] content/#(root): コンテンツ検証を開始できません。${error instanceof Error ? error.message : String(error)}`,
  );
  process.exitCode = 1;
}
