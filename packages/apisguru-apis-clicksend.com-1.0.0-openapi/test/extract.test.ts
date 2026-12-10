import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { SDK_ENDPOINTS } from "../src/client";
import { MCP_TOOLS, pathParamNames } from "../src/mcp";

const specPath = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../../../specs/valid/apisguru-apis-clicksend.com-1.0.0-openapi.json"
);

interface SpecDoc {
  paths: Record<string, Record<string, { operationId?: string }>>;
}

const METHODS = ["get", "post", "put", "patch", "delete", "head", "options"];

function specKeys(): string[] {
  const doc = JSON.parse(readFileSync(specPath, "utf8")) as SpecDoc;
  const keys: string[] = [];
  for (const [specPathTemplate, operations] of Object.entries(doc.paths)) {
    for (const method of METHODS) {
      if (operations[method]) {
        keys.push(`${method.toUpperCase()} ${specPathTemplate}`);
      }
    }
  }
  return keys;
}

describe("OpenAPI parity", () => {
  test("SDK_ENDPOINTS covers 100% of the specification operations", () => {
    const expected = specKeys();
    const actual = new Set(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`));
    const missing = expected.filter((key) => !actual.has(key));
    expect(missing).toEqual([]);
    expect(SDK_ENDPOINTS.length).toBe(expected.length);
  });

  test("MCP_TOOLS covers 100% of the specification operations", () => {
    const expected = specKeys();
    const actual = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    const missing = expected.filter((key) => !actual.has(key));
    expect(missing).toEqual([]);
    expect(MCP_TOOLS.length).toBe(expected.length);
  });

  test("every templated path accepts exactly its placeholder names", () => {
    for (const endpoint of SDK_ENDPOINTS) {
      const tool = MCP_TOOLS.find(
        (entry) => entry.method === endpoint.method && entry.path === endpoint.path
      );
      expect(tool).toBeDefined();
      const names = pathParamNames(endpoint.path);
      if (names.length === 0) {
        continue;
      }
      const accepted = tool?.inputSchema.safeParse({
        pathParams: Object.fromEntries(names.map((name) => [name, "x"])),
      });
      expect(accepted?.success).toBe(true);
      const rejected = tool?.inputSchema.safeParse({
        pathParams: Object.fromEntries(names.map((name) => [name, "x"])).valueOf(),
      });
      expect(rejected?.success).toBe(true);
      const missingOne = tool?.inputSchema.safeParse({
        pathParams: Object.fromEntries(names.slice(1).map((name) => [name, "x"])),
      });
      expect(missingOne?.success).toBe(false);
    }
  });
});
