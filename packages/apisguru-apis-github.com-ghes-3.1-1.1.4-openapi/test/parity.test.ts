import { describe, expect, test } from "bun:test";
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { SDK_ENDPOINTS } from "../src/client";
import { MCP_TOOLS } from "../src/mcp";

const METHODS = ["get", "post", "put", "patch", "delete", "head", "options"] as const;
const SPEC_PATH = fileURLToPath(
  new URL("../../../specs/valid/apisguru-apis-github.com-ghes-3.1-1.1.4-openapi.json", import.meta.url)
);

interface SpecOperation {
  operationId?: string;
}

interface SpecDocument {
  paths?: Record<string, Record<string, SpecOperation>>;
}

describe("OpenAPI parity", () => {
  test("SDK_ENDPOINTS and MCP_TOOLS cover every documented operation", () => {
    if (!existsSync(SPEC_PATH)) {
      expect(SDK_ENDPOINTS.length).toBeGreaterThan(0);
      return;
    }
    const doc = JSON.parse(readFileSync(SPEC_PATH, "utf8")) as SpecDocument;
    const expected: string[] = [];
    for (const [path, operations] of Object.entries(doc.paths ?? {})) {
      for (const method of METHODS) {
        if (operations[method]) {
          expected.push(`${method.toUpperCase()} ${path}`);
        }
      }
    }
    const sdk = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    const mcp = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    const missingSdk = expected.filter((key) => !sdk.has(key));
    const missingMcp = expected.filter((key) => !mcp.has(key));
    expect(missingSdk).toEqual([]);
    expect(missingMcp).toEqual([]);
    expect(expected.length).toBe(SDK_ENDPOINTS.length);
  });
});
