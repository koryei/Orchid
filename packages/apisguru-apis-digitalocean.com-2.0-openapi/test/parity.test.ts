import { describe, expect, test } from "bun:test";
import fs from "node:fs";
import path from "node:path";
import { SDK_ENDPOINTS } from "../src/client";
import { MCP_TOOLS } from "../src/mcp";

const SLUG = "apisguru-apis-digitalocean.com-2.0-openapi";
const HTTP_METHODS = ["get", "post", "put", "patch", "delete", "head", "options"] as const;

interface SpecShape {
  paths?: Record<string, Record<string, { operationId?: string } | undefined>>;
}

function specEndpoints(): string[] {
  const specPath = path.join(process.cwd(), "specs", "valid", `${SLUG}.json`);
  const doc = JSON.parse(fs.readFileSync(specPath, "utf8")) as SpecShape;
  const keys: string[] = [];
  for (const [route, operations] of Object.entries(doc.paths ?? {})) {
    for (const method of HTTP_METHODS) {
      if (operations?.[method]) {
        keys.push(`${method.toUpperCase()} ${route}`);
      }
    }
  }
  return keys;
}

describe("OpenAPI parity", () => {
  test("SDK_ENDPOINTS covers every (METHOD, path) in the spec", () => {
    const expected = specEndpoints();
    expect(expected.length).toBeGreaterThan(0);
    const actual = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect([...actual].sort()).toEqual([...expected].sort());
  });

  test("MCP_TOOLS covers every (METHOD, path) in the spec", () => {
    const expected = specEndpoints();
    const actual = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect([...actual].sort()).toEqual([...expected].sort());
  });

  test("operation ids are unique and non-empty across both outputs", () => {
    const sdkIds = SDK_ENDPOINTS.map((entry) => entry.operationId);
    const toolNames = MCP_TOOLS.map((tool) => tool.name);
    expect(sdkIds.every((id) => id.length > 0)).toBe(true);
    expect(new Set(sdkIds).size).toBe(sdkIds.length);
    expect(new Set(toolNames).size).toBe(toolNames.length);
  });
});
