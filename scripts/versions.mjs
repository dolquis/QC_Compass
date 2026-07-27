import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const repositoryRoot = fileURLToPath(new URL("../", import.meta.url));
const semVerPattern =
  /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-[0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*)?(?:\+[0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*)?$/;
const contentVersionPattern = /^\d{4}\.(0[1-9]|1[0-2])\.[1-9]\d*$/;
const versionKeys = [
  "appVersion",
  "contentVersion",
  "analysisEngineVersion",
  "workspaceSchemaVersion",
];

async function readJson(relativePath) {
  return JSON.parse(
    await readFile(new URL(relativePath, pathToFileURL(repositoryRoot)), "utf8"),
  );
}

export function validateVersions(candidate) {
  const actualKeys = Object.keys(candidate).sort();
  const expectedKeys = [...versionKeys].sort();

  if (
    actualKeys.length !== expectedKeys.length ||
    actualKeys.some((key, index) => key !== expectedKeys[index])
  ) {
    throw new Error(
      `バージョン情報は ${versionKeys.join(", ")} の4フィールドが必要です（docs/design/s0-d2-runtime-foundation-spec.md 8.1）。`,
    );
  }

  for (const field of ["appVersion", "analysisEngineVersion"]) {
    if (
      typeof candidate[field] !== "string" ||
      !semVerPattern.test(candidate[field])
    ) {
      throw new Error(`${field} は SemVer 形式で指定してください。`);
    }
  }

  if (
    typeof candidate.contentVersion !== "string" ||
    !contentVersionPattern.test(candidate.contentVersion)
  ) {
    throw new Error(
      "contentVersion は YYYY.MM.<正の連番> 形式で指定してください。",
    );
  }

  if (
    !Number.isInteger(candidate.workspaceSchemaVersion) ||
    candidate.workspaceSchemaVersion < 1
  ) {
    throw new Error(
      "workspaceSchemaVersion は1以上の整数で指定してください。",
    );
  }

  return Object.freeze({ ...candidate });
}

export async function getVersions() {
  const [rootPackage, analysisPackage, versions] = await Promise.all([
    readJson("package.json"),
    readJson("packages/analysis-core/package.json"),
    readJson("versions.json"),
  ]);

  return validateVersions({
    appVersion: rootPackage.version,
    contentVersion: versions.contentVersion,
    analysisEngineVersion: analysisPackage.version,
    workspaceSchemaVersion: versions.workspaceSchemaVersion,
  });
}

export async function writeVersionFile(outputPath) {
  const resolvedOutputPath = resolve(repositoryRoot, outputPath);
  await mkdir(dirname(resolvedOutputPath), { recursive: true });
  await writeFile(
    resolvedOutputPath,
    `${JSON.stringify(await getVersions(), null, 2)}\n`,
    "utf8",
  );
  return resolvedOutputPath;
}

const invokedDirectly =
  process.argv[1] &&
  import.meta.url === pathToFileURL(resolve(process.argv[1])).href;

if (invokedDirectly) {
  const [command, outputPath] = process.argv.slice(2);
  if (command !== "--write" || !outputPath) {
    console.error("Usage: node scripts/versions.mjs --write <output-path>");
    process.exitCode = 1;
  } else {
    const writtenPath = await writeVersionFile(outputPath);
    console.log(`VERSION.json: ${writtenPath}`);
  }
}
