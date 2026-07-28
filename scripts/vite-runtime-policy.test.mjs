import { describe, expect, it } from "vitest";

import { sanitizeRuntimeChunk } from "./vite-runtime-policy.mjs";

describe("Vite runtime policy", () => {
  it("removes external React diagnostics without changing DOM namespace values", () => {
    const source = [
      '"https://react.dev/errors/"',
      '"http://www.w3.org/1998/Math/MathML"',
      '"http://www.w3.org/XML/1998/namespace"',
    ].join(";");

    const sanitized = sanitizeRuntimeChunk(source);

    expect(sanitized).not.toContain("https://react.dev/errors/");
    expect(sanitized).not.toContain("http://www.w3.org/1998/Math/MathML");
    expect(sanitized).not.toContain("http://www.w3.org/XML/1998/namespace");
    expect(sanitized).toContain("QC_COMPASS_REACT_ERROR/");
    expect(sanitized).toContain(
      "http:\\u002f\\u002fwww.w3.org/1998/Math/MathML",
    );
    expect(
      JSON.parse(
        sanitizeRuntimeChunk('"http://www.w3.org/1998/Math/MathML"'),
      ),
    ).toBe("http://www.w3.org/1998/Math/MathML");
  });
});
