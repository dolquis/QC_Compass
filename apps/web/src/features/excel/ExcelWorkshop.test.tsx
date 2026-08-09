import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { ExcelReleaseSettingsStorage } from "../../persistence/settingsStore";
import { ExcelWorkshop } from "./ExcelWorkshop";

(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean })
  .IS_REACT_ACT_ENVIRONMENT = true;

function setInputValue(input: HTMLInputElement, value: string): void {
  const setter = Object.getOwnPropertyDescriptor(
    HTMLInputElement.prototype,
    "value",
  )?.set;
  setter?.call(input, value);
  input.dispatchEvent(new Event("input", { bubbles: true }));
}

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

  it("settings読込中の版選択を優先して保存する", async () => {
    await act(async () => root.unmount());
    let resolveLoad: ((release: "excel-2016") => void) | undefined;
    const deferredStorage: ExcelReleaseSettingsStorage = {
      load: vi.fn(() => new Promise<"excel-2016">((resolve) => {
        resolveLoad = resolve;
      })),
      save: vi.fn(async () => undefined),
    };
    root = createRoot(container);
    await act(async () => {
      root.render(<ExcelWorkshop settingsStorage={deferredStorage} />);
    });
    const releaseSelect = container.querySelector<HTMLSelectElement>(
      ".excel-workshop__controls select",
    );

    await act(async () => {
      if (!releaseSelect) return;
      releaseSelect.value = "excel-2024";
      releaseSelect.dispatchEvent(new Event("change", { bubbles: true }));
    });
    await act(async () => resolveLoad?.("excel-2016"));

    expect(releaseSelect?.value).toBe("excel-2024");
    expect(deferredStorage.save).toHaveBeenCalledTimes(1);
    expect(deferredStorage.save).toHaveBeenCalledWith("excel-2024");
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
    expect(container.textContent).not.toContain(
      "範囲参照では、文字列として入った数値は数えません。",
    );
    expect(container.textContent).toContain(
      "初期データから変更しているため、現在のセルから再計算した結果だけを表示しています。",
    );
  });

  it("数値の入力途中は文字列を保持し、評価しない", async () => {
    const numberInput = container.querySelector<HTMLInputElement>(
      '.count-lab input[aria-label="A1 の値"]',
    );

    await act(async () => {
      if (numberInput) setInputValue(numberInput, "-");
    });

    expect(numberInput?.value).toBe("-");
    expect(numberInput?.getAttribute("aria-invalid")).toBe("true");
    expect(container.textContent).toContain("数値として解釈できる値を入力してください。");
    expect(container.textContent).toContain("入力を修正すると、現在のセルから結果を再計算します。");
    expect(container.textContent).not.toContain("NaN");
    expect(container.textContent).not.toContain("結果:");
  });

  it("末尾小数点を保持し、有効な小数で再計算する", async () => {
    const numberInput = container.querySelector<HTMLInputElement>(
      '.count-lab input[aria-label="A1 の値"]',
    );

    await act(async () => {
      if (numberInput) setInputValue(numberInput, "1.");
    });
    expect(numberInput?.value).toBe("1.");

    await act(async () => {
      if (numberInput) setInputValue(numberInput, "1.5");
    });
    const sumArticle = Array.from(
      container.querySelectorAll<HTMLElement>(".count-lab__results article"),
    ).find((article) => article.textContent?.includes("=SUM(A1:A7)"));
    expect(numberInput?.value).toBe("1.5");
    expect(sumArticle?.textContent).toContain("結果: 21.5");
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
