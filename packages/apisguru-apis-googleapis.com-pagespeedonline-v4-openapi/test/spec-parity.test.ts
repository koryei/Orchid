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
  "../../../specs/valid/apisguru-apis-googleapis.com-pagespeedonline-v4-openapi.json"
);
const METHODS = ["get", "post", "put", "patch", "delete", "head", "options"];

async function specEndpoints(): Promise<{ key: string; operationId: string }[]> {
  const doc = (await Bun.file(SPEC_PATH).json()) as SpecDocument;
  const found: { key: string; operationId: string }[] = [];
  for (const [endpointPath, item] of Object.entries(doc.paths)) {
    for (const method of METHODS) {
      const operation = item[method];
      if (operation && typeof operation === "object") {
        found.push({
          key: `${method.toUpperCase()} ${endpointPath}`,
          operationId: operation.operationId ?? `${method}_${endpointPath}`,
        });
      }
    }
  }
  return found;
}

describe("OpenAPI parity", () => {
  test("SDK_ENDPOINTS covers 100% of the specification operations", async () => {
    const expected = await specEndpoints();
    expect(expected.length).toBeGreaterThan(0);
    const actual = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect([...actual].sort()).toEqual(expected.map((entry) => entry.key).sort());
    expect(SDK_ENDPOINTS.map((entry) => entry.operationId).sort()).toEqual(
      expected.map((entry) => entry.operationId).sort()
    );
  });

  test("every endpoint carries a non-empty operation id", () => {
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
    expect(new Set(SDK_ENDPOINTS.map((entry) => entry.operationId)).size).toBe(SDK_ENDPOINTS.length);
  });

  test("MCP_TOOLS mirrors the SDK manifest exactly", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    expect(MCP_TOOLS.map((tool) => tool.operationId)).toEqual(
      SDK_ENDPOINTS.map((entry) => entry.operationId)
    );
    expect(new Set(MCP_TOOLS.map((tool) => tool.name)).size).toBe(MCP_TOOLS.length);
  });
});
