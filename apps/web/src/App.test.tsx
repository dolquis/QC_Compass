import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { App } from "./App";
import {
  DEFAULT_FORMULA_LEVEL,
  type FormulaLevel,
  type FormulaLevelSettingsStorage,
} from "./persistence/settingsStore";
import {
  meanMedianLesson,
  meanMedianLessonSections,
  meanMedianMethods,
} from "./lesson-content";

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
  let savedFormulaLevel: FormulaLevel;
  let settingsStorage: FormulaLevelSettingsStorage;

  beforeEach(async () => {
    savedFormulaLevel = DEFAULT_FORMULA_LEVEL;
    settingsStorage = {
      load: vi.fn(async () => savedFormulaLevel),
      save: vi.fn(async (formulaLevel) => {
        savedFormulaLevel = formulaLevel;
      }),
    };
    container = document.createElement("div");
    document.body.append(container);
    root = createRoot(container);
    await act(async () => {
      root.render(<App settingsStorage={settingsStorage} />);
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
    expect(settingsStorage.save).toHaveBeenCalledWith("practical");
    expect(container.textContent).toContain("設定をこの端末に保存しました。");
  });

  it("保存した数式レベルを再マウント時に復元する", async () => {
    const formulaSelect = container.querySelector<HTMLSelectElement>(
      "#formula-level",
    );
    await act(async () => {
      if (!formulaSelect) return;
      formulaSelect.value = "detailed";
      formulaSelect.dispatchEvent(new Event("change", { bubbles: true }));
    });

    await act(async () => {
      root.unmount();
    });
    root = createRoot(container);
    await act(async () => {
      root.render(<App settingsStorage={settingsStorage} />);
    });

    expect(
      container.querySelector<HTMLSelectElement>("#formula-level")?.value,
    ).toBe("detailed");
  });

  it("IndexedDB を利用できない場合も教材を継続しエラーコードを示す", async () => {
    const unavailableStorage: FormulaLevelSettingsStorage = {
      load: vi.fn(async () => {
        throw new Error("IndexedDB unavailable");
      }),
      save: vi.fn(async () => undefined),
    };
    await act(async () => {
      root.unmount();
    });
    root = createRoot(container);
    await act(async () => {
      root.render(<App settingsStorage={unavailableStorage} />);
    });

    const formulaSelect = container.querySelector<HTMLSelectElement>(
      "#formula-level",
    );
    expect(formulaSelect?.disabled).toBe(false);
    expect(container.textContent).toContain("STORE-IDB-001");
    expect(container.querySelector("h1")?.textContent).toBe("平均と中央値");
  });

  it("設定の読み込み中も操作でき、後から返った値で利用者の選択を戻さない", async () => {
    let resolveLoad: ((formulaLevel: FormulaLevel) => void) | undefined;
    const pendingStorage: FormulaLevelSettingsStorage = {
      load: vi.fn(
        () =>
          new Promise<FormulaLevel>((resolve) => {
            resolveLoad = resolve;
          }),
      ),
      save: vi.fn(async () => undefined),
    };
    await act(async () => {
      root.unmount();
    });
    root = createRoot(container);
    await act(async () => {
      root.render(<App settingsStorage={pendingStorage} />);
    });

    const formulaSelect = container.querySelector<HTMLSelectElement>(
      "#formula-level",
    );
    expect(formulaSelect?.disabled).toBe(false);
    await act(async () => {
      if (!formulaSelect) return;
      formulaSelect.value = "practical";
      formulaSelect.dispatchEvent(new Event("change", { bubbles: true }));
    });
    await act(async () => {
      resolveLoad?.("detailed");
      await Promise.resolve();
    });

    expect(formulaSelect?.value).toBe("practical");
    expect(pendingStorage.save).toHaveBeenCalledWith("practical");
  });

  it("設定の保存に失敗しても選択内容を表示しエラーコードを示す", async () => {
    const failingStorage: FormulaLevelSettingsStorage = {
      load: vi.fn(async () => DEFAULT_FORMULA_LEVEL),
      save: vi.fn(async () => {
        throw new Error("write failed");
      }),
    };
    await act(async () => {
      root.unmount();
    });
    root = createRoot(container);
    await act(async () => {
      root.render(<App settingsStorage={failingStorage} />);
    });

    const formulaSelect = container.querySelector<HTMLSelectElement>(
      "#formula-level",
    );
    await act(async () => {
      if (!formulaSelect) return;
      formulaSelect.value = "practical";
      formulaSelect.dispatchEvent(new Event("change", { bubbles: true }));
    });

    expect(formulaSelect?.value).toBe("practical");
    expect(container.textContent).toContain("STORE-IDB-001");
  });

  it("外れ値のドラッグ操作で指標を更新し、色以外でも増減を示す", async () => {
    const slider = container.querySelector<HTMLInputElement>(
      '[data-control-kind="add-outlier"]',
    );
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

    const deleteButton = Array.from(container.querySelectorAll("button")).find(
      (button) => button.textContent?.includes("追加した外れ値を削除"),
    );
    await act(async () => {
      deleteButton?.click();
      await Promise.resolve();
    });

    expect(container.textContent).toContain("外れ値を追加していません");
    expect(container.querySelectorAll('[data-changed="true"]')).toHaveLength(0);
  });

  it("宣言された教材ブロックを固定順で表示し、種明かしを操作後に開く", async () => {
    const headings = Array.from(
      container.querySelectorAll("main h1, main h2, main summary"),
      (element) => element.textContent?.trim(),
    );
    expect(headings).toEqual([
      "平均と中央値",
      "現場の相談",
      "まず予想する",
      "触ってみる",
      "数字の実況",
      "事件を起こす",
      "07種明かし",
      "指標カルテ",
      "相棒と代替",
      "Excelで再現する",
      "現場へ持ち帰る",
    ]);
    expect(
      Array.from(
        container.querySelectorAll(".step-number"),
        (element) => element.textContent,
      ),
    ).toEqual(["01", "02", "03", "04", "05", "06", "07", "08", "09", "10", "11"]);
    const details = container.querySelector<HTMLDetailsElement>(
      ".explanation-panel",
    );
    expect(details?.open).toBe(false);

    const slider = container.querySelector<HTMLInputElement>(
      '[data-control-kind="add-outlier"]',
    );
    await act(async () => {
      if (slider) setRangeValue(slider, "90");
      await Promise.resolve();
    });

    expect(details?.open).toBe(true);
    details?.removeAttribute("open");
    expect(details?.open).toBe(false);
  });

  it("初期状態へ戻すと追加した外れ値と予想をリセットする", async () => {
    const slider = container.querySelector<HTMLInputElement>(
      '[data-control-kind="add-outlier"]',
    );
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

  it("教材由来の識別子はdata属性へ置き、複数表示でもDOM idを重複させない", async () => {
    await act(async () => {
      root.unmount();
    });
    root = createRoot(container);
    await act(async () => {
      root.render(
        <>
          <App settingsStorage={settingsStorage} />
          <App settingsStorage={settingsStorage} />
        </>,
      );
    });

    const controls = Array.from(
      container.querySelectorAll<HTMLInputElement>(
        '[data-control-kind="add-outlier"]',
      ),
    );
    const ids = controls.map((control) => control.id);
    expect(ids).toHaveLength(2);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).not.toContain("outlier-value");
    for (const control of controls) {
      expect(
        container.querySelector(`label[for="${control.id}"]`),
      ).not.toBeNull();
    }
  });

  it("1指標がnullでも他の指標・警告・観察文を表示し続ける", async () => {
    const lesson = structuredClone(meanMedianLesson);
    lesson.simulation.controls.push({
      kind: "sample-size",
      id: "sample-size",
      label: "標本数",
      min: 1,
      max: 2,
      step: 1,
    });
    lesson.observations.unshift({
      id: "small-sample",
      when: { kind: "control-used", controlId: "sample-size" },
      message: {
        lead: "標本数を小さくしました。",
        why: "値が1件では標本標準偏差を計算できません。",
        checkNext: "計算できる指標と警告を確認してください。",
      },
      humorLevel: 1,
    });

    await act(async () => {
      root.unmount();
    });
    root = createRoot(container);
    await act(async () => {
      root.render(
        <App
          lesson={lesson}
          methods={meanMedianMethods}
          sections={meanMedianLessonSections}
          initialValues={[1, 2]}
          settingsStorage={settingsStorage}
        />,
      );
    });

    const sampleSize = container.querySelector<HTMLInputElement>(
      '[data-control-id="sample-size"]',
    );
    await act(async () => {
      if (sampleSize) setRangeValue(sampleSize, "1");
      await Promise.resolve();
    });

    expect(
      container.querySelector('[data-metric-id="mean"] strong')?.textContent,
    ).toBe("1.0");
    expect(
      container.querySelector(
        '[data-metric-id="sample-stddev"] strong',
      )?.textContent,
    ).toBe("計算できません");
    expect(container.querySelector(".metric-warning")?.textContent).toContain(
      "必要な自由度が不足",
    );
    expect(container.textContent).toContain("標本数を小さくしました。");
  });
});
