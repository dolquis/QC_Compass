import { spawn } from "node:child_process";
import { open, realpath, stat } from "node:fs/promises";
import { createServer } from "node:http";
import { posix, resolve, sep, join } from "node:path";
import { pipeline } from "node:stream/promises";
import { fileURLToPath, pathToFileURL } from "node:url";

import { SECURITY_HEADERS } from "./http-headers.mjs";
import { contentTypeFor } from "./static-assets.mjs";

export const DEFAULT_HOST = "127.0.0.1";
export const DEFAULT_PORT = 4280;

const STATUS_TEXT = {
  400: "Bad Request",
  403: "Forbidden",
  404: "Not Found",
  405: "Method Not Allowed",
  421: "Misdirected Request",
  500: "Internal Server Error",
};

class ServeLocalError extends Error {
  constructor(message, exitCode) {
    super(message);
    this.exitCode = exitCode;
  }
}

function isInside(root, candidate) {
  return candidate === root || candidate.startsWith(`${root}${sep}`);
}

function statusBody(status) {
  return `${status} ${STATUS_TEXT[status] ?? "Error"}\n`;
}

function writeResponse(request, response, status, headers = {}, body = "") {
  const bodyBuffer = Buffer.from(body);
  response.writeHead(status, {
    ...SECURITY_HEADERS,
    ...(body
      ? {
          "Content-Type": "text/plain; charset=utf-8",
          "Content-Length": bodyBuffer.byteLength,
        }
      : {}),
    ...headers,
  });

  if (request.method === "HEAD" || bodyBuffer.byteLength === 0) {
    response.end();
  } else {
    response.end(bodyBuffer);
  }
}

function requestPath(requestTarget) {
  const queryStart = requestTarget.indexOf("?");
  return queryStart === -1
    ? requestTarget
    : requestTarget.slice(0, queryStart);
}

async function pathStatus(path) {
  try {
    return await stat(path);
  } catch (error) {
    if (error?.code === "ENOENT" || error?.code === "ENOTDIR") {
      return undefined;
    }
    throw error;
  }
}

async function serveFile({
  request,
  response,
  root,
  rootRealPath,
  port,
}) {
  if (request.method !== "GET" && request.method !== "HEAD") {
    writeResponse(request, response, 405, { Allow: "GET, HEAD" }, statusBody(405));
    return 405;
  }

  if (request.headers.host !== `${DEFAULT_HOST}:${port}`) {
    writeResponse(request, response, 421, {}, statusBody(421));
    return 421;
  }

  const rawPath = requestPath(request.url ?? "");
  if (!rawPath.startsWith("/")) {
    writeResponse(request, response, 400, {}, statusBody(400));
    return 400;
  }

  let decodedPath;
  try {
    decodedPath = decodeURIComponent(rawPath);
  } catch {
    writeResponse(request, response, 400, {}, statusBody(400));
    return 400;
  }

  if (
    decodedPath.includes("\0") ||
    decodedPath.includes("\\") ||
    decodedPath.split("/").includes("..")
  ) {
    writeResponse(request, response, 403, {}, statusBody(403));
    return 403;
  }

  let candidate = resolve(root, `.${posix.normalize(decodedPath)}`);
  if (!isInside(root, candidate)) {
    writeResponse(request, response, 403, {}, statusBody(403));
    return 403;
  }

  let candidateStatus = await pathStatus(candidate);
  if (!candidateStatus) {
    writeResponse(request, response, 404, {}, statusBody(404));
    return 404;
  }

  if (candidateStatus.isDirectory()) {
    candidate = join(candidate, "index.html");
    candidateStatus = await pathStatus(candidate);
    if (!candidateStatus || candidateStatus.isDirectory()) {
      writeResponse(request, response, 404, {}, statusBody(404));
      return 404;
    }
  }

  let finalRealPath;
  try {
    finalRealPath = await realpath(candidate);
  } catch (error) {
    if (error?.code === "ENOENT" || error?.code === "ENOTDIR") {
      writeResponse(request, response, 404, {}, statusBody(404));
      return 404;
    }
    throw error;
  }

  if (!isInside(rootRealPath, finalRealPath)) {
    writeResponse(request, response, 403, {}, statusBody(403));
    return 403;
  }

  const contentType = contentTypeFor(finalRealPath);
  if (!contentType) {
    writeResponse(request, response, 404, {}, statusBody(404));
    return 404;
  }

  let fileHandle;
  try {
    fileHandle = await open(finalRealPath, "r");
  } catch (error) {
    if (error?.code === "ENOENT" || error?.code === "ENOTDIR") {
      writeResponse(request, response, 404, {}, statusBody(404));
      return 404;
    }
    throw error;
  }

  const fileStatus = await fileHandle.stat();
  if (!fileStatus.isFile()) {
    await fileHandle.close();
    writeResponse(request, response, 404, {}, statusBody(404));
    return 404;
  }

  response.writeHead(200, {
    ...SECURITY_HEADERS,
    "Content-Type": contentType,
    "Content-Length": fileStatus.size,
  });

  if (request.method === "HEAD") {
    await fileHandle.close();
    response.end();
  } else {
    try {
      await pipeline(
        fileHandle.createReadStream({ autoClose: true }),
        response,
      );
    } catch (error) {
      const errorCode =
        error && typeof error === "object" && "code" in error
          ? error.code
          : undefined;
      if (
        errorCode === "ERR_STREAM_PREMATURE_CLOSE" ||
        errorCode === "ECONNRESET"
      ) {
        return 499;
      }
      throw error;
    }
  }
  return 200;
}

function openDefaultBrowser(url, warn) {
  let command;
  let args;

  if (process.platform === "win32") {
    command = "cmd.exe";
    args = ["/d", "/c", "start", "", url];
  } else if (process.platform === "darwin") {
    command = "open";
    args = [url];
  } else {
    command = "xdg-open";
    args = [url];
  }

  const child = spawn(command, args, {
    detached: true,
    stdio: "ignore",
    windowsHide: true,
  });
  child.once("error", (error) => {
    warn(`[serve:local] 既定ブラウザを開けませんでした: ${error.message}`);
  });
  child.unref();
}

export function parseArguments(argv) {
  const options = {
    root: undefined,
    port: DEFAULT_PORT,
    openBrowser: true,
  };

  for (let index = 0; index < argv.length; index += 1) {
    const argument = argv[index];
    if (argument === "--no-open") {
      options.openBrowser = false;
      continue;
    }

    if (argument === "--root") {
      const root = argv[index + 1];
      if (!root || root.startsWith("-")) {
        throw new ServeLocalError("--root には配信ディレクトリが必要です。", 1);
      }
      options.root = resolve(root);
      index += 1;
      continue;
    }

    if (argument === "--port") {
      const rawPort = argv[index + 1];
      if (!rawPort || rawPort.startsWith("-")) {
        throw new ServeLocalError("--port にはポート番号が必要です。", 1);
      }
      const port = Number(rawPort);
      if (
        !Number.isInteger(port) ||
        port < 1 ||
        port > 65_535
      ) {
        throw new ServeLocalError(
          "--port には 1 から 65535 の整数を指定してください。",
          1,
        );
      }
      options.port = port;
      index += 1;
      continue;
    }

    throw new ServeLocalError(`未対応の引数です: ${argument}`, 1);
  }

  return options;
}

export async function resolveServeRoot(explicitRoot, scriptUrl = import.meta.url) {
  const scriptDirectory = fileURLToPath(new URL("./", scriptUrl));
  const candidates = explicitRoot
    ? [explicitRoot]
    : [
        resolve(scriptDirectory, "../app"),
        resolve(scriptDirectory, "../dist/desktop/app"),
      ];

  for (const candidate of candidates) {
    const candidateStatus = await pathStatus(candidate);
    if (candidateStatus?.isDirectory()) {
      return {
        root: resolve(candidate),
        rootRealPath: await realpath(candidate),
      };
    }
  }

  throw new ServeLocalError(
    [
      "[serve:local] 配信する dist/desktop/app が見つかりません。",
      "先に pnpm build:desktop を実行してください。",
    ].join("\n"),
    3,
  );
}

export function portInUseMessage(port) {
  const url = `http://${DEFAULT_HOST}:${port}`;
  return [
    `[LOC-PORT-001] ポート ${port} は既に使用されているため、QC Compass を起動できませんでした。`,
    "",
    `このアプリは保存データ（設定と履歴）を ${url} というオリジンに紐づけて保存します。`,
    "別のポートで起動すると別オリジンになり、これまでの保存データが見えなくなるため、自動では変更しません。",
    "",
    "使用中のプロセスを確認する:",
    `  netstat -ano | findstr :${port}`,
    '  tasklist /FI "PID eq <上で表示された PID>"',
    "",
    "対処:",
    `  1. すでに QC Compass が起動している場合は、ブラウザで ${url}/ を開いてください。`,
    "  2. 別のアプリが使用している場合は、そのアプリを終了してから再実行してください。",
    "     終了できない場合: taskkill /PID <PID>",
    "  3. 一時的に別のポートで確認したいときは --port を指定できますが、保存データは引き継がれません。",
  ].join("\n");
}

export async function startLocalServer({
  root,
  rootRealPath,
  port = DEFAULT_PORT,
  openBrowser = true,
  log = console.log,
  warn = console.warn,
}) {
  const state = { port };
  const server = createServer((request, response) => {
    const path = requestPath(request.url ?? "");
    void serveFile({
      request,
      response,
      root,
      rootRealPath,
      port: state.port,
    })
      .then((status) => {
        log(
          `[${new Date().toISOString()}] ${request.method ?? "-"} ${status} ${path}`,
        );
      })
      .catch((error) => {
        if (!response.headersSent) {
          writeResponse(request, response, 500, {}, statusBody(500));
        } else {
          response.destroy();
        }
        log(
          `[${new Date().toISOString()}] ${request.method ?? "-"} 500 ${path}`,
        );
        warn(`[serve:local] リクエスト処理に失敗しました: ${error.message}`);
      });
  });

  await new Promise((resolvePromise, reject) => {
    server.once("error", reject);
    server.listen(port, DEFAULT_HOST, () => {
      server.off("error", reject);
      resolvePromise();
    });
  });

  const address = server.address();
  state.port = typeof address === "object" && address ? address.port : port;
  const url = `http://${DEFAULT_HOST}:${state.port}/`;

  log(`[serve:local] 配信ルート: ${root}`);
  log(`[serve:local] URL: ${url}`);
  log("[serve:local] 終了: Ctrl+C またはコンソールウィンドウを閉じる");

  if (openBrowser) {
    openDefaultBrowser(url, warn);
  }

  return { server, port: state.port, url };
}

export function stopLocalServer(server, { log = console.log } = {}) {
  return new Promise((resolvePromise, reject) => {
    server.close((error) => {
      if (error) {
        reject(error);
      } else {
        log("[serve:local] QC Compass を終了しました。");
        resolvePromise();
      }
    });
  });
}

export async function runCli(argv = process.argv.slice(2)) {
  let options;
  try {
    options = parseArguments(argv);
  } catch (error) {
    console.error(error.message);
    process.exitCode = error.exitCode ?? 1;
    return;
  }

  if (options.port !== DEFAULT_PORT) {
    console.warn(
      `[serve:local] 警告: ポート ${options.port} では 4280 の保存データを引き継げません。`,
    );
  }

  let root;
  try {
    root = await resolveServeRoot(options.root);
  } catch (error) {
    console.error(error.message);
    process.exitCode = error.exitCode ?? 1;
    return;
  }

  let started;
  try {
    started = await startLocalServer({
      ...root,
      port: options.port,
      openBrowser: options.openBrowser,
    });
  } catch (error) {
    if (error?.code === "EADDRINUSE") {
      console.error(portInUseMessage(options.port));
      process.exitCode = 2;
      return;
    }

    if (error?.code === "EACCES" || error?.code === "EADDRNOTAVAIL") {
      console.error(
        `[serve:local] ${DEFAULT_HOST}:${options.port} を開けませんでした: ${error.message}`,
      );
      process.exitCode = 4;
      return;
    }

    console.error(`[serve:local] 起動に失敗しました: ${error.message}`);
    process.exitCode = 1;
    return;
  }

  let closing = false;
  const shutdown = () => {
    if (closing) {
      return;
    }
    closing = true;
    void stopLocalServer(started.server)
      .then(() => {
        process.exitCode = 0;
      })
      .catch((error) => {
        console.error(`[serve:local] 終了処理に失敗しました: ${error.message}`);
        process.exitCode = 1;
      });
  };

  process.once("SIGINT", shutdown);
  process.once("SIGTERM", shutdown);
}

const invokedDirectly =
  process.argv[1] &&
  import.meta.url === pathToFileURL(resolve(process.argv[1])).href;

if (invokedDirectly) {
  await runCli();
}
