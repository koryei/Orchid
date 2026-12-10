import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { SDK_ENDPOINTS } from "../src/client";
import { MCP_TOOLS } from "../src/mcp";

interface SnapshotEndpoint {
  method: string;
  path: string;
  operationId: string;
}

function readJson(relative: string): unknown {
  return JSON.parse(readFileSync(fileURLToPath(new URL(relative, import.meta.url)), "utf8"));
}

function specEndpoints(): SnapshotEndpoint[] {
  const doc = readJson("../../../specs/valid/apisguru-apis-gitlab.com-v3-swagger.json") as {
    paths?: Record<string, Record<string, { operationId?: string } | undefined>>;
  };
  const methods = ["get", "post", "put", "patch", "delete", "head", "options"];
  const out: SnapshotEndpoint[] = [];
  for (const [path, ops] of Object.entries(doc.paths ?? {})) {
    for (const method of methods) {
      const op = ops?.[method];
      if (op && typeof op === "object") {
        out.push({ method: method.toUpperCase(), path, operationId: op.operationId ?? `${method}_${path}` });
      }
    }
  }
  return out;
}

const key = (endpoint: { method: string; path: string }): string => `${endpoint.method} ${endpoint.path}`;

describe("OpenAPI parity snapshot", () => {
  const spec = specEndpoints();
  const snapshot = readJson("../endpoints.json") as SnapshotEndpoint[];

  test("endpoints.json snapshot matches the OpenAPI document", () => {
    expect(snapshot.map(key).sort()).toEqual(spec.map(key).sort());
    expect(snapshot.length).toBe(spec.length);
  });

  test("SDK_ENDPOINTS covers 100% of OpenAPI operations", () => {
    const sdk = new Set(SDK_ENDPOINTS.map(key));
    const missing = spec.filter((endpoint) => !sdk.has(key(endpoint))).map(key);
    expect(missing).toEqual([]);
    expect(SDK_ENDPOINTS.map((endpoint) => endpoint.operationId).sort()).toEqual(
      spec.map((endpoint) => endpoint.operationId).sort()
    );
  });

  test("MCP_TOOLS covers 100% of OpenAPI operations", () => {
    const tools = new Set(MCP_TOOLS.map(key));
    const missing = spec.filter((endpoint) => !tools.has(key(endpoint))).map(key);
    expect(missing).toEqual([]);
  });
});
