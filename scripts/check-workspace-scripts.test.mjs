import { describe, expect, it } from "vitest";

import {
  loadWorkspaceManifests,
  validateWorkspaceScripts,
} from "./check-workspace-scripts.mjs";

describe("workspace script guard", () => {
  it("accepts every current workspace", async () => {
    const workspaces = await loadWorkspaceManifests();

    expect(workspaces.length).toBeGreaterThan(0);
    expect(validateWorkspaceScripts(workspaces)).toBe(workspaces.length);
  });

  it("rejects a workspace with a missing required script", () => {
    expect(() =>
      validateWorkspaceScripts([
        {
          relativePath: "packages/example",
          manifest: {
            scripts: {
              lint: "eslint .",
              typecheck: "tsc --noEmit",
            },
          },
        },
      ]),
    ).toThrow("packages/example: scripts.test");
  });
});
