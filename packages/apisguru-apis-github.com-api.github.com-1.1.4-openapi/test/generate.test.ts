import { describe, expect, test } from "bun:test";
import fs from "node:fs";
import path from "node:path";
import { SDK_ENDPOINTS } from "../src/client";
import { MCP_TOOLS } from "../src/mcp";

const SPEC = path.join(
  import.meta.dir,
  "../../../specs/valid/apisguru-apis-github.com-api.github.com-1.1.4-openapi.json"
);
const SNAPSHOT = path.join(import.meta.dir, "generated.json");

const METHODS = ["get", "post", "put", "patch", "delete", "head", "options"];

interface Snapshot {
  endpoints: number;
  paths: number;
}

function specOperations(): { key: string; operationId: string }[] {
  const doc = JSON.parse(fs.readFileSync(SPEC, "utf8")) as {
    paths?: Record<string, Record<string, { operationId?: unknown } | undefined>>;
  };
  const operations: { key: string; operationId: string }[] = [];
  for (const [route, item] of Object.entries(doc.paths ?? {})) {
    for (const method of METHODS) {
      const op = item[method];
      if (op && typeof op === "object") {
        operations.push({
          key: `${method.toUpperCase()} ${route}`,
          operationId: typeof op.operationId === "string" ? op.operationId : `${method}-${route}`,
        });
      }
    }
  }
  return operations;
}

describe("OpenAPI parity", () => {
  test("SDK_ENDPOINTS covers 100% of the OpenAPI operations", () => {
    const expected = specOperations();
    const actual = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    const missing = expected.filter((entry) => !actual.has(entry.key)).map((entry) => entry.key);
    expect(missing).toEqual([]);
    expect(actual.size).toBe(expected.length);
  });

  test("MCP_TOOLS covers 100% of the OpenAPI operations", () => {
    const expected = specOperations();
    const actual = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    const missing = expected.filter((entry) => !actual.has(entry.key)).map((entry) => entry.key);
    expect(missing).toEqual([]);
    expect(actual.size).toBe(expected.length);
  });

  test("operationIds are preserved verbatim from the OpenAPI document", () => {
    const expected = new Map(specOperations().map((entry) => [entry.key, entry.operationId]));
    for (const entry of SDK_ENDPOINTS) {
      expect(expected.get(`${entry.method} ${entry.path}`)).toBe(entry.operationId);
    }
  });

  test("the endpoint count snapshot is current", () => {
    const snapshot = JSON.parse(fs.readFileSync(SNAPSHOT, "utf8")) as Snapshot;
    expect(SDK_ENDPOINTS.length).toBe(snapshot.endpoints);
    expect(MCP_TOOLS.length).toBe(snapshot.endpoints);
    expect(new Set(SDK_ENDPOINTS.map((entry) => entry.path)).size).toBe(snapshot.paths);
  });
});
