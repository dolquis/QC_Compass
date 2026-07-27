import { readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import {
  getVersions,
  validateVersions,
  writeVersionFile,
} from "./versions.mjs";

async function readJson(relativePath) {
  return JSON.parse(
    await readFile(new URL(`../${relativePath}`, import.meta.url), "utf8"),
  );
}

describe("versions", () => {
  it("combines the four canonical version sources", async () => {
    const [rootPackage, analysisPackage, versionsFile] = await Promise.all([
      readJson("package.json"),
      readJson("packages/analysis-core/package.json"),
      readJson("versions.json"),
    ]);

    await expect(getVersions()).resolves.toEqual({
      appVersion: rootPackage.version,
      contentVersion: versionsFile.contentVersion,
      analysisEngineVersion: analysisPackage.version,
      workspaceSchemaVersion: versionsFile.workspaceSchemaVersion,
    });
  });

  it("validates and freezes all four version fields", async () => {
    const versions = await getVersions();

    expect(Object.keys(versions).sort()).toEqual(
      [
        "analysisEngineVersion",
        "appVersion",
        "contentVersion",
        "workspaceSchemaVersion",
      ].sort(),
    );
    expect(Object.isFrozen(versions)).toBe(true);
    expect(versions.appVersion).toMatch(/^\d+\.\d+\.\d+/);
    expect(versions.analysisEngineVersion).toMatch(/^\d+\.\d+\.\d+/);
    expect(versions.contentVersion).toMatch(/^\d{4}\.\d{2}\.\d+$/);
    expect(Number.isInteger(versions.workspaceSchemaVersion)).toBe(true);
  });

  it.each([
    [{}, "4フィールド"],
    [
      {
        appVersion: "not-semver",
        contentVersion: "2026.07.1",
        analysisEngineVersion: "0.1.0",
        workspaceSchemaVersion: 1,
      },
      "appVersion",
    ],
    [
      {
        appVersion: "0.1.0",
        contentVersion: "2026.13.1",
        analysisEngineVersion: "0.1.0",
        workspaceSchemaVersion: 1,
      },
      "contentVersion",
    ],
    [
      {
        appVersion: "0.1.0",
        contentVersion: "2026.07.1",
        analysisEngineVersion: "0.1.0",
        workspaceSchemaVersion: 1.5,
      },
      "workspaceSchemaVersion",
    ],
  ])("rejects invalid version data", (candidate, expectedMessage) => {
    expect(() => validateVersions(candidate)).toThrow(expectedMessage);
  });

  it("writes the same versions to VERSION.json", async () => {
    const outputPath = join(
      tmpdir(),
      `qc-compass-version-${process.pid}-${Date.now()}.json`,
    );
    const expectedVersions = await getVersions();

    try {
      await writeVersionFile(outputPath);

      await expect(
        readFile(outputPath, "utf8").then((content) => JSON.parse(content)),
      ).resolves.toEqual(expectedVersions);
    } finally {
      await rm(outputPath, { force: true });
    }
  });
});
