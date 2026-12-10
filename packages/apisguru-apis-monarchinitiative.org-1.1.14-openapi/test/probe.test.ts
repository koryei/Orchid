import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import path from "node:path";
import { SDK_ENDPOINTS } from "../src/client";
import { MCP_TOOLS } from "../src/mcp";

interface SpecOperation {
  operationId?: string;
  parameters?: { in?: string; name?: string }[];
}

const specPath = path.join(
  import.meta.dir,
  "../../../specs/valid/apisguru-apis-monarchinitiative.org-1.1.14-openapi.json"
);

const spec = JSON.parse(readFileSync(specPath, "utf8")) as {
  paths: Record<string, Record<string, unknown> & { parameters?: { in?: string; name?: string }[] }>;
};

const METHODS = ["get", "post", "put", "patch", "delete", "head", "options"] as const;

interface SpecEndpoint {
  key: string;
  operationId: string;
  query: string[];
  pathParams: string[];
}

const specEndpoints: SpecEndpoint[] = [];
for (const [p, ops] of Object.entries(spec.paths)) {
  for (const m of METHODS) {
    const op = ops[m] as SpecOperation | undefined;
    if (!op) continue;
    const all = [...(ops.parameters ?? []), ...(op.parameters ?? [])];
    const query = new Set<string>();
    const pathParams = new Set<string>();
    for (const param of all) {
      if (!param.name) continue;
      if (param.in === "query") query.add(param.name);
      if (param.in === "path") pathParams.add(param.name);
    }
    specEndpoints.push({
      key: `${m.toUpperCase()} ${p}`,
      operationId: op.operationId ?? `${m}_${p}`,
      query: [...query],
      pathParams: [...pathParams],
    });
  }
}

describe("OpenAPI parity", () => {
  test("every spec endpoint is present in the SDK", () => {
    const sdk = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    const missing = specEndpoints.filter((e) => !sdk.has(e.key)).map((e) => e.key);
    expect(missing).toEqual([]);
    expect(SDK_ENDPOINTS.length).toBe(specEndpoints.length);
  });

  test("every spec endpoint is present in the MCP catalogue", () => {
    const mcp = new Set(MCP_TOOLS.map((t) => `${t.method} ${t.path}`));
    const missing = specEndpoints.filter((e) => !mcp.has(e.key)).map((e) => e.key);
    expect(missing).toEqual([]);
    expect(MCP_TOOLS.length).toBe(specEndpoints.length);
  });

  test("operationIds match the OpenAPI document exactly", () => {
    const byKey = new Map(specEndpoints.map((e) => [e.key, e.operationId]));
    for (const endpoint of SDK_ENDPOINTS) {
      expect(byKey.get(`${endpoint.method} ${endpoint.path}`)).toBe(endpoint.operationId);
    }
    const mcpNames = new Set(MCP_TOOLS.map((t) => t.name));
    for (const e of specEndpoints) expect(mcpNames.has(e.operationId)).toBe(true);
  });

  test("operationIds are unique", () => {
    const ids = SDK_ENDPOINTS.map((e) => e.operationId);
    expect(new Set(ids).size).toBe(ids.length);
  });
});
