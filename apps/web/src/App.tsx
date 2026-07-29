import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import type {
  AnalysisResult,
  DescriptiveSummary,
} from "@qc-compass/analysis-core";

import {
  AnalysisCanceledError,
  createAnalysisClient,
} from "./analysis-client";
import {
  lessonDatasetValues,
  meanMedianLesson as lesson,
  meanMedianMethods,
} from "./lesson-content";
import {
  deltaLabel,
  lessonDefinition,
  metricReadings,
} from "./lesson-runtime";

type FormulaLevel = "none" | "diagram" | "practical" | "detailed";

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
const initialValues = lessonDatasetValues(lesson);
const definition = lessonDefinition(lesson);

function selectedOutlierControl() {
  const control = lesson.simulation.controls.find(
    (candidate) => candidate.kind === "add-outlier",
  );
  if (!control || control.kind !== "add-outlier") {
    throw new TypeError("外れ値操作の設定が教材にありません。");
  }
  return control;
}

function PointPlot({
  values,
  outlierAdded,
  valueRange,
}: {
  values: readonly number[];
  outlierAdded: boolean;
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
            outlierAdded && index === values.length - 1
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

export function App() {
  const outlierControl = selectedOutlierControl();
  const [outlierValue, setOutlierValue] = useState(80);
  const [outlierAdded, setOutlierAdded] = useState(false);
  const [prediction, setPrediction] = useState("");
  const [formulaLevel, setFormulaLevel] =
    useState<FormulaLevel>("diagram");
  const [baseline, setBaseline] =
    useState<AnalysisResult<DescriptiveSummary>>();
  const [current, setCurrent] =
    useState<AnalysisResult<DescriptiveSummary>>();
  const [analysisError, setAnalysisError] = useState("");
  const latestJobs = useRef<string[]>([]);

  const values = useMemo(
    () =>
      outlierAdded
        ? [...initialValues, outlierValue]
        : [...initialValues],
    [outlierAdded, outlierValue],
  );

  useEffect(() => {
    latestJobs.current.forEach((jobId) => analysisClient.cancel(jobId));
    const baselineHandle = analysisClient.descriptive({
      input: initialValues,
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
  }, [values]);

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
  }, [baseline, current]);
  const { baselineMetrics, currentMetrics } = metricState;
  const displayedAnalysisError = analysisError || metricState.error;
  const baselineById = new Map(
    baselineMetrics.map((metric) => [metric.id, metric.value]),
  );
  const observation = outlierAdded ? lesson.observations[0]?.message : undefined;
  const selectedPrediction = lesson.prediction.options.find(
    (option) => option.id === prediction,
  );
  const selectedFormulaLevel = formulaLevels.find(
    (level) => level.value === formulaLevel,
  );
  const displayedFormulas = meanMedianMethods.map((method) => {
    const formula = method.formulas[0];
    return {
      id: method.id,
      name: method.name,
      text: formula?.levels[formulaLevel] ?? formula?.levels.none ?? "",
    };
  });

  function resetLesson() {
    setOutlierAdded(false);
    setOutlierValue(80);
    setPrediction("");
    setAnalysisError("");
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
          <p className="eyebrow">直感ラボ · {lesson.estimatedMinutes}分</p>
          <h1 id="lesson-title">{lesson.name}</h1>
          <p className="fun-title">{lesson.funTitle}</p>
          <p className="lesson-subtitle">{lesson.subtitle}</p>
          <p className="lesson-question">{lesson.question}</p>
        </section>

        <aside className="control-panel" aria-labelledby="controls-title">
          <div className="section-heading">
            <p className="step-number">01</p>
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
            <p className="step-number">02</p>
            <div>
              <h2>外れ値を動かす</h2>
              <p>スライダーを動かすと、外れ値がデータへ加わります。</p>
            </div>
          </div>
          <label className="range-control" htmlFor="outlier-value">
            <span>{outlierControl.label}</span>
            <output htmlFor="outlier-value">{outlierValue}</output>
          </label>
          <input
            id="outlier-value"
            type="range"
            min={outlierControl.valueRange[0]}
            max={outlierControl.valueRange[1]}
            value={outlierValue}
            onInput={(event) => {
              setAnalysisError("");
              setOutlierValue(Number(event.currentTarget.value));
              setOutlierAdded(true);
            }}
            aria-describedby="outlier-help"
          />
          <p id="outlier-help" className="control-help">
            基準データは10〜16です。現在は
            {outlierAdded ? `${outlierValue}を追加しています。` : "外れ値を追加していません。"}
          </p>
          <button className="reset-button" type="button" onClick={resetLesson}>
            初期状態へ戻す
          </button>

          <div className="control-divider" />

          <label className="select-control" htmlFor="formula-level">
            <span>数式表示レベル</span>
            <select
              id="formula-level"
              value={formulaLevel}
              aria-describedby="formula-level-help"
              onChange={(event) =>
                setFormulaLevel(event.target.value as FormulaLevel)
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
        </aside>

        <section className="visual-panel" aria-labelledby="visual-title">
          <div className="section-heading section-heading--wide">
            <p className="step-number">03</p>
            <div>
              <h2 id="visual-title">データ点を観察する</h2>
              <p>端の一点が、中心とばらつきへどう伝わるかを見ます。</p>
            </div>
            <span className="sample-count">{values.length}点</span>
          </div>
          <PointPlot
            values={values}
            outlierAdded={outlierAdded}
            valueRange={outlierControl.valueRange}
          />
          <div className="dataset-row" aria-label="現在のデータ値">
            {values.map((value, index) => (
              <span
                className={
                  outlierAdded && index === values.length - 1
                    ? "dataset-value dataset-value--outlier"
                    : "dataset-value"
                }
                key={`${index}-${value}`}
              >
                {value}
              </span>
            ))}
          </div>
        </section>

        <section id="metrics" className="metrics-panel" aria-labelledby="metrics-title">
          <div className="section-heading">
            <p className="step-number">04</p>
            <div>
              <h2 id="metrics-title">指標の変化</h2>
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
                const delta = metric.value - (baselineById.get(metric.id) ?? metric.value);
                const changed =
                  outlierAdded &&
                  metric.emphasizeOnChange &&
                  Math.abs(delta) >= 10 ** -(metric.decimals + 1);
                return (
                  <article
                    className={`metric-card ${changed ? "metric-card--changed" : ""}`}
                    data-metric-id={metric.id}
                    data-changed={changed ? "true" : "false"}
                    key={metric.id}
                  >
                    <p>{metric.label}</p>
                    <strong>{metric.value.toFixed(metric.decimals)}</strong>
                    <span>
                      {changed ? (delta > 0 ? "↑ " : "↓ ") : "— "}
                      {deltaLabel(delta, metric.decimals)}
                    </span>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        <section className="observation-panel" aria-labelledby="observation-title">
          <p className="eyebrow">観察されたこと</p>
          <h2 id="observation-title">
            {outlierAdded ? "指標は同じ速さでは動きません" : "スライダーを動かして比較します"}
          </h2>
          <p role="status" aria-live="polite">
            {observation ??
              "外れ値を追加すると、ここに指標の動きと確認ポイントを文章で表示します。"}
          </p>
          {outlierAdded && selectedPrediction ? (
            <p className="prediction-feedback">
              <strong>予想の振り返り：</strong>{selectedPrediction.feedback}
            </p>
          ) : null}
          <p className="caution-note">
            この変化だけで原因や良否は確定できません。元データ、測定条件、時間順も確認してください。
          </p>
        </section>

        <section className="takeaway-panel" aria-labelledby="takeaway-title">
          <p className="step-number">05</p>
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
