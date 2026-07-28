import { spawn } from "node:child_process";
import { mkdir, mkdtemp, realpath, rm, symlink, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { request as httpRequest } from "node:http";
import { connect } from "node:net";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

import { afterEach, describe, expect, it } from "vitest";

import { SECURITY_HEADERS } from "./http-headers.mjs";
import {
  DEFAULT_HOST,
  parseArguments,
  resolveServeRoot,
  startLocalServer,
  stopLocalServer,
} from "./serve-local.mjs";

const temporaryDirectories = [];
const runningServers = [];

async function createAppRoot() {
  const workspace = await mkdtemp(join(tmpdir(), "qc-serve-local-"));
  temporaryDirectories.push(workspace);
  const appRoot = join(workspace, "app");
  await mkdir(join(appRoot, "assets"), { recursive: true });
  await Promise.all([
    writeFile(join(appRoot, "index.html"), "<h1>QC Compass</h1>", "utf8"),
    writeFile(join(appRoot, "assets/main.js"), "export {};", "utf8"),
    writeFile(join(workspace, "outside.html"), "outside", "utf8"),
  ]);
  return { workspace, appRoot };
}

async function startFixture(appRoot, overrides = {}) {
  const started = await startLocalServer({
    root: resolve(appRoot),
    rootRealPath: await realpath(appRoot),
    port: 0,
    openBrowser: false,
    log: () => {},
    warn: () => {},
    ...overrides,
  });
  runningServers.push(started.server);
  return started;
}

function request({ port, path = "/", method = "GET", host }) {
  return new Promise((resolvePromise, reject) => {
    const request = httpRequest(
      {
        hostname: DEFAULT_HOST,
        port,
        path,
        method,
        headers: {
          Connection: "close",
          ...(host ? { Host: host } : {}),
        },
      },
      (response) => {
        const chunks = [];
        response.on("data", (chunk) => chunks.push(chunk));
        response.on("end", () => {
          resolvePromise({
            status: response.statusCode,
            headers: response.headers,
            body: Buffer.concat(chunks).toString("utf8"),
          });
        });
      },
    );
    request.once("error", reject);
    request.end();
  });
}

function abortRequest({ port, path }) {
  return new Promise((resolvePromise, reject) => {
    const request = httpRequest(
      {
        hostname: DEFAULT_HOST,
        port,
        path,
        headers: { Connection: "close" },
      },
      (response) => {
        response.once("data", () => {
          response.destroy();
          resolvePromise();
        });
        response.once("error", (error) => {
          if (error.code === "ECONNRESET") {
            resolvePromise();
          } else {
            reject(error);
          }
        });
      },
    );
    request.once("error", (error) => {
      if (error.code === "ECONNRESET") {
        resolvePromise();
      } else {
        reject(error);
      }
    });
    request.end();
  });
}

async function waitFor(predicate, timeoutMs = 2_000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (predicate()) {
      return;
    }
    await new Promise((resolvePromise) => setTimeout(resolvePromise, 10));
  }
  throw new Error("条件を満たすまでにタイムアウトしました。");
}

function rawRequest(port, target) {
  return new Promise((resolvePromise, reject) => {
    const socket = connect(port, DEFAULT_HOST);
    const chunks = [];
    socket.once("connect", () => {
      socket.write(
        `GET ${target} HTTP/1.1\r\nHost: ${DEFAULT_HOST}:${port}\r\nConnection: close\r\n\r\n`,
      );
    });
    socket.on("data", (chunk) => chunks.push(chunk));
    socket.once("error", reject);
    socket.once("end", () => {
      const response = Buffer.concat(chunks).toString("utf8");
      const status = Number(response.match(/^HTTP\/1\.1 (\d{3})/u)?.[1]);
      resolvePromise({ status, response });
    });
  });
}

function waitForExit(child) {
  return new Promise((resolvePromise, reject) => {
    let stdout = "";
    let stderr = "";
    child.stdout.on("data", (chunk) => {
      stdout += chunk;
    });
    child.stderr.on("data", (chunk) => {
      stderr += chunk;
    });
    child.once("error", reject);
    child.once("exit", (code) => resolvePromise({ code, stdout, stderr }));
  });
}

afterEach(async () => {
  await Promise.all(
    runningServers.splice(0).map(
      (server) =>
        new Promise((resolvePromise) => {
          server.close(() => resolvePromise());
        }),
    ),
  );
  await Promise.all(
    temporaryDirectories.splice(0).map((path) =>
      rm(path, { recursive: true, force: true }),
    ),
  );
});

describe("serve-local", () => {
  it("parses only the supported command-line options", () => {
    expect(
      parseArguments(["--root", "dist/desktop/app", "--port", "4281", "--no-open"]),
    ).toEqual({
      root: resolve("dist/desktop/app"),
      port: 4281,
      openBrowser: false,
    });
    expect(() => parseArguments(["--listen", "0.0.0.0"])).toThrow(
      "未対応の引数",
    );
    expect(() => parseArguments(["--root", "--no-open"])).toThrow(
      "--root には配信ディレクトリが必要です",
    );
    expect(() => parseArguments(["--port", "--no-open"])).toThrow(
      "--port にはポート番号が必要です",
    );
  });

  it("serves GET and HEAD from loopback with the required headers", async () => {
    const { appRoot } = await createAppRoot();
    const { server, port } = await startFixture(appRoot);

    expect(server.address().address).toBe(DEFAULT_HOST);
    const getResponse = await request({ port });
    expect(getResponse.status).toBe(200);
    expect(getResponse.headers["content-type"]).toBe(
      "text/html; charset=utf-8",
    );
    expect(getResponse.body).toBe("<h1>QC Compass</h1>");
    for (const [name, value] of Object.entries(SECURITY_HEADERS)) {
      expect(getResponse.headers[name.toLowerCase()]).toBe(value);
    }

    const headResponse = await request({ port, method: "HEAD" });
    expect(headResponse.status).toBe(200);
    expect(headResponse.body).toBe("");
    expect(headResponse.headers["content-length"]).toBe(
      String(Buffer.byteLength("<h1>QC Compass</h1>")),
    );
  });

  it("closes the file stream when the client disconnects", async () => {
    const { appRoot } = await createAppRoot();
    const largeFile = join(appRoot, "assets/large.js");
    await writeFile(largeFile, Buffer.alloc(8 * 1024 * 1024, "x"));
    const messages = [];
    const warnings = [];
    const { port } = await startFixture(appRoot, {
      log: (message) => messages.push(message),
      warn: (message) => warnings.push(message),
    });

    await abortRequest({ port, path: "/assets/large.js" });
    await waitFor(() =>
      messages.some((message) => message.includes(" 499 /assets/large.js")),
    );

    await rm(largeFile);
    expect(warnings).toEqual([]);
    expect((await request({ port, path: "/assets/main.js" })).status).toBe(200);
  });

  it("rejects unsupported methods, hosts, missing files, and directories", async () => {
    const { appRoot } = await createAppRoot();
    const { port } = await startFixture(appRoot);

    const postResponse = await request({ port, method: "POST" });
    expect(postResponse.status).toBe(405);
    expect(postResponse.headers.allow).toBe("GET, HEAD");
    expect((await request({ port, host: "example.com" })).status).toBe(421);
    expect((await request({ port, path: "/missing.js" })).status).toBe(404);
    expect((await request({ port, path: "/assets/" })).status).toBe(404);
  });

  it("rejects raw and percent-encoded parent traversal", async () => {
    const { appRoot } = await createAppRoot();
    const { port } = await startFixture(appRoot);

    expect((await rawRequest(port, "/../../package.json")).status).toBe(403);
    expect(
      (await request({ port, path: "/%2e%2e%2f%2e%2e%2fpackage.json" }))
        .status,
    ).toBe(403);
  });

  it("rejects symlinks whose final file escapes the root", async () => {
    const { workspace, appRoot } = await createAppRoot();
    await symlink(join(workspace, "outside.html"), join(appRoot, "link-out.html"));
    await mkdir(join(appRoot, "linkdir"));
    await symlink(
      join(workspace, "outside.html"),
      join(appRoot, "linkdir/index.html"),
    );
    const { port } = await startFixture(appRoot);

    expect((await request({ port, path: "/link-out.html" })).status).toBe(403);
    expect((await request({ port, path: "/linkdir/" })).status).toBe(403);
  });

  it("accepts a serving root reached through a directory link", async () => {
    const { workspace, appRoot } = await createAppRoot();
    const linkedRoot = join(workspace, "linked-app");
    await symlink(appRoot, linkedRoot, "junction");
    const resolvedRoot = await resolveServeRoot(linkedRoot);
    const started = await startLocalServer({
      ...resolvedRoot,
      port: 0,
      openBrowser: false,
      log: () => {},
      warn: () => {},
    });
    runningServers.push(started.server);

    expect((await request({ port: started.port })).status).toBe(200);
  });

  it("closes cleanly and emits the shutdown message", async () => {
    const { appRoot } = await createAppRoot();
    const started = await startFixture(appRoot);
    const messages = [];
    runningServers.splice(runningServers.indexOf(started.server), 1);

    await stopLocalServer(started.server, {
      log: (message) => messages.push(message),
    });

    expect(messages).toEqual(["[serve:local] QC Compass を終了しました。"]);
  });

  it("exits with LOC-PORT-001 instead of selecting another port", async () => {
    const { appRoot } = await createAppRoot();
    const occupyingServer = createServer();
    await new Promise((resolvePromise) => {
      occupyingServer.listen(0, DEFAULT_HOST, resolvePromise);
    });
    runningServers.push(occupyingServer);
    const port = occupyingServer.address().port;

    const child = spawn(
      process.execPath,
      [
        resolve("scripts/serve-local.mjs"),
        "--root",
        appRoot,
        "--port",
        String(port),
        "--no-open",
      ],
      { stdio: ["ignore", "pipe", "pipe"] },
    );
    const result = await waitForExit(child);

    expect(result.code).toBe(2);
    expect(result.stderr).toContain("[LOC-PORT-001]");
    expect(result.stderr).toContain(`ポート ${port}`);
  });

  it("exits with code 3 when the serving root is missing", async () => {
    const { workspace } = await createAppRoot();
    const child = spawn(
      process.execPath,
      [
        resolve("scripts/serve-local.mjs"),
        "--root",
        join(workspace, "missing"),
        "--no-open",
      ],
      { stdio: ["ignore", "pipe", "pipe"] },
    );
    const result = await waitForExit(child);

    expect(result.code).toBe(3);
    expect(result.stderr).toContain("pnpm build:desktop");
  });
});
