import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { App } from "./App";

(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean })
  .IS_REACT_ACT_ENVIRONMENT = true;

function setRangeValue(input: HTMLInputElement, value: string): void {
  const valueSetter = Object.getOwnPropertyDescriptor(
    HTMLInputElement.prototype,
    "value",
  )?.set;
  valueSetter?.call(input, value);
  input.dispatchEvent(new Event("input", { bubbles: true }));
}

describe("平均と中央値 Lesson Runtime", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(async () => {
    container = document.createElement("div");
    document.body.append(container);
    root = createRoot(container);
    await act(async () => {
      root.render(<App />);
    });
  });

  afterEach(async () => {
    await act(async () => {
      root.unmount();
    });
    container.remove();
  });

  it("教材をスキーマ経由で表示し、4段階の数式レベルと版情報を示す", () => {
    expect(container.querySelector("h1")?.textContent).toBe("平均と中央値");
    const formulaSelect = container.querySelector<HTMLSelectElement>(
      "#formula-level",
    );
    expect(formulaSelect?.options).toHaveLength(4);
    expect(container.textContent).toContain("計算エンジン");
  });

  it("数式レベルを変更すると MethodEntry の表示内容を切り替える", async () => {
    const formulaSelect = container.querySelector<HTMLSelectElement>(
      "#formula-level",
    );
    expect(formulaSelect).not.toBeNull();

    await act(async () => {
      if (!formulaSelect) return;
      formulaSelect.value = "practical";
      formulaSelect.dispatchEvent(new Event("change", { bubbles: true }));
    });

    expect(container.querySelector(".formula-preview")?.textContent).toContain(
      "x̄ = Σx / n",
    );
  });

  it("外れ値のドラッグ操作で指標を更新し、色以外でも増減を示す", async () => {
    const slider = container.querySelector<HTMLInputElement>("#outlier-value");
    expect(slider).not.toBeNull();

    await act(async () => {
      if (!slider) return;
      setRangeValue(slider, "100");
      await Promise.resolve();
    });

    const changedCards = container.querySelectorAll(
      '[data-changed="true"]',
    );
    expect(changedCards.length).toBeGreaterThan(0);
    expect(container.textContent).toMatch(/↑ 増加/u);
    expect(container.querySelector('[role="status"]')?.textContent).toBeTruthy();
  });

  it("初期状態へ戻すと追加した外れ値と予想をリセットする", async () => {
    const slider = container.querySelector<HTMLInputElement>("#outlier-value");
    const prediction = container.querySelector<HTMLInputElement>(
      'input[name="prediction"]',
    );
    await act(async () => {
      if (slider) {
        setRangeValue(slider, "95");
      }
      prediction?.click();
      await Promise.resolve();
    });

    const resetButton = Array.from(container.querySelectorAll("button")).find(
      (button) => button.textContent?.includes("初期状態へ戻す"),
    );
    await act(async () => {
      resetButton?.click();
    });

    expect(container.textContent).toContain("外れ値を追加していません");
    expect(container.querySelectorAll('[data-changed="true"]')).toHaveLength(0);
    expect(prediction?.checked).toBe(false);
  });
});
