import { readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { getVersions, writeVersionFile } from "./versions.mjs";

describe("versions", () => {
  it("combines the four canonical version sources", async () => {
    await expect(getVersions()).resolves.toEqual({
      appVersion: "0.1.0",
      contentVersion: "2026.07.1",
      analysisEngineVersion: "0.1.0",
      workspaceSchemaVersion: 1,
    });
  });

  it("writes the same versions to VERSION.json", async () => {
    const outputPath = join(
      tmpdir(),
      `qc-compass-version-${process.pid}-${Date.now()}.json`,
    );

    try {
      await writeVersionFile(outputPath);

      await expect(
        readFile(outputPath, "utf8").then((content) => JSON.parse(content)),
      ).resolves.toEqual(await getVersions());
    } finally {
      await rm(outputPath, { force: true });
    }
  });
});
