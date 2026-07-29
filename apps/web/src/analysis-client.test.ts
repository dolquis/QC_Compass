import { describe, expect, it } from "vitest";

import {
  AnalysisCanceledError,
  createAnalysisClient,
} from "./analysis-client";

describe("AnalysisClient", () => {
  it("非同期契約で記述統計を返し、jobId を採番する", async () => {
    const client = createAnalysisClient();
    const handle = client.descriptive({
      input: [1, 2, 3, 4],
      missingPolicy: "reject",
      definition: { mode: "general" },
    });

    expect(handle.jobId).toBe("descriptive-1");
    await expect(handle.result).resolves.toMatchObject({
      value: {
        mean: 2.5,
        median: 2.5,
        interquartileRange: 1.5,
      },
    });
  });

  it("実行前のジョブを cancel すると専用エラーで終了する", async () => {
    const client = createAnalysisClient();
    const handle = client.descriptive({
      input: [1, 2, 3, 4],
      missingPolicy: "reject",
      definition: { mode: "general" },
    });

    client.cancel(handle.jobId);

    await expect(handle.result).rejects.toBeInstanceOf(AnalysisCanceledError);
    await expect(handle.result).rejects.toEqual(
      expect.objectContaining({
        name: "AnalysisCanceledError",
        jobId: handle.jobId,
        message: expect.stringContaining(handle.jobId),
      }),
    );
  });
});
