import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import path from "node:path";
import { OPERATIONS, SDK_ENDPOINTS } from "../src/client";
import { MCP_TOOLS } from "../src/mcp";

interface SpecOperation {
  operationId?: string;
}

interface SpecDoc {
  paths?: Record<string, Record<string, SpecOperation>>;
}

const METHODS = ["get", "post", "put", "patch", "delete", "head", "options"] as const;

describe("OpenAPI parity", () => {
  test("every (METHOD, path) in the Neptune spec is implemented by the SDK and MCP server", () => {
    const specPath = path.join(
      import.meta.dir,
      "..",
      "..",
      "..",
      "specs",
      "valid",
      "apisguru-apis-amazonaws.com-neptune-2014-10-31-openapi.json"
    );
    const doc = JSON.parse(readFileSync(specPath, "utf8")) as SpecDoc;
    const expected: string[] = [];
    for (const [p, ops] of Object.entries(doc.paths ?? {})) {
      for (const m of METHODS) {
        const op = ops[m];
        if (op === undefined) continue;
        expected.push(`${m.toUpperCase()} ${p}`);
        expect(op.operationId).toBe(`${m.toUpperCase()}_${p.slice("/#Action=".length)}`);
      }
    }
    expect(expected.length).toBe(138);
    const sdkKeys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    const mcpKeys = new Set(MCP_TOOLS.map((t) => `${t.method} ${t.path}`));
    for (const key of expected) {
      expect(sdkKeys.has(key)).toBe(true);
      expect(mcpKeys.has(key)).toBe(true);
    }
    expect(SDK_ENDPOINTS).toHaveLength(expected.length);
    expect(MCP_TOOLS).toHaveLength(expected.length);
    expect(OPERATIONS).toHaveLength(69);
  });
});
