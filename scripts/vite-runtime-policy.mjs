import { buildCsp } from "./http-headers.mjs";

const RUNTIME_URL_REPLACEMENTS = new Map([
  [
    "https://react.dev/errors/",
    "QC_COMPASS_REACT_ERROR/",
  ],
  [
    "http://www.w3.org/1998/Math/MathML",
    "http:\\u002f\\u002fwww.w3.org/1998/Math/MathML",
  ],
  [
    "http://www.w3.org/XML/1998/namespace",
    "http:\\u002f\\u002fwww.w3.org/XML/1998/namespace",
  ],
]);

export function sanitizeRuntimeChunk(code) {
  let sanitized = code;
  for (const [source, replacement] of RUNTIME_URL_REPLACEMENTS) {
    sanitized = sanitized.replaceAll(source, replacement);
  }
  return sanitized;
}

export function qcRuntimePolicyPlugin() {
  return {
    name: "qc-compass-runtime-policy",
    transformIndexHtml: {
      order: "pre",
      handler() {
        return [
          {
            tag: "meta",
            attrs: {
              "http-equiv": "Content-Security-Policy",
              content: buildCsp({ forMeta: true }),
            },
            injectTo: "head-prepend",
          },
        ];
      },
    },
    generateBundle(_options, bundle) {
      for (const output of Object.values(bundle)) {
        if (output.type === "chunk") {
          output.code = sanitizeRuntimeChunk(output.code);
        }
      }
    },
  };
}
