import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const repositoryRoot = fileURLToPath(new URL("../", import.meta.url));

async function readJson(relativePath) {
  return JSON.parse(
    await readFile(new URL(relativePath, pathToFileURL(repositoryRoot)), "utf8"),
  );
}

export async function getVersions() {
  const [rootPackage, analysisPackage, versions] = await Promise.all([
    readJson("package.json"),
    readJson("packages/analysis-core/package.json"),
    readJson("versions.json"),
  ]);

  return Object.freeze({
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
