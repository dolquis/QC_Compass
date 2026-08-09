import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { ExcelReleaseSettingsStorage } from "../../persistence/settingsStore";
import { ExcelWorkshop } from "./ExcelWorkshop";

(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean })
  .IS_REACT_ACT_ENVIRONMENT = true;

describe("ExcelWorkshop", () => {
  let container: HTMLDivElement;
  let root: Root;
  let settingsStorage: ExcelReleaseSettingsStorage;
  const writeText = vi.fn(async () => undefined);

  beforeEach(async () => {
    settingsStorage = {
      load: vi.fn(async () => "excel-2016" as const),
      save: vi.fn(async () => undefined),
    };
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText },
    });
    container = document.createElement("div");
    document.body.append(container);
    root = createRoot(container);
    await act(async () => {
      root.render(<ExcelWorkshop settingsStorage={settingsStorage} />);
    });
  });

  afterEach(async () => {
    await act(async () => root.unmount());
    container.remove();
    writeText.mockClear();
  });

  it("5版を切り替え、選択をsettingsへ保存する", async () => {
    const releaseSelect = container.querySelector<HTMLSelectElement>(
      ".excel-workshop__controls select",
    );
    expect(releaseSelect?.options).toHaveLength(5);

    await act(async () => {
      if (!releaseSelect) return;
      releaseSelect.value = "excel-2024";
      releaseSelect.dispatchEvent(new Event("change", { bubbles: true }));
    });

    expect(settingsStorage.save).toHaveBeenCalledWith("excel-2024");
  });

  it("COUNT系のセル種類を変えると構造化評価結果が更新される", async () => {
    expect(container.textContent).toContain("=COUNT(A1:A7)");
    expect(container.textContent).toContain("結果: 2");
    const kindSelect = Array.from(
      container.querySelectorAll<HTMLSelectElement>(".count-lab tbody select"),
    )[2];

    await act(async () => {
      if (!kindSelect) return;
      kindSelect.value = "number";
      kindSelect.dispatchEvent(new Event("change", { bubbles: true }));
    });

    const countArticle = Array.from(
      container.querySelectorAll<HTMLElement>(".count-lab__results article"),
    ).find((article) => article.textContent?.includes("=COUNT(A1:A7)"));
    expect(countArticle?.textContent).toContain("結果: 3");
  });

  it("生成した数式をクリップボードへコピーする", async () => {
    const copyButton = Array.from(container.querySelectorAll("button")).find(
      (button) => button.textContent === "数式をコピー",
    );
    await act(async () => {
      copyButton?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });
    expect(writeText).toHaveBeenCalledWith("=COUNT(A1:A7)");
  });

  it("可視セルコピーのショートカットとリボン経路を表示する", async () => {
    const item = Array.from(
      container.querySelectorAll<HTMLButtonElement>(".excel-workshop__items button"),
    ).find((button) => button.textContent?.includes("可視セルのみのコピー"));
    await act(async () => {
      item?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });
    expect(container.textContent).toContain("ショートカット経路");
    expect(container.textContent).toContain("リボン経路");
    expect(container.textContent).toContain("ALT + ;");
  });
});
