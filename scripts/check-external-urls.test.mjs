import { describe, expect, it } from "vitest";

import {
  checkSourceExternalUrls,
  collectSourceFilesForValidation,
  validateSourceExternalUrls,
} from "./check-external-urls.mjs";

describe("source external URL policy", () => {
  it("accepts the current runtime source tree", async () => {
    await expect(checkSourceExternalUrls()).resolves.toBeGreaterThan(0);
  });

  it("includes HTML entry points, templates, and browser specifications", async () => {
    const relativePaths = (await collectSourceFilesForValidation()).map(
      ({ relativePath }) => relativePath,
    );

    expect(relativePaths).toEqual(
      expect.arrayContaining([
        "apps/web/index.html",
        "scripts/templates/LICENSES.html",
        "scripts/templates/README.html",
        "tests/browser/lesson.spec.ts",
      ]),
    );
  });

  it("rejects an external URL with its source location", () => {
    expect(() =>
      validateSourceExternalUrls([
        {
          relativePath: "apps/web/src/example.ts",
          content: 'const endpoint = "https://example.com/api";\n',
        },
      ]),
    ).toThrow("apps/web/src/example.ts:1: https://example.com/api");
  });

  it("does not allow a host that only starts with the local host placeholder", () => {
    expect(() =>
      validateSourceExternalUrls([
        {
          relativePath: "scripts/example.mjs",
          content: '"http://${DEFAULT_HOST}.example.com/"',
        },
      ]),
    ).toThrow("http://${DEFAULT_HOST}.example.com/");
  });

  it("allows only documented non-network identifiers", () => {
    expect(() =>
      validateSourceExternalUrls([
        {
          relativePath: "apps/web/src/example.ts",
          content: [
            '"http://127.0.0.1:4280"',
            '"http://localhost:4280/"',
            '"http://${DEFAULT_HOST}:${options.port}/"',
            '"http://www.w3.org/2000/svg"',
          ].join("\n"),
        },
      ]),
    ).not.toThrow();
  });
});
