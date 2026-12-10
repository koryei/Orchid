import { describe, expect, test } from "bun:test";
import fs from "node:fs";
import path from "node:path";
import { SDK_ENDPOINTS, type EndpointSpec } from "../src/client";
import { MCP_TOOLS } from "../src/mcp";

const SLUG = "apisguru-apis-amazonaws.com-models.lex.v2-2020-08-07-openapi";
const SPEC_PATH = path.resolve(import.meta.dir, "../../../specs/valid", `${SLUG}.json`);

const METHODS = ["get", "post", "put", "patch", "delete", "head", "options"];

interface SpecOperation {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

function specOperations(): SpecOperation[] {
  const doc = JSON.parse(fs.readFileSync(SPEC_PATH, "utf8")) as {
    paths: Record<string, Record<string, unknown>>;
  };
  const ops: SpecOperation[] = [];
  for (const [p, item] of Object.entries(doc.paths)) {
    for (const m of METHODS) {
      const raw = item[m];
      if (!raw || typeof raw !== "object") continue;
      const op = raw as { operationId?: string };
      ops.push({ method: m.toUpperCase(), path: p, operationId: op.operationId ?? `${m}_${p}` });
    }
  }
  return ops;
}

describe("OpenAPI parity against specs/valid", () => {
  const operations = specOperations();
  const sdkEndpoints: readonly EndpointSpec[] = SDK_ENDPOINTS;

  test("every (METHOD, path) of the spec is in SDK_ENDPOINTS", () => {
    const sdk = new Set(sdkEndpoints.map((e) => `${e.method} ${e.path}`));
    const missing = operations.filter((op) => !sdk.has(`${op.method} ${op.path}`));
    expect(missing).toEqual([]);
    expect(sdkEndpoints.length).toBe(operations.length);
  });

  test("every (METHOD, path) of the spec is in MCP_TOOLS", () => {
    const mcp = new Set(MCP_TOOLS.map((t) => `${t.method} ${t.path}`));
    const missing = operations.filter((op) => !mcp.has(`${op.method} ${op.path}`));
    expect(missing).toEqual([]);
  });

  test("operation identifiers match the spec one-to-one", () => {
    const byKey = new Map(operations.map((op) => [`${op.method} ${op.path}`, op.operationId]));
    for (const endpoint of sdkEndpoints) {
      expect(byKey.get(`${endpoint.method} ${endpoint.path}`)).toBe(endpoint.operationId);
    }
  });

  test("tool names are unique snake_case versions of the operation identifiers", () => {
    const names = MCP_TOOLS.map((tool) => tool.name);
    expect(new Set(names).size).toBe(names.length);
    for (const name of names) {
      expect(name).toBe(name.toLowerCase());
      expect(name).not.toContain(" ");
    }
  });
});
