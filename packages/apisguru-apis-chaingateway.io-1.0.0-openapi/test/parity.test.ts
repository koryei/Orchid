import { describe, expect, test } from "bun:test";
import { ENDPOINTS, SDK_ENDPOINTS, buildUrl } from "../src/client.js";
import { MCP_TOOLS, findToolByEndpoint, pathParamNames, toolName } from "../src/mcp.js";

function sampleParams(path: string): Record<string, string> {
  const params: Record<string, string> = {};
  for (const name of pathParamNames(path)) {
    params[name] = `sample-${name}`;
  }
  return params;
}

describe("endpoint table parity", () => {
  test("every table row is exposed through SDK_ENDPOINTS once", () => {
    expect(SDK_ENDPOINTS.length).toBe(ENDPOINTS.length);
    const seen = new Set<string>();
    for (const row of ENDPOINTS) {
      const key = `${row[0]} ${row[1]}`;
      expect(seen.has(key)).toBe(false);
      seen.add(key);
    }
  });

  test("MCP tool names are unique and resolvable by endpoint", () => {
    const names = MCP_TOOLS.map((tool) => tool.name);
    expect(new Set(names).size).toBe(names.length);
    for (const row of ENDPOINTS) {
      const tool = findToolByEndpoint(row[0], row[1]);
      expect(tool?.operationId).toBe(row[2]);
      expect(tool?.name).toBe(toolName(row[0], row[1], row[2]));
    }
  });

  test("each tool schema requires every path parameter of its path", () => {
    for (const row of ENDPOINTS) {
      const tool = findToolByEndpoint(row[0], row[1]);
      expect(tool).toBeDefined();
      const schema = tool?.inputSchema;
      expect(schema?.safeParse({}).success).toBe(pathParamNames(row[1]).length === 0);
      const full = schema?.safeParse({ params: sampleParams(row[1]) });
      expect(full?.success).toBe(true);
      for (const name of pathParamNames(row[1])) {
        const partial: Record<string, string> = sampleParams(row[1]);
        delete partial[name];
        expect(schema?.safeParse({ params: partial }).success).toBe(false);
      }
    }
  });

  test("every endpoint builds a fully resolved URL", () => {
    for (const row of ENDPOINTS) {
      const url = buildUrl("https://example.test", row[1], sampleParams(row[1]));
      expect(url.startsWith("https://example.test/")).toBe(true);
      expect(url.includes("{")).toBe(false);
    }
  });

  test("schemas reject unknown top-level fields", () => {
    const tool = MCP_TOOLS[0];
    const parsed = tool?.inputSchema.safeParse({ unknownField: 1 });
    expect(parsed?.success).toBe(false);
  });
});
