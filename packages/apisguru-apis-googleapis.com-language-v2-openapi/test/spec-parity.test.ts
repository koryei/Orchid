import { describe, expect, test } from "bun:test";
import path from "node:path";
import { SDK_ENDPOINTS } from "../src/client";
import { MCP_TOOLS } from "../src/mcp";

interface SpecOperation {
  operationId?: string;
}

interface SpecDocument {
  paths: Record<string, Record<string, SpecOperation | undefined>>;
}

const SPEC_PATH = path.resolve(
  import.meta.dir,
  "../../../specs/valid/apisguru-apis-googleapis.com-language-v2-openapi.json"
);
const METHODS = ["get", "post", "put", "patch", "delete", "head", "options"];

async function specEndpoints(): Promise<string[]> {
  const doc = (await Bun.file(SPEC_PATH).json()) as SpecDocument;
  const keys: string[] = [];
  for (const [endpointPath, item] of Object.entries(doc.paths)) {
    for (const method of METHODS) {
      if (item[method] && typeof item[method] === "object") {
        keys.push(`${method.toUpperCase()} ${endpointPath}`);
      }
    }
  }
  return keys;
}

describe("OpenAPI parity", () => {
  test("SDK_ENDPOINTS covers 100% of the specification operations", async () => {
    const expected = await specEndpoints();
    const actual = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(expected.length).toBeGreaterThan(0);
    expect(actual.length).toBe(expected.length);
    expect([...actual].sort()).toEqual([...expected].sort());
  });

  test("operation ids match the specification and are unique", async () => {
    const doc = (await Bun.file(SPEC_PATH).json()) as SpecDocument;
    const expectedIds: string[] = [];
    for (const item of Object.values(doc.paths)) {
      for (const method of METHODS) {
        const operation = item[method];
        if (operation && typeof operation === "object" && operation.operationId) {
          expectedIds.push(operation.operationId);
        }
      }
    }
    const actualIds = SDK_ENDPOINTS.map((entry) => entry.operationId);
    expect(new Set(actualIds).size).toBe(actualIds.length);
    expect([...actualIds].sort()).toEqual([...expectedIds].sort());
  });

  test("MCP_TOOLS mirrors the SDK manifest exactly", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    expect(MCP_TOOLS.map((tool) => tool.operationId)).toEqual(
      SDK_ENDPOINTS.map((entry) => entry.operationId)
    );
  });
});
