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
import { useEffect, useMemo, useRef, useState } from "react";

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

  const selectedGuide = guides.find(({ id }) => id === selectedId) ?? guides[0];
  const initialCells =
    selectedGuide?.id === "excel:count-family"
      ? selectedGuide.behaviors[0]?.range
      : undefined;
  const [cells, setCells] = useState<ExcelCellValue[]>(() =>
    initialCells ? structuredClone(initialCells) : [],
  );

  useEffect(() => {
    let active = true;
    void settingsStorage.load().then(
      (storedRelease) => {
        if (!active) return;
        hydrated.current = true;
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
  }, [releases, settingsStorage]);

  useEffect(() => {
    if (!hydrated.current || settingsUnavailable.current) return;
    setSettingsStatus("ready");
    void settingsStorage.save(release).then(
      () => setSettingsStatus("saved"),
      () => {
        settingsUnavailable.current = true;
        setSettingsStatus("unavailable");
      },
    );
  }, [release, settingsStorage]);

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
          <select value={release} onChange={(event) => setRelease(event.target.value as ExcelRelease)}>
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
                            onChange={(event) => setCells((current) => current.map((item, itemIndex) => itemIndex === index ? changeCellKind(item, event.target.value as ExcelCellValue["kind"]) : item))}
                          >
                            {Object.entries(cellKindLabels).map(([kind, label]) => <option value={kind} key={kind}>{label}</option>)}
                          </select>
                        </td>
                        <td>
                          {"value" in cell && cell.kind !== "error" ? (
                            <input
                              aria-label={`A${index + 1} の値`}
                              value={cell.value}
                              onChange={(event) => setCells((current) => current.map((item, itemIndex) => {
                                if (itemIndex !== index || !("value" in item) || item.kind === "error") return item;
                                return item.kind === "number" ? { ...item, value: Number(event.target.value) } : { ...item, value: event.target.value };
                              }))}
                            />
                          ) : cell.kind === "empty-string-formula" ? "=\"\"" : cell.kind === "blank" ? "（未入力）" : cell.value}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="count-lab__results">
                {dynamicBehaviors.map((behavior, index) => {
                  const formula = formatBehaviorFormula(behavior, dynamicBehaviors);
                  const result = evaluateExcelSemanticCase(semanticCases[index]!, semanticCases);
                  return (
                    <article key={behavior.id}>
                      <div><code>{formula}</code><button type="button" onClick={() => void copyFormula(formula)}>コピー</button></div>
                      <strong>結果: {resultLabel(result)}</strong>
                      <p>{behavior.reading}</p>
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
