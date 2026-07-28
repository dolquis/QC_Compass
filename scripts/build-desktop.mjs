import { spawnSync } from "node:child_process";
import { cp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

import {
  formatFinding,
  validateContentDirectory,
  validationSummary,
} from "../packages/content-schema/src/validation.ts";
import { validateDesktopBundle } from "./desktop-validation.mjs";
import { getVersions, writeVersionFile } from "./versions.mjs";

const repositoryRoot = fileURLToPath(new URL("../", import.meta.url));
const desktopDirectory = resolve(repositoryRoot, "dist/desktop");
const appDirectory = resolve(desktopDirectory, "app");

function runPnpm(args) {
  const pnpmEntry = process.env.npm_execpath;
  const nodeBasedPnpm = pnpmEntry && /\.[cm]?js$/iu.test(pnpmEntry);
  let command;
  let commandArgs = args;
  if (nodeBasedPnpm) {
    command = process.execPath;
    commandArgs = [pnpmEntry, ...args];
  } else if (pnpmEntry) {
    command = pnpmEntry;
  } else {
    command = process.platform === "win32" ? "pnpm.cmd" : "pnpm";
  }

  const result = spawnSync(command, commandArgs, {
    cwd: repositoryRoot,
    stdio: "inherit",
    shell: !pnpmEntry && process.platform === "win32",
  });

  if (result.error) {
    throw result.error;
  }
  if (result.status !== 0) {
    throw new Error(`pnpm ${args.join(" ")} が終了コード ${result.status} で失敗しました。`);
  }
}

function collectReferenceUrls(value, urls = new Set()) {
  if (Array.isArray(value)) {
    for (const item of value) {
      collectReferenceUrls(item, urls);
    }
    return urls;
  }

  if (!value || typeof value !== "object") {
    return urls;
  }

  if (Array.isArray(value.references)) {
    for (const reference of value.references) {
      if (reference && typeof reference.url === "string") {
        urls.add(reference.url);
      }
    }
  }

  for (const nested of Object.values(value)) {
    collectReferenceUrls(nested, urls);
  }
  return urls;
}

function reportContentValidation(report) {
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
  if (summary.error > 0) {
    throw new Error(`コンテンツ品質ゲートで ${summary.error} 件のエラーを検出しました。`);
  }
}

async function renderTemplate(sourcePath, destinationPath, versions) {
  let html = await readFile(sourcePath, "utf8");
  for (const [field, value] of Object.entries(versions)) {
    html = html.replaceAll(`{{${field}}}`, String(value));
  }
  await writeFile(destinationPath, html, "utf8");
}

async function buildDesktop() {
  console.log("[build:desktop] dist/desktop を作り直します。");
  await rm(desktopDirectory, { recursive: true, force: true });
  await mkdir(appDirectory, { recursive: true });

  console.log("[build:desktop] コンテンツ品質ゲートを実行します。");
  const contentReport = await validateContentDirectory(
    resolve(repositoryRoot, "content"),
  );
  reportContentValidation(contentReport);

  console.log("[build:desktop] Web アプリをビルドします。");
  runPnpm(["--filter", "@qc-compass/web", "build"]);

  const versions = await getVersions();
  await mkdir(resolve(desktopDirectory, "server"), { recursive: true });
  await Promise.all([
    cp(resolve(repositoryRoot, "sample-data"), resolve(desktopDirectory, "sample-data"), {
      recursive: true,
    }),
    writeVersionFile(resolve(desktopDirectory, "VERSION.json")),
    cp(
      resolve(repositoryRoot, "scripts/serve-local.mjs"),
      resolve(desktopDirectory, "server/serve-local.mjs"),
    ),
    cp(
      resolve(repositoryRoot, "scripts/http-headers.mjs"),
      resolve(desktopDirectory, "server/http-headers.mjs"),
    ),
    cp(
      resolve(repositoryRoot, "scripts/static-assets.mjs"),
      resolve(desktopDirectory, "server/static-assets.mjs"),
    ),
    cp(
      resolve(repositoryRoot, "scripts/templates/start-qc-compass.bat"),
      resolve(desktopDirectory, "start-qc-compass.bat"),
    ),
    renderTemplate(
      resolve(repositoryRoot, "scripts/templates/README.html"),
      resolve(desktopDirectory, "README.html"),
      versions,
    ),
    renderTemplate(
      resolve(repositoryRoot, "scripts/templates/LICENSES.html"),
      resolve(desktopDirectory, "LICENSES.html"),
      versions,
    ),
  ]);

  const referenceUrls = [...collectReferenceUrls(contentReport.entries)];
  const validation = await validateDesktopBundle({
    desktopDirectory,
    referenceUrls,
  });

  console.log(
    `[build:desktop] 完了: app ${validation.appFileCount} ファイル、参考資料 URL ${validation.referenceUrlCount} 件`,
  );
}

try {
  await buildDesktop();
} catch (error) {
  console.error(`[build:desktop] ${error.message}`);
  process.exitCode = 1;
}
