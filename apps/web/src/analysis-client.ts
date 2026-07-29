import {
  descriptive as calculateDescriptive,
  type AnalysisResult,
  type DefinitionOptions,
  type DescriptiveSummary,
  type NumericInput,
  type UnivariateMissingPolicy,
} from "@qc-compass/analysis-core";

export const WORKER_ROW_THRESHOLD = 10_000;

export interface DescriptiveRequest {
  input: NumericInput;
  missingPolicy: UnivariateMissingPolicy;
  definition: DefinitionOptions;
}

export interface AnalysisHandle<T> {
  jobId: string;
  result: Promise<AnalysisResult<T>>;
}

export interface AnalysisClient {
  descriptive(
    request: DescriptiveRequest,
  ): AnalysisHandle<DescriptiveSummary>;
  cancel(jobId: string): void;
}

export class AnalysisCanceledError extends Error {
  readonly jobId: string;

  constructor(jobId: string) {
    super(`Analysis job ${jobId} was canceled.`);
    this.name = "AnalysisCanceledError";
    this.jobId = jobId;
  }
}

export function createAnalysisClient(): AnalysisClient {
  let nextJobNumber = 0;
  const pendingJobs = new Map<string, { canceled: boolean }>();

  return {
    descriptive(request) {
      const jobId = `descriptive-${++nextJobNumber}`;
      const state = { canceled: false };
      pendingJobs.set(jobId, state);
      const result = Promise.resolve().then(() => {
        try {
          if (state.canceled) {
            throw new AnalysisCanceledError(jobId);
          }
          return calculateDescriptive(
            request.input,
            request.missingPolicy,
            request.definition,
          );
        } finally {
          pendingJobs.delete(jobId);
        }
      });
      return { jobId, result };
    },
    cancel(jobId) {
      // 計算を microtask へ遅延している間だけ取消可能。Worker 化後は
      // 実行中ジョブへ中断メッセージを送る実装へ置き換える。
      const state = pendingJobs.get(jobId);
      if (state) state.canceled = true;
    },
  };
}
