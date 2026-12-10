import { describe, expect, test } from "bun:test";
import { SDK_ENDPOINTS } from "../src/client.js";
import { MCP_TOOLS, pathParamNames } from "../src/mcp.js";

describe("manifest integrity", () => {
  test("operation ids are unique and every path template declares its placeholders", () => {
    const ids = SDK_ENDPOINTS.map((endpoint) => endpoint.operationId);
    expect(new Set(ids).size).toBe(ids.length);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.path.startsWith("/")).toBe(true);
      expect(endpoint.method).toBe(endpoint.method.toUpperCase());
      for (const name of pathParamNames(endpoint.path)) {
        expect(endpoint.path).toContain(`{${name}}`);
      }
    }
  });

  test("tool names equal the OpenAPI operation ids", () => {
    const toolNames = MCP_TOOLS.map((tool) => tool.name);
    expect(toolNames).toEqual(SDK_ENDPOINTS.map((endpoint) => endpoint.operationId));
  });
});
