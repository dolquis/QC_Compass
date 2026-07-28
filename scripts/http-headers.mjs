export const CSP_DIRECTIVES = Object.freeze({
  "default-src": Object.freeze(["'self'"]),
  "script-src": Object.freeze(["'self'"]),
  // S6 でインライン style の残存を確認してから縮小する（実行基盤 spec 6.4）。
  "style-src": Object.freeze(["'self'", "'unsafe-inline'"]),
  "img-src": Object.freeze(["'self'", "data:", "blob:"]),
  "font-src": Object.freeze(["'self'"]),
  "connect-src": Object.freeze(["'self'"]),
  "worker-src": Object.freeze(["'self'", "blob:"]),
  "object-src": Object.freeze(["'none'"]),
  "base-uri": Object.freeze(["'none'"]),
  "frame-ancestors": Object.freeze(["'none'"]),
});

const META_UNSUPPORTED_DIRECTIVES = new Set([
  "frame-ancestors",
  "report-uri",
  "sandbox",
]);

export function buildCsp({ forMeta = false } = {}) {
  return Object.entries(CSP_DIRECTIVES)
    .filter(
      ([directive]) =>
        !forMeta || !META_UNSUPPORTED_DIRECTIVES.has(directive),
    )
    .map(([directive, values]) => `${directive} ${values.join(" ")}`)
    .join("; ");
}

export const SECURITY_HEADERS = Object.freeze({
  "Content-Security-Policy": buildCsp(),
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "no-referrer",
  "Cross-Origin-Resource-Policy": "same-origin",
  "Cache-Control": "no-cache",
});
