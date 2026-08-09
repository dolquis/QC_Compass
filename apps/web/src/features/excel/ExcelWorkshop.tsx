import { evaluateExcelSemanticCase, type ExcelSemanticCase } from "@qc-compass/analysis-core";
import {
  formatBehaviorFormula,
  selectExcelMethod,
  selectableExcelReleases,
  type ExcelBehaviorResult,
  type ExcelCellValue,
  type ExcelGuideEntry,
  type ExcelRelease,
} from "@qc-compass/content-schema";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { excelGuides } from "../../excel-content";
import {
  browserExcelReleaseSettingsStorage,
  SETTINGS_STORAGE_ERROR_CODE,
  type ExcelReleaseSettingsStorage,
} from "../../persistence/settingsStore";
import "./excel-workshop.css";

const releaseLabels: Readonly<Record<ExcelRelease, string>> = {
  "excel-2016": "Excel 2016",
  "excel-2019": "Excel 2019",
  "excel-2021": "Excel 2021",
  "excel-2024": "Excel 2024",
  "microsoft-365": "Microsoft 365",
};

const cellKindLabels: Readonly<Record<ExcelCellValue["kind"], string>> = {
  number: "数値",
  text: "文字列",
  "text-number": "文字列数値",
  blank: "空欄",
  "empty-string-formula": "空文字の数式",
  space: "スペース",
  error: "エラー",
};

function changeCellKind(
  current: ExcelCellValue,
  kind: ExcelCellValue["kind"],
): ExcelCellValue {
  if (current.kind === kind) return current;
  switch (kind) {
    case "number":
      return { kind, value: 0 };
    case "text":
      return { kind, value: "文字" };
    case "text-number":
      return { kind, value: "0" };
    case "space":
      return { kind, value: " " };
    case "error":
      return { kind, value: "#N/A" };
    case "blank":
    case "empty-string-formula":
      return { kind };
  }
}

function resultLabel(result: ExcelBehaviorResult): string {
  if (result.kind === "boolean") return result.value ? "TRUE" : "FALSE";
  return String(result.value);
}

function cellsAreEqual(
  left: readonly ExcelCellValue[],
  right: readonly ExcelCellValue[],
): boolean {
  return left.length === right.length && left.every((cell, index) => {
    const other = right[index];
    if (!other || cell.kind !== other.kind) return false;
    if (!("value" in cell) || !("value" in other)) {
      return !("value" in cell) && !("value" in other);
    }
    return Object.is(cell.value, other.value);
  });
}

function isValidNumberDraft(value: string): boolean {
  return value.trim() !== "" && Number.isFinite(Number(value));
}

function keyStrokeLabel(
  stroke: { modifiers: readonly string[]; key: string },
): string {
  return [...stroke.modifiers.map((key) => key.toUpperCase()), stroke.key].join(" + ");
}

export interface ExcelWorkshopProps {
  guides?: readonly ExcelGuideEntry[];
  settingsStorage?: ExcelReleaseSettingsStorage;
}

export function ExcelWorkshop({
  guides = excelGuides,
  settingsStorage = browserExcelReleaseSettingsStorage,
}: ExcelWorkshopProps) {
  const releases = useMemo(() => selectableExcelReleases(guides), [guides]);
  const [release, setRelease] = useState<ExcelRelease>(
    releases[0] ?? "excel-2016",
  );
  const [selectedId, setSelectedId] = useState(
    guides.find(({ id }) => id === "excel:count-family")?.id ?? guides[0]?.id ?? "",
  );
  const [query, setQuery] = useState("");
  const [settingsStatus, setSettingsStatus] = useState<
    "loading" | "ready" | "saved" | "unavailable"
  >("loading");
  const [copyStatus, setCopyStatus] = useState("");
  const hydrated = useRef(false);
  const settingsUnavailable = useRef(false);
  const userSelectedRelease = useRef<ExcelRelease | null>(null);

  const selectedGuide = useMemo(
    () => guides.find(({ id }) => id === selectedId) ?? guides[0],
    [guides, selectedId],
  );
  const [cells, setCells] = useState<ExcelCellValue[]>(() => {
    const initialGuide = guides.find(({ id }) => id === selectedId) ?? guides[0];
    const initialRange =
      initialGuide?.id === "excel:count-family"
        ? initialGuide.behaviors[0]?.range
        : undefined;
    return initialRange ? structuredClone(initialRange) : [];
  });
  const [numericDrafts, setNumericDrafts] = useState<Record<number, string>>(
    () => cells.reduce<Record<number, string>>((drafts, cell, index) => {
      if (cell.kind === "number") drafts[index] = String(cell.value);
      return drafts;
    }, {}),
  );

  const persistRelease = useCallback(async (nextRelease: ExcelRelease): Promise<void> => {
    if (settingsUnavailable.current) return;
    setSettingsStatus("ready");
    try {
      await settingsStorage.save(nextRelease);
      setSettingsStatus("saved");
    } catch {
      settingsUnavailable.current = true;
      setSettingsStatus("unavailable");
    }
  }, [settingsStorage]);

  useEffect(() => {
    let active = true;
    void settingsStorage.load().then(
      (storedRelease) => {
        if (!active) return;
        hydrated.current = true;
        const pendingRelease = userSelectedRelease.current;
        if (pendingRelease) {
          void persistRelease(pendingRelease);
          return;
        }
        if (releases.includes(storedRelease)) setRelease(storedRelease);
        setSettingsStatus("ready");
      },
      () => {
        if (!active) return;
        hydrated.current = true;
        settingsUnavailable.current = true;
        setSettingsStatus("unavailable");
      },
    );
    return () => {
      active = false;
    };
  }, [persistRelease, releases, settingsStorage]);

  const filteredGuides = useMemo(() => {
    const normalized = query.normalize("NFKC").toLowerCase().trim();
    if (!normalized) return guides;
    return guides.filter((guide) =>
      [guide.name, guide.subtitle, ...guide.aliases, ...guide.purposes]
        .join(" ")
        .normalize("NFKC")
        .toLowerCase()
        .includes(normalized),
    );
  }, [guides, query]);

  if (!selectedGuide) return null;
  const selection = selectExcelMethod(selectedGuide.support, release);
  const method = selection.method;
  const dynamicBehaviors = selectedGuide.behaviors.map((behavior) => ({
    ...behavior,
    range:
      selectedGuide.id === "excel:count-family" && cells.length > 0
        ? cells
        : behavior.range,
  }));
  const semanticCases: ExcelSemanticCase[] = dynamicBehaviors.map(
    ({ id, call, range }) => ({ id, call, range }),
  );
  const hasInvalidNumericDraft = cells.some(
    (cell, index) =>
      cell.kind === "number" &&
      !isValidNumberDraft(numericDrafts[index] ?? String(cell.value)),
  );
  const initialBehaviorRange = selectedGuide.behaviors[0]?.range ?? [];
  const isDefaultRange =
    !hasInvalidNumericDraft && cellsAreEqual(cells, initialBehaviorRange);

  function selectRelease(nextRelease: ExcelRelease): void {
    userSelectedRelease.current = nextRelease;
    setRelease(nextRelease);
    if (hydrated.current) void persistRelease(nextRelease);
  }

  function selectCellKind(index: number, kind: ExcelCellValue["kind"]): void {
    setCells((current) =>
      current.map((item, itemIndex) =>
        itemIndex === index ? changeCellKind(item, kind) : item,
      ),
    );
    setNumericDrafts((current) => {
      const next = { ...current };
      if (kind === "number") next[index] = "0";
      else delete next[index];
      return next;
    });
  }

  function editCellValue(index: number, value: string): void {
    const currentCell = cells[index];
    if (currentCell?.kind === "number") {
      setNumericDrafts((current) => ({ ...current, [index]: value }));
      if (!isValidNumberDraft(value)) return;
    }
    setCells((current) => current.map((item, itemIndex) => {
      if (itemIndex !== index || !("value" in item) || item.kind === "error") return item;
      return item.kind === "number"
        ? { ...item, value: Number(value) }
        : { ...item, value };
    }));
  }

  async function copyFormula(text: string): Promise<void> {
    try {
      await navigator.clipboard.writeText(text);
      setCopyStatus(`${text} をコピーしました。`);
    } catch {
      setCopyStatus("クリップボードへコピーできませんでした。数式を選択してコピーしてください。");
    }
  }

  return (
    <main className="excel-workshop">
      <header className="excel-workshop__hero">
        <p className="eyebrow">Excel 工房</p>
        <h1>式と操作を、使っている版に合わせて確認する</h1>
        <p>手順と数式はコンテンツから読み込み、Excel の版に応じて表示方法を選びます。</p>
      </header>

      <section className="excel-workshop__controls" aria-label="Excel 工房の表示設定">
        <label>
          Excel の版
          <select value={release} onChange={(event) => selectRelease(event.target.value as ExcelRelease)}>
            {releases.map((value) => (
              <option value={value} key={value}>{releaseLabels[value]}</option>
            ))}
          </select>
        </label>
        <label>
          やりたいことを探す
          <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="例: 表示行だけコピー" />
        </label>
        <span className="excel-workshop__settings-status" role="status">
          {settingsStatus === "loading" && "保存済みの版を読み込んでいます。"}
          {settingsStatus === "saved" && "選択した版を保存しました。"}
          {settingsStatus === "unavailable" && `[${SETTINGS_STORAGE_ERROR_CODE}] 版の選択を保存できません。`}
        </span>
      </section>

      <div className="excel-workshop__layout">
        <nav className="excel-workshop__items" aria-label="Excel 工房の項目">
          {filteredGuides.map((guide) => (
            <button
              type="button"
              className={guide.id === selectedGuide.id ? "is-active" : ""}
              aria-current={guide.id === selectedGuide.id ? "page" : undefined}
              onClick={() => setSelectedId(guide.id)}
              key={guide.id}
            >
              <strong>{guide.name}</strong>
              <span>{guide.subtitle}</span>
            </button>
          ))}
          {filteredGuides.length === 0 && <p>該当する項目がありません。</p>}
        </nav>

        <article className="excel-workshop__detail">
          <p className="eyebrow">{selectedGuide.funTitle}</p>
          <h2>{selectedGuide.name}</h2>
          <p>{selectedGuide.summary}</p>
          <p className={`availability availability--${selection.availability}`}>
            {selection.availability === "available" && "この版で使える方法です。"}
            {selection.availability === "unverified" && "この版では未確認です。既定の方法を表示します。"}
            {selection.availability === "unavailable" && selection.noFallbackReason}
          </p>
          {selection.differenceNote && <p>代替方法: {selection.differenceNote}</p>}
          {selection.unverifiedCapabilities.length > 0 && (
            <p>未確認の機能: {selection.unverifiedCapabilities.join("、")}</p>
          )}

          {method?.formula && (
            <section className="excel-formula" aria-labelledby="excel-formula-heading">
              <h3 id="excel-formula-heading">数式</h3>
              <div className="excel-formula__copy-row">
                <code>{method.formula.text}</code>
                <button type="button" onClick={() => void copyFormula(method.formula?.copyText ?? method.formula?.text ?? "")}>数式をコピー</button>
              </div>
              <ul className="excel-formula__arguments">
                {method.formula.arguments.map((argument) => (
                  <li className={`argument-token argument-token--${argument.colorToken}`} key={argument.id}>
                    <strong>{argument.role}</strong>
                    <code>{argument.match}</code>
                    <span>{argument.description}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {method?.procedures.map((procedure) => (
            <section className="excel-procedure" key={procedure.id}>
              <h3>{procedure.label}</h3>
              <ol>
                {procedure.steps.map((step, index) => (
                  <li key={`${procedure.id}-${index}`}>
                    <span>{step.text}</span>
                    {step.keys?.map((stroke, keyIndex) => <kbd key={keyIndex}>{keyStrokeLabel(stroke)}</kbd>)}
                    {step.uiPath && <span className="ui-path">{step.uiPath.labels.join(" → ")}</span>}
                  </li>
                ))}
              </ol>
            </section>
          ))}

          {selectedGuide.id === "excel:count-family" && (
            <section className="count-lab" aria-labelledby="count-lab-heading">
              <h3 id="count-lab-heading">セルを変えて結果を比べる</h3>
              <div className="count-lab__table-wrap">
                <table>
                  <thead><tr><th>セル</th><th>種類</th><th>値</th></tr></thead>
                  <tbody>
                    {cells.map((cell, index) => (
                      <tr key={index}>
                        <th scope="row">A{index + 1}</th>
                        <td>
                          <select
                            aria-label={`A${index + 1} の種類`}
                            value={cell.kind}
                            onChange={(event) => selectCellKind(index, event.target.value as ExcelCellValue["kind"])}
                          >
                            {Object.entries(cellKindLabels).map(([kind, label]) => <option value={kind} key={kind}>{label}</option>)}
                          </select>
                        </td>
                        <td>
                          {"value" in cell && cell.kind !== "error" ? (
                            <>
                              <input
                                aria-label={`A${index + 1} の値`}
                                aria-invalid={cell.kind === "number" && !isValidNumberDraft(numericDrafts[index] ?? String(cell.value))}
                                aria-describedby={cell.kind === "number" && !isValidNumberDraft(numericDrafts[index] ?? String(cell.value)) ? `cell-${index}-number-error` : undefined}
                                value={cell.kind === "number" ? numericDrafts[index] ?? String(cell.value) : cell.value}
                                onChange={(event) => editCellValue(index, event.target.value)}
                              />
                              {cell.kind === "number" && !isValidNumberDraft(numericDrafts[index] ?? String(cell.value)) && (
                                <span id={`cell-${index}-number-error`} className="count-lab__input-error">
                                  数値として解釈できる値を入力してください。
                                </span>
                              )}
                            </>
                          ) : cell.kind === "empty-string-formula" ? "=\"\"" : cell.kind === "blank" ? "（未入力）" : cell.value}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="count-lab__results">
                {hasInvalidNumericDraft && (
                  <p role="alert">入力を修正すると、現在のセルから結果を再計算します。</p>
                )}
                {!hasInvalidNumericDraft && !isDefaultRange && (
                  <p>初期データから変更しているため、現在のセルから再計算した結果だけを表示しています。</p>
                )}
                {!hasInvalidNumericDraft && dynamicBehaviors.map((behavior, index) => {
                  const formula = formatBehaviorFormula(behavior, dynamicBehaviors);
                  const result = evaluateExcelSemanticCase(semanticCases[index]!, semanticCases);
                  return (
                    <article key={behavior.id}>
                      <div><code>{formula}</code><button type="button" onClick={() => void copyFormula(formula)}>コピー</button></div>
                      <strong>結果: {resultLabel(result)}</strong>
                      {isDefaultRange && <p>{behavior.reading}</p>}
                    </article>
                  );
                })}
              </div>
            </section>
          )}

          <aside className="excel-workshop__caveats">
            <h3>確認ポイント</h3>
            <ul>{selectedGuide.caveats.map((caveat) => <li key={caveat}>{caveat}</li>)}</ul>
          </aside>
          <p className="visually-hidden" role="status">{copyStatus}</p>
        </article>
      </div>
    </main>
  );
}
