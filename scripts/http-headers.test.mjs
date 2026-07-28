import { describe, expect, it } from "vitest";

import {
  buildCsp,
  CSP_DIRECTIVES,
  SECURITY_HEADERS,
} from "./http-headers.mjs";

describe("http headers", () => {
  it("builds the HTTP CSP from the canonical directives", () => {
    expect(SECURITY_HEADERS["Content-Security-Policy"]).toBe(buildCsp());
    expect(buildCsp()).toContain("frame-ancestors 'none'");
    expect(CSP_DIRECTIVES["style-src"]).toContain("'unsafe-inline'");
  });

  it("omits directives unsupported by a CSP meta element", () => {
    const metaCsp = buildCsp({ forMeta: true });

    expect(metaCsp).not.toContain("frame-ancestors");
    expect(metaCsp).toContain("default-src 'self'");
    expect(metaCsp).toContain("connect-src 'self'");
  });

  it("provides all five security headers", () => {
    expect(SECURITY_HEADERS).toEqual({
      "Content-Security-Policy": buildCsp(),
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "no-referrer",
      "Cross-Origin-Resource-Policy": "same-origin",
      "Cache-Control": "no-cache",
    });
  });
});
