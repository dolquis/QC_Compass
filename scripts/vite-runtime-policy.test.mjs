import { describe, expect, it } from "vitest";

import {
  referenceChunkName,
  sanitizeRuntimeChunk,
} from "./vite-runtime-policy.mjs";

describe("Vite runtime policy", () => {
  it("removes external React diagnostics without changing DOM namespace values", () => {
    const source = [
      '"https://react.dev/errors/"',
      '"http://www.w3.org/1998/Math/MathML"',
      '"http://www.w3.org/XML/1998/namespace"',
    ].join(";");

    const sanitized = sanitizeRuntimeChunk(source);

    expect(sanitized).not.toContain("https://react.dev/errors/");
    expect(sanitized).toContain("QC_COMPASS_REACT_ERROR/");
    expect(sanitized).toContain("http://www.w3.org/1998/Math/MathML");
    expect(sanitized).toContain("http://www.w3.org/XML/1998/namespace");
  });

  it("classifies reference modules relative to the content directory", () => {
    const contentDirectory = "C:/Users/reference/QC_Compass/content";

    expect(
      referenceChunkName(
        `${contentDirectory}/lessons/mean-median.md`,
        contentDirectory,
      ),
    ).toBeUndefined();
    expect(
      referenceChunkName(
        `${contentDirectory}/lessons/references.mean-median.ts`,
        contentDirectory,
      ),
    ).toBe("references");
    expect(
      referenceChunkName(
        "C:/Users/reference/QC_Compass/apps/web/src/main.tsx",
        contentDirectory,
      ),
    ).toBeUndefined();
  });
});
