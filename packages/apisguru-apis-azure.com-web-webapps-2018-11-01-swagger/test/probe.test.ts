import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import path from "node:path";
import { SDK_ENDPOINTS } from "../src/client";
import { MCP_TOOLS } from "../src/mcp";

interface SpecDoc {
  paths?: Record<string, Record<string, unknown>>;
}

const HTTP_METHODS = ["get", "post", "put", "patch", "delete", "head", "options"] as const;

function specEndpoints(): string[] {
  const specPath = path.join(
    import.meta.dir,
    "..",
    "..",
    "..",
    "specs",
    "valid",
    "apisguru-apis-azure.com-web-webapps-2018-11-01-swagger.json"
  );
  const doc = JSON.parse(readFileSync(specPath, "utf8")) as SpecDoc;
  const keys: string[] = [];
  for (const [endpointPath, operations] of Object.entries(doc.paths ?? {})) {
    for (const method of HTTP_METHODS) {
      const operation = operations[method];
      if (operation && typeof operation === "object") {
        keys.push(`${method.toUpperCase()} ${endpointPath}`);
      }
    }
  }
  return keys;
}

describe("OpenAPI parity against the source document", () => {
  test("SDK_ENDPOINTS covers every (METHOD, path) exactly once", () => {
    const expected = specEndpoints();
    expect(expected.length).toBe(349);
    const actual = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(actual.slice().sort()).toEqual(expected.slice().sort());
  });

  test("MCP_TOOLS covers every (METHOD, path) exactly once", () => {
    const expected = specEndpoints();
    const actual = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(actual.slice().sort()).toEqual(expected.slice().sort());
  });
});
