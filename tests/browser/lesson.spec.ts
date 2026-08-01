import { chromium, expect, test } from "@playwright/test";

const localOrigin = "http://127.0.0.1:4280";

test("外部通信を遮断した Chrome / Edge 相当環境で教材を操作できる", async ({
  context,
  page,
}) => {
  const externalRequests: string[] = [];
  const browserErrors: string[] = [];
  page.on("pageerror", (error) => {
    browserErrors.push(`pageerror: ${error.message}`);
  });
  page.on("console", (message) => {
    if (message.type() === "error") {
      browserErrors.push(`console: ${message.text()}`);
    }
  });

  await context.route("**/*", async (route) => {
    const requestUrl = new URL(route.request().url());
    if (requestUrl.origin !== localOrigin) {
      externalRequests.push(route.request().url());
      await route.abort("blockedbyclient");
      return;
    }
    await route.continue();
  });

  const response = await page.goto("/");
  expect(response).not.toBeNull();
  expect(response?.headers()["content-security-policy"]).toContain(
    "default-src 'self'",
  );
  expect(response?.headers()["content-security-policy"]).toContain(
    "connect-src 'self'",
  );
  await expect(
    page.getByRole("heading", { level: 1, name: "平均と中央値" }),
  ).toBeVisible();

  const meanCard = page.locator('[data-metric-id="mean"]');
  await expect(meanCard).toBeVisible();
  const initialMean = await meanCard.locator("strong").textContent();

  await page.locator('[data-control-kind="add-outlier"]').fill("100");
  await expect(page.getByText("現在は100を追加しています。")).toBeVisible();
  await expect(meanCard).toHaveAttribute("data-changed", "true");
  await expect(meanCard).toHaveCSS("animation-name", "metric-change-highlight");
  await expect(meanCard.locator("strong")).not.toHaveText(initialMean ?? "");
  await expect(meanCard).toContainText("↑");
  const explanation = page.locator("details.explanation-panel");
  await expect(explanation).toHaveAttribute("open", "");
  await explanation.locator("summary").click();
  await expect(explanation).not.toHaveAttribute("open", "");

  await page.getByRole("button", { name: "初期状態へ戻す" }).click();
  await expect(page.getByText("外れ値を追加していません。")).toBeVisible();
  await expect(page.locator('[data-changed="true"]')).toHaveCount(0);

  expect(
    externalRequests,
    `外部通信を検出しました:\n${externalRequests.join("\n")}`,
  ).toEqual([]);
  expect(
    browserErrors,
    `ブラウザーエラーを検出しました:\n${browserErrors.join("\n")}`,
  ).toEqual([]);
});

test("動きを減らす設定では強調アニメーションを止め、増減表示は残す", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");

  const meanCard = page.locator('[data-metric-id="mean"]');
  await page.locator('[data-control-kind="add-outlier"]').fill("100");
  await expect(meanCard).toHaveAttribute("data-changed", "true");
  await expect(meanCard).toHaveCSS("animation-name", "none");
  await expect(meanCard).toContainText("↑");
});

test("数式表示レベルをブラウザー再起動後に IndexedDB から復元する", async ({
  browserName,
}, testInfo) => {
  test.skip(
    browserName !== "chromium",
    "永続プロファイル起動は chromium 系のみ対応",
  );
  const userDataDir = testInfo.outputPath("persistent-profile");
  const channel = testInfo.project.use.channel;
  test.skip(
    typeof channel !== "string",
    "永続化 E2E には Chrome / Edge channel が必要",
  );
  if (typeof channel !== "string") {
    return;
  }
  const externalRequests: string[] = [];
  const launch = async () => {
    const context = await chromium.launchPersistentContext(userDataDir, {
      baseURL: localOrigin,
      channel,
      serviceWorkers: "block",
    });
    await context.route("**/*", async (route) => {
      if (new URL(route.request().url()).origin !== localOrigin) {
        externalRequests.push(route.request().url());
        await route.abort("blockedbyclient");
        return;
      }
      await route.continue();
    });
    return context;
  };

  let context = await launch();
  try {
    const page = context.pages()[0] ?? (await context.newPage());
    await page.goto("/");
    const formulaLevel = page.locator("#formula-level");
    await expect(formulaLevel).toBeEnabled();
    await formulaLevel.selectOption("practical");
    await expect(
      page.getByText("設定をこの端末に保存しました。"),
    ).toBeVisible();
  } finally {
    await context.close();
  }

  context = await launch();
  try {
    const page = context.pages()[0] ?? (await context.newPage());
    await page.goto("/");
    await expect(page.locator("#formula-level")).toHaveValue("practical");
  } finally {
    await context.close();
  }
  expect(
    externalRequests,
    `外部通信を検出しました:\n${externalRequests.join("\n")}`,
  ).toEqual([]);
});
