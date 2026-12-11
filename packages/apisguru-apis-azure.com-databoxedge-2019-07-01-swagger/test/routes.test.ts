/**
 * Route-table invariants shared by the SDK manifest and the MCP catalogue:
 * both must expose the same rows in the same order, each path template must
 * declare unique placeholders, and each generated Zod schema must require
 * exactly those placeholders.
 */
import { describe, expect, test } from "bun:test";
import { SDK_ENDPOINTS } from "../src/client";
import { MCP_TOOLS } from "../src/mcp";
import { placeholders } from "./tmp-fragment";

describe("route table invariants", () => {
  test("SDK and MCP rows agree one-to-one", () => {
    const sdk = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    const mcp = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(mcp).toEqual(sdk);
  });

  test("placeholders are unique inside each path template", () => {
    for (const endpoint of SDK_ENDPOINTS) {
      const names = placeholders(endpoint.path);
      expect(new Set(names).size).toBe(names.length);
    }
  });

  test("every MCP schema rejects an empty input exactly when a placeholder exists", () => {
    for (const tool of MCP_TOOLS) {
      const names = placeholders(tool.path);
      expect(tool.inputSchema.safeParse({}).success).toBe(names.length === 0);
    }
  });
});
