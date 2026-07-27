import { readdir, readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const repositoryRoot = fileURLToPath(new URL("../", import.meta.url));
const workspaceRoots = ["apps", "packages"];
const requiredScripts = ["lint", "typecheck", "test"];

async function readJson(path) {
  return JSON.parse(await readFile(path, "utf8"));
}

export function validateWorkspaceScripts(workspaces) {
  const missing = workspaces.flatMap(({ relativePath, manifest }) =>
    requiredScripts
      .filter((script) => !manifest.scripts?.[script])
      .map((script) => `${relativePath}: scripts.${script}`),
  );

  if (missing.length > 0) {
    throw new Error(
      `必須 workspace script が未定義です:\n- ${missing.join("\n- ")}`,
    );
  }

  return workspaces.length;
}

export async function loadWorkspaceManifests() {
  const workspaces = [];

  for (const root of workspaceRoots) {
    const rootPath = resolve(repositoryRoot, root);
    const entries = await readdir(rootPath, { withFileTypes: true });

    for (const entry of entries) {
      if (!entry.isDirectory()) {
        continue;
      }

      const relativePath = `${root}/${entry.name}`;
      const manifestPath = resolve(rootPath, entry.name, "package.json");

      try {
        workspaces.push({
          relativePath,
          manifest: await readJson(manifestPath),
        });
      } catch (error) {
        if (error?.code !== "ENOENT") {
          throw error;
        }
      }
    }
  }

  return workspaces;
}

const invokedDirectly =
  process.argv[1] &&
  import.meta.url === pathToFileURL(resolve(process.argv[1])).href;

if (invokedDirectly) {
  try {
    const workspaceCount = validateWorkspaceScripts(
      await loadWorkspaceManifests(),
    );
    console.log(
      `[workspace-scripts] ${workspaceCount} workspace(s) have lint / typecheck / test.`,
    );
  } catch (error) {
    console.error(`[workspace-scripts] ${error.message}`);
    process.exitCode = 1;
  }
}
