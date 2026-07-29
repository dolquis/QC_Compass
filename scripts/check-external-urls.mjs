import { readdir, readFile } from "node:fs/promises";
import { extname, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const repositoryRoot = resolve(
  fileURLToPath(new URL("../", import.meta.url)),
);
const URL_PATTERN = /https?:\/\/[^\s"'`<>\\)]+/gu;
const SOURCE_EXTENSIONS = new Set([
  ".css",
  ".html",
  ".js",
  ".mjs",
  ".ts",
  ".tsx",
]);
const SOURCE_DIRECTORIES = [
  "apps/web/src",
  "packages/analysis-core/src",
  "packages/content-schema/src",
  "scripts",
  "tests/browser",
];
const SOURCE_FILES = [
  "apps/web/index.html",
  "apps/web/vite.config.mts",
  "playwright.config.ts",
];

// content/ の参考 URL は content-schema と desktop-validation が許可集合との一致を検証する。
// ここではブラウザへ読み込まれるコードと、その bundle / E2E 設定だけを検査する。

// いずれもネットワーク接続先ではない。W3C URI は名前空間識別子である。
// react.dev は React が生成する診断 URL を bundle 出力前に除去する置換キーで、
// desktop-validation が成果物に残っていないことを別途検証する。
const ALLOWED_NON_NETWORK_URLS = new Set([
  "http://www.w3.org/2000/svg",
  "http://www.w3.org/1999/xlink",
  "http://www.w3.org/1998/Math/MathML",
  "http://www.w3.org/XML/1998/namespace",
  "https://react.dev/errors/",
]);

function isAllowedNonNetworkUrl(url) {
  if (ALLOWED_NON_NETWORK_URLS.has(url)) {
    return true;
  }

  // 実 URL とローカル配信 URL のテンプレートは host 単位で許可する。
  // port の変数名や式に依存させず、外部 host は許可しない。
  return (
    /^http:\/\/(?:127\.0\.0\.1|localhost)(?::\d+)?(?:\/.*)?$/u.test(url) ||
    /^http:\/\/\$\{DEFAULT_HOST\}(?::(?:\d+|\$\{[^}\s]+\}))?(?:\/.*)?$/u.test(
      url,
    )
  );
}

function shouldInspect(relativePath) {
  return (
    SOURCE_EXTENSIONS.has(extname(relativePath)) &&
    !relativePath.match(/\.(?:bench|test)\.[cm]?[jt]sx?$/u)
  );
}

async function collectSourceFiles(root, directory) {
  const files = [];
  let entries;
  try {
    entries = await readdir(directory, { withFileTypes: true });
  } catch (error) {
    if (error?.code === "ENOENT") {
      throw new Error(
        `外部 URL 検査対象ディレクトリが存在しません: ${relative(root, directory).replaceAll("\\", "/")}`,
        { cause: error },
      );
    }
    throw error;
  }

  for (const entry of entries) {
    const path = resolve(directory, entry.name);
    if (entry.isDirectory()) {
      files.push(...(await collectSourceFiles(root, path)));
    } else if (entry.isFile()) {
      const relativePath = relative(root, path).replaceAll("\\", "/");
      if (shouldInspect(relativePath)) {
        files.push({ path, relativePath });
      }
    }
  }
  return files;
}

function lineNumberAt(content, offset) {
  return content.slice(0, offset).split("\n").length;
}

export function validateSourceExternalUrls(files) {
  const violations = [];

  for (const { relativePath, content } of files) {
    for (const match of content.matchAll(URL_PATTERN)) {
      const url = match[0].replace(/[;,.]+$/u, "");
      if (!isAllowedNonNetworkUrl(url)) {
        violations.push(
          `${relativePath}:${lineNumberAt(content, match.index ?? 0)}: ${url}`,
        );
      }
    }
  }

  if (violations.length > 0) {
    throw new Error(
      [
        "実行時ソースに許可されていない外部 URL があります。",
        ...violations,
        "参考リンクは content スキーマへ置き、実行時コードから参照しないでください。",
      ].join("\n"),
    );
  }

  return files.length;
}

export async function collectSourceFilesForValidation(root = repositoryRoot) {
  const sourceFiles = (
    await Promise.all(
      SOURCE_DIRECTORIES.map((directory) =>
        collectSourceFiles(root, resolve(root, directory)),
      ),
    )
  ).flat();
  sourceFiles.push(
    ...SOURCE_FILES.map((path) => ({
      path: resolve(root, path),
      relativePath: path,
    })),
  );
  return sourceFiles;
}

export async function checkSourceExternalUrls(root = repositoryRoot) {
  const sourceFiles = await collectSourceFilesForValidation(root);
  const fileContents = await Promise.all(
    sourceFiles.map(async (file) => ({
      relativePath: file.relativePath,
      content: await readFile(file.path, "utf8"),
    })),
  );

  return validateSourceExternalUrls(fileContents);
}

const invokedDirectly =
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (invokedDirectly) {
  try {
    const fileCount = await checkSourceExternalUrls();
    console.log(
      `[external-urls] ${fileCount} 件の実行時ソースを検査しました（外部 URL 0 件）。`,
    );
  } catch (error) {
    console.error(`[external-urls] ${error.message}`);
    process.exitCode = 1;
  }
}
