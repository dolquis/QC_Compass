import { buildCsp } from "./http-headers.mjs";

const RUNTIME_URL_REPLACEMENTS = new Map([
  [
    "https://react.dev/errors/",
    "QC_COMPASS_REACT_ERROR/",
  ],
]);

export function sanitizeRuntimeChunk(code) {
  // QC_COMPASS_REACT_ERROR/<番号> は、調査時に
  // https://react.dev/errors/<番号> として読み替える。
  let sanitized = code;
  for (const [source, replacement] of RUNTIME_URL_REPLACEMENTS) {
    sanitized = sanitized.replaceAll(source, replacement);
  }
  return sanitized;
}

export function referenceChunkName(id, contentDirectory) {
  const normalizedId = id.replaceAll("\\", "/");
  const normalizedContentDirectory = contentDirectory
    .replaceAll("\\", "/")
    .replace(/\/+$/u, "");
  if (!normalizedId.startsWith(`${normalizedContentDirectory}/`)) {
    return undefined;
  }

  const relativeId = normalizedId.slice(normalizedContentDirectory.length + 1);
  return /(^|\/)references?(?:[./-]|$)/u.test(relativeId)
    ? "references"
    : undefined;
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
