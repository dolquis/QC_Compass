import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import type {
  AnalysisResult,
  DescriptiveSummary,
} from "@qc-compass/analysis-core";
import type {
  InteractiveLesson,
  MethodEntry,
} from "@qc-compass/content-schema";

import {
  AnalysisCanceledError,
  createAnalysisClient,
} from "./analysis-client";
import {
  browserFormulaLevelSettingsStorage,
  DEFAULT_FORMULA_LEVEL,
  SETTINGS_STORAGE_ERROR_CODE,
  type FormulaLevel,
  type FormulaLevelSettingsStorage,
} from "./persistence/settingsStore";
import {
  lessonDatasetValues,
  type LessonBodySections,
  meanMedianLesson,
  meanMedianLessonSections,
  meanMedianMethods,
} from "./lesson-content";
import {
  createLessonSimulationState,
  deltaLabel,
  evaluateConclusionFlipEdges,
  lessonSimulationResult,
  lessonSimulationValues,
  lessonDefinition,
  metricMap,
  metricReadings,
  selectObservationMessages,
  type SimulationControlValue,
  usedSimulationControlIds,
} from "./lesson-runtime";
import { ExcelWorkshop } from "./features/excel/ExcelWorkshop";

const formulaLevels: ReadonlyArray<{
  value: FormulaLevel;
  label: string;
  description: string;
}> = [
  { value: "none", label: "数式なし", description: "ことばと図だけで確認します。" },
  { value: "diagram", label: "図解", description: "値の位置関係を中心に確認します。" },
  { value: "practical", label: "実務式", description: "Excelで使う形に近い式を確認します。" },
  { value: "detailed", label: "詳細", description: "定義と計算条件まで確認します。" },
];

const analysisClient = createAnalysisClient();
const organizationLabels = {
  "excel-police-qc": "Excel警察 QC課",
  "denominator-preservation": "分母保全機構",
  "outlier-committee": "外れ値管理委員会",
} as const;

export interface AppProps {
  lesson?: InteractiveLesson;
  methods?: readonly MethodEntry[];
  sections?: LessonBodySections;
  initialValues?: readonly number[];
  settingsStorage?: FormulaLevelSettingsStorage;
}

function PointPlot({
  values,
  highlightedIndexes,
  valueRange,
}: {
  values: readonly number[];
  highlightedIndexes: ReadonlySet<number>;
  valueRange: readonly [number, number];
}) {
  const [minimum, maximum] = valueRange;
  const span = maximum - minimum || 1;
  const summary = values.map((value) => value.toFixed(0)).join("、");
  return (
    <div
      className="point-plot"
      role="img"
      aria-label={`現在のデータは ${summary} です。`}
      data-testid="point-plot"
    >
      <div className="point-plot__track" aria-hidden="true" />
      {values.map((value, index) => (
        <span
          className={`point-plot__point ${
            highlightedIndexes.has(index)
              ? "point-plot__point--outlier"
              : ""
          }`}
          style={{
            left: `${Math.min(100, Math.max(0, ((value - minimum) / span) * 100))}%`,
          } as CSSProperties}
          key={`${index}-${value}`}
          aria-hidden="true"
        />
      ))}
      <span className="point-plot__label point-plot__label--start">
        {minimum}
      </span>
      <span className="point-plot__label point-plot__label--end">
        {maximum}
      </span>
    </div>
  );
}

export function App(props: AppProps = {}) {
  const lesson = props.lesson ?? meanMedianLesson;
  const [view, setView] = useState<"lesson" | "excel">("lesson");
  return (
    <>
      <nav className="app-switcher" aria-label="主要コンテンツ">
        <button type="button" aria-pressed={view === "lesson"} onClick={() => setView("lesson")}>
          直感ラボ
        </button>
        <button type="button" aria-pressed={view === "excel"} onClick={() => setView("excel")}>
          Excel 工房
        </button>
      </nav>
      {view === "lesson" ? (
        <LessonRuntime {...props} lesson={lesson} key={lesson.id} />
      ) : (
        <ExcelWorkshop />
      )}
    </>
  );
}

function LessonRuntime({
  lesson = meanMedianLesson,
  methods = meanMedianMethods,
  sections = meanMedianLessonSections,
  initialValues: providedInitialValues,
  settingsStorage = browserFormulaLevelSettingsStorage,
}: AppProps = {}) {
  const controlDomPrefix = useId();
  const initialValues = useMemo(
    () =>
      providedInitialValues
        ? [...providedInitialValues]
        : lessonDatasetValues(lesson),
    [lesson, providedInitialValues],
  );
  const initialSimulationState = useMemo(
    () => createLessonSimulationState(lesson, initialValues),
    [lesson, initialValues],
  );
  const baselineValues = useMemo(
    () =>
      lessonSimulationValues(
        lesson,
        initialValues,
        initialSimulationState,
      ),
    [initialSimulationState, initialValues, lesson],
  );
  const definition = useMemo(() => lessonDefinition(lesson), [lesson]);
  const [simulationState, setSimulationState] = useState(
    initialSimulationState,
  );
  const [prediction, setPrediction] = useState("");
  const [formulaLevel, setFormulaLevel] =
    useState<FormulaLevel>(DEFAULT_FORMULA_LEVEL);
  const [settingsStatus, setSettingsStatus] = useState<
    "loading" | "ready" | "saving" | "saved" | "unavailable"
  >("loading");
  const [baseline, setBaseline] =
    useState<AnalysisResult<DescriptiveSummary>>();
  const [current, setCurrent] =
    useState<AnalysisResult<DescriptiveSummary>>();
  const [analysisError, setAnalysisError] = useState("");
  const [flipNotices, setFlipNotices] = useState<string[]>([]);
  const latestJobs = useRef<string[]>([]);
  const flipState = useRef<ReadonlyMap<string, boolean>>(new Map());
  const explanation = useRef<HTMLDetailsElement>(null);
  const explanationWasOpened = useRef(false);
  const formulaLevelWasChanged = useRef(false);

  useEffect(() => {
    let active = true;
    void settingsStorage
      .load()
      .then((savedFormulaLevel) => {
        if (!active || formulaLevelWasChanged.current) return;
        setFormulaLevel(savedFormulaLevel);
        setSettingsStatus("ready");
      })
      .catch(() => {
        if (active && !formulaLevelWasChanged.current) {
          setSettingsStatus("unavailable");
        }
      });
    return () => {
      active = false;
    };
  }, [settingsStorage]);

  const simulationResult = useMemo(
    () => lessonSimulationResult(lesson, initialValues, simulationState),
    [initialValues, lesson, simulationState],
  );
  const values = simulationResult.values;
  const highlightedIndexes = simulationResult.outlierIndexes;
  const usedControlIds = useMemo(
    () =>
      usedSimulationControlIds(
        lesson,
        initialValues,
        simulationState,
      ),
    [initialValues, lesson, simulationState],
  );
  const hasInteracted = usedControlIds.size > 0;
  const outlierRange = lesson.simulation.controls.find(
    (control) => control.kind === "add-outlier",
  )?.valueRange;
  const plotRange: readonly [number, number] =
    outlierRange ??
    (values.length > 0
      ? [
          Math.floor(Math.min(...values)),
          Math.ceil(Math.max(...values)),
        ]
      : [0, 1]);

  useEffect(() => {
    latestJobs.current.forEach((jobId) => analysisClient.cancel(jobId));
    const baselineHandle = analysisClient.descriptive({
      input: baselineValues,
      missingPolicy: "reject",
      definition,
    });
    const currentHandle = analysisClient.descriptive({
      input: values,
      missingPolicy: "reject",
      definition,
    });
    latestJobs.current = [baselineHandle.jobId, currentHandle.jobId];
    let active = true;

    void Promise.all([baselineHandle.result, currentHandle.result])
      .then(([baselineResult, currentResult]) => {
        if (!active || latestJobs.current[1] !== currentHandle.jobId) return;
        setBaseline(baselineResult);
        setCurrent(currentResult);
      })
      .catch((error: unknown) => {
        if (!active || error instanceof AnalysisCanceledError) return;
        setAnalysisError(
          error instanceof Error ? error.message : "指標を計算できませんでした。",
        );
      });

    return () => {
      active = false;
      analysisClient.cancel(baselineHandle.jobId);
      analysisClient.cancel(currentHandle.jobId);
    };
  }, [baselineValues, definition, values]);

  useEffect(() => {
    if (
      !hasInteracted ||
      lesson.prediction.revealAfter !== "first-interaction" ||
      explanationWasOpened.current
    ) {
      return;
    }
    if (explanation.current) {
      explanation.current.open = true;
      explanationWasOpened.current = true;
    }
  }, [hasInteracted, lesson.prediction.revealAfter]);

  const metricState = useMemo(() => {
    try {
      return {
        baselineMetrics: baseline ? metricReadings(lesson, baseline) : [],
        currentMetrics: current ? metricReadings(lesson, current) : [],
        error: "",
      };
    } catch (error: unknown) {
      return {
        baselineMetrics: [],
        currentMetrics: [],
        error:
          error instanceof Error
            ? error.message
            : "指標を表示できませんでした。",
      };
    }
  }, [baseline, current, lesson]);
  const { baselineMetrics, currentMetrics } = metricState;
  const displayedAnalysisError = analysisError || metricState.error;
  const baselineById = metricMap(baselineMetrics);
  const currentById = metricMap(currentMetrics);
  const observationMessages = selectObservationMessages(lesson, {
    initialMetrics: baselineById,
    currentMetrics: currentById,
    usedControlIds,
  });
  useEffect(() => {
    if (baselineMetrics.length === 0 || currentMetrics.length === 0) return;
    const evaluation = evaluateConclusionFlipEdges(
      lesson,
      metricMap(baselineMetrics),
      metricMap(currentMetrics),
      flipState.current,
    );
    flipState.current = evaluation.activeByPitfall;
    if (evaluation.notices.length > 0) {
      setFlipNotices(evaluation.notices.map((notice) => notice.notice));
    }
  }, [baselineMetrics, currentMetrics, lesson]);
  const selectedPrediction = lesson.prediction.options.find(
    (option) => option.id === prediction,
  );
  const selectedFormulaLevel = formulaLevels.find(
    (level) => level.value === formulaLevel,
  );
  const displayedFormulas = methods.map((method) => {
    const formula = method.formulas[0];
    return {
      id: method.id,
      name: method.name,
      text: formula?.levels[formulaLevel] ?? formula?.levels.none ?? "",
    };
  });

  function updateControl(
    controlId: string,
    value: SimulationControlValue,
  ) {
    setSimulationState((current) => ({
      controls: { ...current.controls, [controlId]: value },
    }));
    setAnalysisError("");
  }

  function resetLesson() {
    setSimulationState(initialSimulationState);
    setPrediction("");
    setAnalysisError("");
    setFlipNotices([]);
    flipState.current = new Map();
    explanationWasOpened.current = false;
    if (explanation.current) explanation.current.open = false;
  }

  async function updateFormulaLevel(formulaLevel: FormulaLevel) {
    formulaLevelWasChanged.current = true;
    setFormulaLevel(formulaLevel);
    setSettingsStatus("saving");
    try {
      await settingsStorage.save(formulaLevel);
      setSettingsStatus("saved");
    } catch {
      setSettingsStatus("unavailable");
    }
  }

  return (
    <div className="app-shell" data-app="qc-compass">
      <header className="site-header">
        <a className="brand" href="#lesson">
          <span className="brand__mark" aria-hidden="true">QC</span>
          <span>
            <strong>QC Compass</strong>
            <small>数字の変化を、現場のことばへ</small>
          </span>
        </a>
        <nav aria-label="グローバルナビゲーション">
          <a href="#lesson" aria-current="page">直感ラボ</a>
          <a href="#metrics">指標</a>
          <a href="#about">情報</a>
        </nav>
      </header>

      <main id="lesson" className="lesson-layout">
        <section className="lesson-intro" aria-labelledby="lesson-title">
          <p className="step-number">01</p>
          <p className="eyebrow">直感ラボ · {lesson.estimatedMinutes}分</p>
          <p className="fun-title">{lesson.funTitle}</p>
          <h1 id="lesson-title">{lesson.name}</h1>
          <p className="lesson-subtitle">{lesson.subtitle}</p>
          <p className="lesson-question">{lesson.question}</p>
        </section>

        <section className="content-panel" aria-labelledby="consultation-title">
          <div className="section-heading">
            <p className="step-number">02</p>
            <div>
              <h2 id="consultation-title">現場の相談</h2>
              <p>{lesson.question}</p>
            </div>
          </div>
          {sections.consultation.map((paragraph) => (
            <p key={paragraph}>{paragraph}</p>
          ))}
        </section>

        <aside className="control-panel" aria-labelledby="controls-title">
          <div className="section-heading">
            <p className="step-number">03</p>
            <div>
              <h2 id="controls-title">まず予想する</h2>
              <p>{lesson.prediction.question}</p>
            </div>
          </div>
          <fieldset className="prediction-options">
            <legend className="visually-hidden">予想を選択</legend>
            {lesson.prediction.options.map((option) => (
              <label key={option.id}>
                <input
                  type="radio"
                  name="prediction"
                  value={option.id}
                  checked={prediction === option.id}
                  onChange={(event) => setPrediction(event.target.value)}
                />
                <span>{option.label}</span>
              </label>
            ))}
          </fieldset>

          <div className="control-divider" />

          <div className="section-heading">
            <p className="step-number">04</p>
            <div>
              <h2>触ってみる</h2>
              <p>教材に宣言された操作でデータを変え、指標を再計算します。</p>
            </div>
          </div>
          <div className="simulation-controls">
            {lesson.simulation.controls.map((control, controlIndex) => {
              const value = simulationState.controls[control.id];
              const inputId = `${controlDomPrefix}-control-${controlIndex}`;
              const helpId = `${inputId}-help`;
              switch (control.kind) {
                case "add-outlier": {
                  const displayedValue =
                    typeof value === "number"
                      ? value
                      : Math.round(
                          (control.valueRange[0] + control.valueRange[1]) / 2,
                        );
                  return (
                    <div className="simulation-control" key={control.id}>
                      <label className="range-control" htmlFor={inputId}>
                        <span>{control.label}</span>
                        <output htmlFor={inputId}>{displayedValue}</output>
                      </label>
                      <input
                        id={inputId}
                        type="range"
                        data-control-id={control.id}
                        data-control-kind={control.kind}
                        min={control.valueRange[0]}
                        max={control.valueRange[1]}
                        value={displayedValue}
                        onInput={(event) =>
                          updateControl(
                            control.id,
                            Number(event.currentTarget.value),
                          )
                        }
                        aria-describedby={helpId}
                      />
                      <p id={helpId} className="control-help">
                        現在は
                        {typeof value === "number"
                          ? `${value}を追加しています。`
                          : "外れ値を追加していません。"}
                      </p>
                      {typeof value === "number" ? (
                        <button
                          className="secondary-button"
                          type="button"
                          onClick={() => updateControl(control.id, null)}
                        >
                          追加した外れ値を削除
                        </button>
                      ) : null}
                    </div>
                  );
                }
                case "remove-point":
                case "shuffle-time-order":
                  return (
                    <label className="toggle-control" key={control.id}>
                      <input
                        id={inputId}
                        type="checkbox"
                        data-control-id={control.id}
                        data-control-kind={control.kind}
                        checked={value === true}
                        onChange={(event) =>
                          updateControl(control.id, event.currentTarget.checked)
                        }
                      />
                      <span>{control.label}</span>
                    </label>
                  );
                case "sample-size":
                  return (
                    <div className="simulation-control" key={control.id}>
                      <label className="range-control" htmlFor={inputId}>
                        <span>{control.label}</span>
                        <output htmlFor={inputId}>{String(value)}</output>
                      </label>
                      <input
                        id={inputId}
                        type="range"
                        data-control-id={control.id}
                        data-control-kind={control.kind}
                        min={control.min}
                        max={control.max}
                        step={control.step}
                        value={typeof value === "number" ? value : control.min}
                        onInput={(event) =>
                          updateControl(
                            control.id,
                            Number(event.currentTarget.value),
                          )
                        }
                      />
                    </div>
                  );
                case "distribution":
                  return (
                    <label
                      className="select-control simulation-control"
                      htmlFor={inputId}
                      key={control.id}
                    >
                      <span>{control.label}</span>
                      <select
                        id={inputId}
                        data-control-id={control.id}
                        data-control-kind={control.kind}
                        value={typeof value === "string" ? value : ""}
                        onChange={(event) =>
                          updateControl(
                            control.id,
                            event.currentTarget.value || null,
                          )
                        }
                      >
                        <option value="">元データ</option>
                        {control.options.map((option) => (
                          <option value={option} key={option}>
                            {option}
                          </option>
                        ))}
                      </select>
                    </label>
                  );
              }
            })}
          </div>
          <button className="reset-button" type="button" onClick={resetLesson}>
            初期状態へ戻す
          </button>
        </aside>

        <section
          className="visual-panel insight-panel"
          aria-labelledby="visual-title"
        >
          <div className="section-heading section-heading--wide">
            <p className="step-number">05</p>
            <div>
              <h2 id="visual-title">数字の実況</h2>
              <p>データ点、指標の増減、観察メッセージを順に確認します。</p>
            </div>
            <span className="sample-count">{values.length}点</span>
          </div>
          <PointPlot
            values={values}
            highlightedIndexes={highlightedIndexes}
            valueRange={plotRange}
          />
          <div className="dataset-row" aria-label="現在のデータ値">
            {values.map((value, index) => (
              <span
                className={
                  highlightedIndexes.has(index)
                    ? "dataset-value dataset-value--outlier"
                    : "dataset-value"
                }
                key={`${index}-${value}`}
              >
                {value}
              </span>
            ))}
          </div>

          <div
            id="metrics"
            className="metrics-panel"
            aria-labelledby="metrics-title"
          >
          <div className="section-heading">
            <div>
              <h3 id="metrics-title">指標の変化</h3>
              <p>色に加えて、矢印と増減量で変化を示します。</p>
            </div>
          </div>
          {displayedAnalysisError ? (
            <p className="error-message" role="alert">
              {displayedAnalysisError}
            </p>
          ) : currentMetrics.length === 0 ? (
            <p role="status">指標を計算しています。</p>
          ) : (
            <div className="metric-grid">
              {currentMetrics.map((metric) => {
                const baselineValue = baselineById.get(metric.id);
                const delta =
                  metric.value == null || baselineValue == null
                    ? null
                    : metric.value - baselineValue;
                const changed =
                  hasInteracted &&
                  metric.emphasizeOnChange &&
                  delta != null &&
                  Math.abs(delta) >= 10 ** -(metric.decimals + 1);
                return (
                  <article
                    className={`metric-card ${changed ? "metric-card--changed" : ""}`}
                    data-metric-id={metric.id}
                    data-changed={changed ? "true" : "false"}
                    key={`${metric.id}:${metric.value ?? "null"}`}
                  >
                    <p>{metric.label}</p>
                    <strong>
                      {metric.value == null
                        ? "計算できません"
                        : metric.value.toFixed(metric.decimals)}
                    </strong>
                    <span>
                      {delta == null
                        ? "増減は表示できません"
                        : `${changed ? (delta > 0 ? "↑ " : "↓ ") : "— "}${deltaLabel(delta, metric.decimals)}`}
                    </span>
                    {metric.warning ? (
                      <small className="metric-warning">
                        {metric.warning.what} {metric.warning.checkPoints[0]}
                      </small>
                    ) : null}
                  </article>
                );
              })}
            </div>
          )}
          </div>

          <div className="observation-panel" aria-labelledby="observation-title">
          <p className="eyebrow">観察されたこと</p>
          <h3 id="observation-title">観察メッセージ</h3>
          <div role="status" aria-live="polite" className="observation-list">
            {observationMessages.map((message) => (
              <article key={`${message.lead}-${message.checkNext}`}>
                <strong>{message.lead}</strong>
                <p>{message.why}</p>
                <p>
                  <span className="observation-label">次に確認：</span>
                  {message.checkNext}
                </p>
              </article>
            ))}
          </div>
          {hasInteracted && selectedPrediction ? (
            <p className="prediction-feedback">
              <strong>予想の振り返り：</strong>{selectedPrediction.feedback}
            </p>
          ) : null}
          <p className="caution-note">
            この変化だけで原因や良否は確定できません。元データ、測定条件、時間順も確認してください。
          </p>
          </div>
        </section>

        <section className="content-panel pitfall-panel" aria-labelledby="pitfall-title">
          <div className="section-heading">
            <p className="step-number">06</p>
            <div>
              <h2 id="pitfall-title">事件を起こす</h2>
              <p>操作で起こり得る誤判断と、確認すべき影響を示します。</p>
            </div>
          </div>
          {flipNotices.length > 0 ? (
            <div className="flip-notice" role="alert" aria-live="assertive">
              {flipNotices.map((notice) => (
                <p key={notice}>{notice}</p>
              ))}
            </div>
          ) : null}
          <div className="content-card-grid">
            {lesson.pitfalls.map((pitfall) => (
              <article key={pitfall.id}>
                <h3>{pitfall.label}</h3>
                {pitfall.warningLabel ? (
                  <strong className="warning-label">
                    {pitfall.warningLabel}
                  </strong>
                ) : null}
                <p>{pitfall.expectedEffect}</p>
                {pitfall.organization ? (
                  <small>{organizationLabels[pitfall.organization]}</small>
                ) : null}
              </article>
            ))}
          </div>
        </section>

        <details
          className="content-panel explanation-panel"
          ref={explanation}
        >
          <summary>
            <span className="step-number">07</span>
            種明かし
          </summary>
          {sections.explanation.map((paragraph) => (
            <p key={paragraph}>{paragraph}</p>
          ))}
        </details>

        <section className="content-panel" aria-labelledby="method-title">
          <div className="section-heading">
            <p className="step-number">08</p>
            <div>
              <h2 id="method-title">指標カルテ</h2>
              <p>弱点と対策を、参照する指標カルテから表示します。</p>
            </div>
          </div>
          <div className="content-card-grid">
            {methods
              .filter((method) => lesson.methodIds.includes(method.id))
              .map((method) => (
                <article key={method.id}>
                  <h3>{method.name}</h3>
                  <p>{method.summary}</p>
                  {method.risks.map((risk) => (
                    <div className="risk-note" key={risk.statement}>
                      <strong>弱点：</strong>
                      <span>{risk.statement}</span>
                      <strong>対策：</strong>
                      <span>{risk.mitigation}</span>
                    </div>
                  ))}
                </article>
              ))}
          </div>
        </section>

        <section className="content-panel" aria-labelledby="comparison-title">
          <div className="section-heading">
            <p className="step-number">09</p>
            <div>
              <h2 id="comparison-title">相棒と代替</h2>
              <p>一つの指標だけで結論を決めないための組み合わせです。</p>
            </div>
          </div>
          {lesson.comparison.map((comparison) => (
            <article key={comparison.id}>
              <h3>{comparison.label}</h3>
              <p>{comparison.point}</p>
              <p>
                {comparison.methodIds
                  .map(
                    (methodId) =>
                      methods.find(
                        (method) => method.id === methodId,
                      )?.name ?? methodId,
                  )
                  .join("・")}
              </p>
            </article>
          ))}
        </section>

        <section className="content-panel" aria-labelledby="excel-title">
          <div className="section-heading">
            <p className="step-number">10</p>
            <div>
              <h2 id="excel-title">Excelで再現する</h2>
              <p>同じ指標を Excel で確認する入口です。</p>
            </div>
          </div>
          <ul>
            {lesson.excelLinks.map((link) => (
              <li key={`${link.excelId}-${link.methodId}`}>
                {link.note ?? link.excelId}
              </li>
            ))}
          </ul>
          <label className="select-control" htmlFor="formula-level">
            <span>数式表示レベル</span>
            <select
              id="formula-level"
              value={formulaLevel}
              aria-describedby="formula-level-help formula-level-storage-status"
              onChange={(event) =>
                void updateFormulaLevel(event.target.value as FormulaLevel)
              }
            >
              {formulaLevels.map((level) => (
                <option value={level.value} key={level.value}>
                  {level.label}
                </option>
              ))}
            </select>
          </label>
          <p className="control-help" id="formula-level-help">
            {selectedFormulaLevel?.description}
          </p>
          <p
            className={
              settingsStatus === "unavailable"
                ? "error-message"
                : "control-help"
            }
            id="formula-level-storage-status"
            role="status"
            aria-live="polite"
          >
            {settingsStatus === "loading"
              ? "保存した設定を読み込んでいます。"
              : settingsStatus === "saving"
                ? "設定を保存しています。"
                : settingsStatus === "saved"
                  ? "設定をこの端末に保存しました。"
                  : settingsStatus === "unavailable"
                    ? `設定を保存できませんでした。[${SETTINGS_STORAGE_ERROR_CODE}] ブラウザーの保存機能を確認してください。`
                    : "この設定はこの端末だけに保存されます。"}
          </p>
          <div
            className="formula-preview"
            aria-live="polite"
            aria-label={`${selectedFormulaLevel?.label ?? "数式"}の表示内容`}
          >
            {displayedFormulas.map((formula) => (
              <p key={formula.id}>
                <strong>{formula.name}</strong>
                <span>{formula.text}</span>
              </p>
            ))}
          </div>
        </section>

        <section className="takeaway-panel" aria-labelledby="takeaway-title">
          <p className="step-number">11</p>
          <div>
            <h2 id="takeaway-title">現場へ持ち帰る</h2>
            <ul>
              {lesson.conclusion.takeaways.map((takeaway) => (
                <li key={takeaway}>{takeaway}</li>
              ))}
            </ul>
            <p>{lesson.conclusion.fieldCheckPrompt}</p>
          </div>
        </section>
      </main>

      <footer id="about" className="site-footer">
        <p>完全ローカル動作 · 外部通信なし</p>
        <details>
          <summary>バージョン情報</summary>
          <dl>
            <div><dt>アプリ</dt><dd>{__QC_VERSIONS__.appVersion}</dd></div>
            <div><dt>教材</dt><dd>{__QC_VERSIONS__.contentVersion}</dd></div>
            <div><dt>計算エンジン</dt><dd>{__QC_VERSIONS__.analysisEngineVersion}</dd></div>
          </dl>
        </details>
      </footer>
    </div>
  );
}
