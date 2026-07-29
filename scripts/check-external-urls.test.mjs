import { describe, expect, it } from "vitest";

import {
  checkSourceExternalUrls,
  validateSourceExternalUrls,
} from "./check-external-urls.mjs";

describe("source external URL policy", () => {
  it("accepts the current runtime source tree", async () => {
    await expect(checkSourceExternalUrls()).resolves.toBeGreaterThan(0);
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

  it("allows only documented non-network identifiers", () => {
    expect(() =>
      validateSourceExternalUrls([
        {
          relativePath: "apps/web/src/example.ts",
          content: [
            '"http://127.0.0.1:4280"',
            '"http://www.w3.org/2000/svg"',
          ].join("\n"),
        },
      ]),
    ).not.toThrow();
  });
});
