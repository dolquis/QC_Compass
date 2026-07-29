import {
  mkdir,
  mkdtemp,
  rm,
  writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, describe, expect, it } from "vitest";

import {
  validateCspMeta,
  validateDesktopBundle,
  validateExternalReferences,
  validateRelativeAssetPaths,
} from "./desktop-validation.mjs";
import { buildCsp } from "./http-headers.mjs";

const temporaryDirectories = [];

async function createDesktopFixture() {
  const root = await mkdtemp(join(tmpdir(), "qc-desktop-validation-"));
  temporaryDirectories.push(root);
  await Promise.all([
    mkdir(join(root, "app/assets"), { recursive: true }),
    mkdir(join(root, "server"), { recursive: true }),
    mkdir(join(root, "sample-data"), { recursive: true }),
  ]);

  const csp = buildCsp({ forMeta: true });
  await Promise.all([
    writeFile(join(root, "start-qc-compass.bat"), "@echo off\n", "utf8"),
    writeFile(join(root, "server/serve-local.mjs"), "", "utf8"),
    writeFile(join(root, "server/http-headers.mjs"), "", "utf8"),
    writeFile(join(root, "server/static-assets.mjs"), "", "utf8"),
    writeFile(
      join(root, "app/index.html"),
      `<meta http-equiv="Content-Security-Policy" content="${csp}"><script src="./assets/main.js"></script>`,
      "utf8",
    ),
    writeFile(join(root, "app/assets/main.js"), "export {};\n", "utf8"),
    writeFile(join(root, "sample-data/example.csv"), "value\n1\n", "utf8"),
    writeFile(join(root, "LICENSES.html"), "licenses\n", "utf8"),
    writeFile(join(root, "README.html"), "readme\n", "utf8"),
    writeFile(
      join(root, "VERSION.json"),
      `${JSON.stringify({
        appVersion: "0.1.0",
        contentVersion: "2026.07.1",
        analysisEngineVersion: "0.1.0",
        workspaceSchemaVersion: 1,
      })}\n`,
      "utf8",
    ),
  ]);
  return root;
}

afterEach(async () => {
  await Promise.all(
    temporaryDirectories.splice(0).map((path) =>
      rm(path, { recursive: true, force: true }),
    ),
  );
});

describe("desktop validation", () => {
  it("accepts a complete static desktop bundle", async () => {
    const desktopDirectory = await createDesktopFixture();

    await expect(
      validateDesktopBundle({ desktopDirectory }),
    ).resolves.toEqual({
      appFileCount: 2,
      referenceUrlCount: 0,
    });
  });

  it("preserves the filesystem error when a required path is missing", async () => {
    const desktopDirectory = await createDesktopFixture();
    await rm(join(desktopDirectory, "README.html"));

    await expect(
      validateDesktopBundle({ desktopDirectory }),
    ).rejects.toMatchObject({
      cause: {
        code: "ENOENT",
      },
    });
  });

  it("rejects an external URL in a normal JavaScript chunk", () => {
    expect(() =>
      validateExternalReferences([
        {
          relativePath: "assets/main.js",
          content: 'fetch("https://example.com/data.json");',
        },
      ]),
    ).toThrow("参考資料チャンク以外");
  });

  it("allows only the listed non-network namespace URLs", () => {
    expect(() =>
      validateExternalReferences([
        {
          relativePath: "assets/main.js",
          content: [
            "http://www.w3.org/2000/svg",
            "http://www.w3.org/1999/xlink",
            "http://www.w3.org/1998/Math/MathML",
            "http://www.w3.org/XML/1998/namespace",
          ].join("\n"),
        },
      ]),
    ).not.toThrow();
    expect(() =>
      validateExternalReferences([
        {
          relativePath: "assets/main.js",
          content: "http://www.w3.org/1998/Math/MathML/extra",
        },
      ]),
    ).toThrow("参考資料チャンク以外");
  });

  it("rejects a schema-external URL in the reference chunk", () => {
    expect(() =>
      validateExternalReferences(
        [
          {
            relativePath: "assets/references-test.js",
            content:
              'export default ["https://approved.example/source", "https://unexpected.example/source"];',
          },
        ],
        ["https://approved.example/source"],
      ),
    ).toThrow("スキーマ外");
  });

  it("accepts exactly the schema-approved reference URL set", () => {
    expect(() =>
      validateExternalReferences(
        [
          {
            relativePath: "assets/references-test.js",
            content:
              'export default ["https://approved.example/source", "https://second.example/source"];',
          },
        ],
        [
          "https://approved.example/source",
          "https://second.example/source",
        ],
      ),
    ).not.toThrow();
  });

  it("requires the canonical CSP meta value", () => {
    expect(() =>
      validateCspMeta(
        '<meta http-equiv="Content-Security-Policy" content="default-src *">',
      ),
    ).toThrow("共有定義");
  });

  it("rejects root-absolute asset paths", () => {
    expect(() =>
      validateRelativeAssetPaths('<img src="/assets/chart.png" alt="">'),
    ).toThrow("相対パス");
  });
});
