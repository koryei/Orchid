import { describe, expect, test } from "bun:test";
import fs from "node:fs";
import path from "node:path";
import { SDK_ENDPOINTS } from "../src/client";
import { MCP_TOOLS } from "../src/mcp";
import { OPERATIONS } from "../src/operations";

const SPEC = path.resolve(
  import.meta.dir,
  "../../../specs/valid/apisguru-apis-amazonaws.com-lightsail-2016-11-28-openapi.json"
);

interface SpecDoc {
  paths?: Record<string, Record<string, { operationId?: string }>>;
}

function specEndpoints(): string[] {
  const doc = JSON.parse(fs.readFileSync(SPEC, "utf8")) as SpecDoc;
  const methods = ["get", "post", "put", "patch", "delete", "head", "options"];
  const keys: string[] = [];
  for (const [p, ops] of Object.entries(doc.paths ?? {})) {
    for (const method of methods) {
      if (ops[method] !== undefined) {
        keys.push(`${method.toUpperCase()} ${p}`);
      }
    }
  }
  return keys;
}

describe("OpenAPI parity", () => {
  test("the operation table matches the specification exactly", () => {
    const spec = specEndpoints();
    expect(spec.length).toBeGreaterThan(150);
    const expected = spec.map((key) => key.split(" ")[1]?.split(".").pop() ?? "");
    expect(OPERATIONS.map(([id]) => id)).toEqual(expected);
  });

  test("SDK_ENDPOINTS covers every (METHOD, path) of the specification", () => {
    const spec = new Set(specEndpoints());
    const sdk = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    for (const key of spec) {
      expect(sdk.has(key)).toBe(true);
    }
    expect(sdk.size).toBe(spec.size);
  });

  test("MCP_TOOLS covers every (METHOD, path) of the specification", () => {
    const spec = new Set(specEndpoints());
    const tools = new Set(MCP_TOOLS.map((t) => `${t.method} ${t.path}`));
    for (const key of spec) {
      expect(tools.has(key)).toBe(true);
    }
    expect(tools.size).toBe(spec.size);
  });
});
