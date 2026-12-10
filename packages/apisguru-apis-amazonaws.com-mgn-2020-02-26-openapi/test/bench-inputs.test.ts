import { describe, expect, test } from "bun:test";
import { dispatchInput } from "../bench/inputs";
import { MCP_TOOLS } from "../src/mcp";

describe("benchmark dispatch table", () => {
  test("every MCP tool has a schema-valid benchmark input", () => {
    expect(MCP_TOOLS.length).toBeGreaterThan(0);
    for (const tool of MCP_TOOLS) {
      const parsed = tool.inputSchema.safeParse(dispatchInput(tool.name));
      expect(parsed.success).toBe(true);
    }
  });

  test("tool names are unique so the dispatch cycle is deterministic", () => {
    const names = MCP_TOOLS.map((tool) => tool.name);
    expect(new Set(names).size).toBe(names.length);
  });
});
