import { readdir, readFile, stat } from "node:fs/promises";
import { extname, relative, resolve } from "node:path";

import { buildCsp } from "./http-headers.mjs";
import { MIME_TYPES } from "./static-assets.mjs";
import { validateVersions } from "./versions.mjs";

const URL_PATTERN = /https?:\/\/[^\s"'`<>\\)]+/gu;
const REFERENCE_CHUNK_PATTERN = /^assets\/references-[^/]+\.js$/u;
const NON_NETWORK_URLS = new Set([
  "http://www.w3.org/2000/svg",
  "http://www.w3.org/1999/xlink",
  "http://www.w3.org/1998/Math/MathML",
  "http://www.w3.org/XML/1998/namespace",
  "http://127.0.0.1:4280",
]);

async function collectFiles(root, directory = root) {
  const files = [];
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const path = resolve(directory, entry.name);
    if (entry.isDirectory()) {
      files.push(...(await collectFiles(root, path)));
    } else if (entry.isFile()) {
      files.push({
        path,
        relativePath: relative(root, path).replaceAll("\\", "/"),
      });
    }
  }
  return files;
}

function decodeHtmlAttribute(value) {
  return value
    .replaceAll("&quot;", '"')
    .replaceAll("&#39;", "'")
    .replaceAll("&amp;", "&");
}

function parseAttributes(tag) {
  const attributes = new Map();
  for (const match of tag.matchAll(/([\w-]+)\s*=\s*(["'])(.*?)\2/gu)) {
    attributes.set(match[1].toLowerCase(), decodeHtmlAttribute(match[3]));
  }
  return attributes;
}

export function validateCspMeta(indexHtml) {
  const cspMetas = [...indexHtml.matchAll(/<meta\b[^>]*>/giu)]
    .map(([tag]) => parseAttributes(tag))
    .filter(
      (attributes) =>
        attributes.get("http-equiv")?.toLowerCase() ===
        "content-security-policy",
    );

  if (cspMetas.length !== 1) {
    throw new Error(
      `app/index.html の Content-Security-Policy meta は1件必要です（実際: ${cspMetas.length}件）。`,
    );
  }

  const expected = buildCsp({ forMeta: true });
  const actual = cspMetas[0].get("content");
  if (actual !== expected) {
    throw new Error(
      "app/index.html の Content-Security-Policy meta が共有定義と一致しません。",
    );
  }
}

export function validateRelativeAssetPaths(indexHtml) {
  for (const tag of indexHtml.match(/<[a-z][^>]*>/giu) ?? []) {
    const attributes = parseAttributes(tag);
    for (const attribute of ["src", "href"]) {
      const value = attributes.get(attribute);
      if (value?.startsWith("/")) {
        throw new Error(
          `app/index.html の ${attribute} は相対パスである必要があります: ${value}`,
        );
      }
    }
  }
}

export function validateExternalReferences(fileContents, referenceUrls = []) {
  const expectedReferences = new Set(referenceUrls);
  const emittedReferences = new Set();

  for (const { relativePath, content } of fileContents) {
    const isReferenceChunk = REFERENCE_CHUNK_PATTERN.test(relativePath);
    for (const match of content.matchAll(URL_PATTERN)) {
      const url = match[0].replace(/[;,.]+$/u, "");
      if (NON_NETWORK_URLS.has(url)) {
        continue;
      }

      if (!isReferenceChunk) {
        throw new Error(
          `外部 URL は参考資料チャンク以外に置けません: ${relativePath}: ${url}`,
        );
      }
      emittedReferences.add(url);
    }
  }

  const missing = [...expectedReferences].filter(
    (url) => !emittedReferences.has(url),
  );
  const unexpected = [...emittedReferences].filter(
    (url) => !expectedReferences.has(url),
  );
  if (missing.length > 0 || unexpected.length > 0) {
    throw new Error(
      [
        "参考資料チャンクの URL がコンテンツスキーマと一致しません。",
        missing.length > 0 ? `不足: ${missing.join(", ")}` : undefined,
        unexpected.length > 0
          ? `スキーマ外: ${unexpected.join(", ")}`
          : undefined,
      ]
        .filter(Boolean)
        .join("\n"),
    );
  }
}

async function assertPath(path, expectedType) {
  let pathStatus;
  try {
    pathStatus = await stat(path);
  } catch (error) {
    if (error?.code === "ENOENT") {
      throw new Error(`配布物に必要なパスがありません: ${path}`, {
        cause: error,
      });
    }
    throw error;
  }

  if (
    (expectedType === "file" && !pathStatus.isFile()) ||
    (expectedType === "directory" && !pathStatus.isDirectory())
  ) {
    throw new Error(`配布物のパス種別が不正です: ${path}`);
  }
}

export async function validateDesktopBundle({
  desktopDirectory,
  referenceUrls = [],
}) {
  const appDirectory = resolve(desktopDirectory, "app");
  const requiredPaths = [
    ["start-qc-compass.bat", "file"],
    ["server/serve-local.mjs", "file"],
    ["server/http-headers.mjs", "file"],
    ["server/static-assets.mjs", "file"],
    ["app", "directory"],
    ["app/index.html", "file"],
    ["sample-data", "directory"],
    ["LICENSES.html", "file"],
    ["VERSION.json", "file"],
    ["README.html", "file"],
  ];
  await Promise.all(
    requiredPaths.map(([path, type]) =>
      assertPath(resolve(desktopDirectory, path), type),
    ),
  );

  const appFiles = await collectFiles(appDirectory);
  const invalidExtensions = appFiles
    .filter(({ path }) => !MIME_TYPES[extname(path).toLowerCase()])
    .map(({ relativePath }) => relativePath);
  if (invalidExtensions.length > 0) {
    throw new Error(
      `app/ に MIME allowlist 外のファイルがあります: ${invalidExtensions.join(", ")}`,
    );
  }

  const textFiles = [];
  for (const file of appFiles) {
    const contentType = MIME_TYPES[extname(file.path).toLowerCase()];
    if (
      contentType.startsWith("text/") ||
      contentType.startsWith("application/json") ||
      file.relativePath.endsWith(".js") ||
      file.relativePath.endsWith(".mjs") ||
      file.relativePath.endsWith(".svg")
    ) {
      textFiles.push({
        relativePath: file.relativePath,
        content: await readFile(file.path, "utf8"),
      });
    }
  }

  validateExternalReferences(textFiles, referenceUrls);

  const indexHtml = await readFile(resolve(appDirectory, "index.html"), "utf8");
  validateCspMeta(indexHtml);
  validateRelativeAssetPaths(indexHtml);

  const versions = JSON.parse(
    await readFile(resolve(desktopDirectory, "VERSION.json"), "utf8"),
  );
  validateVersions(versions);

  return {
    appFileCount: appFiles.length,
    referenceUrlCount: new Set(referenceUrls).size,
  };
}
