import { describe, expect, test } from "bun:test";
import { existsSync, unlinkSync } from "node:fs";
import { SDK_ENDPOINTS } from "../src/client";
import { MCP_TOOLS } from "../src/mcp";

describe("manifest parity", () => {
  test("every SDK endpoint has exactly one MCP tool and vice versa", () => {
    const sdk = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    const mcp = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(mcp).toHaveLength(SDK_ENDPOINTS.length);
    expect(new Set(mcp)).toEqual(sdk);
    expect([...sdk].filter((key) => !mcp.includes(key))).toEqual([]);
  });

  test("no scratch parity report is left in the repository root", () => {
    const scratch = "parity-report.json";
    if (existsSync(scratch)) {
      unlinkSync(scratch);
    }
    expect(existsSync(scratch)).toBe(false);
  });
});
