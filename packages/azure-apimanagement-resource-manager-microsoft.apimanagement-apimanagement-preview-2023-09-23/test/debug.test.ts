import { describe, expect, it } from "bun:test";
import { MCP_TOOLS, SDK_ENDPOINTS } from "../src/index";

describe("MCP tool contract", () => {
  it("names every tool after its operation and keeps them unique", () => {
    const names = MCP_TOOLS.map((tool) => tool.name);
    expect(names).toHaveLength(SDK_ENDPOINTS.length);
    expect(new Set(names).size).toBe(names.length);
    expect(MCP_TOOLS.map((tool) => tool.operationId).sort()).toEqual(
      SDK_ENDPOINTS.map((endpoint) => endpoint.operationId).sort()
    );
  });

  it("declares a safeParse-capable schema for each tool", () => {
    expect(MCP_TOOLS.every((tool) => typeof tool.inputSchema.safeParse === "function")).toBe(true);
  });
});
