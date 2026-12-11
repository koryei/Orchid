import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { SDK_ENDPOINTS } from "../src/client";
import { MCP_TOOLS } from "../src/mcp";

/**
 * Parity guard: the checked-in endpoint inventory, the SDK manifest and the
 * MCP tool catalogue must all agree with the validated OpenAPI document.
 */
const SPEC_PATH = "specs/valid/apisguru-apis-akeneo.com-1.0.0-swagger.json";
const INVENTORY_PATH = "packages/apisguru-apis-akeneo.com-1.0.0-swagger/endpoints.json";

interface InventoryEntry {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

interface SpecOperation {
  readonly operationId?: string;
}

function specEndpoints(): { method: string; path: string; operationId: string }[] {
  const doc = JSON.parse(readFileSync(SPEC_PATH, "utf8")) as {
    paths: Record<string, Record<string, SpecOperation>>;
  };
  const methods = ["get", "post", "put", "patch", "delete", "head", "options"];
  const out: { method: string; path: string; operationId: string }[] = [];
  for (const [path, operations] of Object.entries(doc.paths)) {
    for (const method of methods) {
      const operation = operations[method];
      if (operation && typeof operation === "object") {
        out.push({ method: method.toUpperCase(), path, operationId: operation.operationId ?? `${method}_${path}` });
      }
    }
  }
  return out;
}

test("SDK and MCP catalogues cover 100% of the OpenAPI operations", () => {
  const expected = specEndpoints();
  expect(expected.length).toBe(144);

  const sdkKeys = new Set(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`));
  const mcpKeys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
  for (const endpoint of expected) {
    const key = `${endpoint.method} ${endpoint.path}`;
    expect(sdkKeys.has(key)).toBe(true);
    expect(mcpKeys.has(key)).toBe(true);
  }
  expect(sdkKeys.size).toBe(expected.length);
  expect(mcpKeys.size).toBe(expected.length);
});

test("endpoint inventory snapshot matches the OpenAPI document", () => {
  const inventory = JSON.parse(readFileSync(INVENTORY_PATH, "utf8")) as InventoryEntry[];
  const expected = specEndpoints();
  expect(inventory.length).toBe(expected.length);
  for (const [index, endpoint] of expected.entries()) {
    expect(inventory[index]?.method).toBe(endpoint.method);
    expect(inventory[index]?.path).toBe(endpoint.path);
    expect(inventory[index]?.operationId).toBe(endpoint.operationId);
  }
});
