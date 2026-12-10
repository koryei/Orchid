import { describe, expect, test } from "bun:test";
import spec from "../../../specs/valid/apisguru-apis-azure.com-apimanagement-apimproducts-2019-12-01-preview-swagger.json";
import { SDK_ENDPOINTS } from "../src/client";
import { MCP_TOOLS } from "../src/mcp";

interface SpecOperation {
  operationId?: string;
}
interface SpecDocument {
  paths: Record<string, Record<string, SpecOperation | undefined>>;
}

const METHODS = ["get", "post", "put", "patch", "delete", "head", "options"] as const;

function specOperations(): { method: string; path: string; operationId: string }[] {
  const doc = spec as SpecDocument;
  const out: { method: string; path: string; operationId: string }[] = [];
  for (const [path, ops] of Object.entries(doc.paths)) {
    for (const method of METHODS) {
      const op = ops[method];
      if (op) {
        out.push({ method: method.toUpperCase(), path, operationId: op.operationId ?? `${method}_${path}` });
      }
    }
  }
  return out;
}

describe("OpenAPI parity against specs/valid", () => {
  const operations = specOperations();

  test("SDK_ENDPOINTS mirrors every spec operation with the same operationId", () => {
    expect(operations.length).toBeGreaterThan(0);
    const sdk = new Map(SDK_ENDPOINTS.map((entry) => [`${entry.method} ${entry.path}`, entry.operationId]));
    for (const op of operations) {
      expect(sdk.get(`${op.method} ${op.path}`)).toBe(op.operationId);
    }
    expect(sdk.size).toBe(operations.length);
  });

  test("MCP_TOOLS covers every spec operation", () => {
    const mcp = new Set(MCP_TOOLS.map((tool) => `${tool.method.toUpperCase()} ${tool.path}`));
    for (const op of operations) {
      expect(mcp.has(`${op.method} ${op.path}`)).toBe(true);
    }
    expect(mcp.size).toBe(operations.length);
  });

  test("every MCP tool name is unique", () => {
    const names = MCP_TOOLS.map((tool) => tool.name);
    expect(new Set(names).size).toBe(names.length);
  });
});
