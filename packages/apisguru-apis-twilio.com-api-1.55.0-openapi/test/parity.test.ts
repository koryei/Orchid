import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { SDK_ENDPOINTS } from "../src/client";
import { MCP_TOOLS } from "../src/mcp";

interface SpecOperation {
  operationId?: string;
}

interface SpecDoc {
  paths?: Record<string, Record<string, SpecOperation | undefined>>;
}

const METHODS = ["get", "post", "put", "patch", "delete", "head", "options"];

function specEndpoints(): string[] {
  const specPath = join(
    import.meta.dir,
    "..",
    "..",
    "..",
    "specs",
    "valid",
    "apisguru-apis-twilio.com-api-1.55.0-openapi.json"
  );
  const doc = JSON.parse(readFileSync(specPath, "utf8")) as SpecDoc;
  const expected: string[] = [];
  for (const [path, ops] of Object.entries(doc.paths ?? {})) {
    for (const method of METHODS) {
      if (ops[method] && typeof ops[method] === "object") {
        expected.push(`${method.toUpperCase()} ${path}`);
      }
    }
  }
  return expected;
}

describe("OpenAPI parity", () => {
  test("SDK_ENDPOINTS matches every (METHOD, path) in the OpenAPI document", () => {
    const expected = specEndpoints();
    const actual = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(expected.length).toBeGreaterThan(0);
    expect(actual.length).toBe(expected.length);
    expect(new Set(actual)).toEqual(new Set(expected));
  });

  test("MCP_TOOLS matches every (METHOD, path) in the OpenAPI document", () => {
    const expected = specEndpoints();
    const actual = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(actual.length).toBe(expected.length);
    expect(new Set(actual)).toEqual(new Set(expected));
  });

  test("operationIds are preserved from the OpenAPI document", () => {
    const specPath = join(
      import.meta.dir,
      "..",
      "..",
      "..",
      "specs",
      "valid",
      "apisguru-apis-twilio.com-api-1.55.0-openapi.json"
    );
    const doc = JSON.parse(readFileSync(specPath, "utf8")) as SpecDoc;
    const specIds = new Set<string>();
    for (const ops of Object.values(doc.paths ?? {})) {
      for (const method of METHODS) {
        const op = ops[method];
        if (op?.operationId) {
          specIds.add(op.operationId);
        }
      }
    }
    const sdkIds = SDK_ENDPOINTS.map((entry) => entry.operationId);
    expect(sdkIds.length).toBe(specIds.size);
    for (const id of sdkIds) {
      expect(specIds.has(id)).toBe(true);
    }
  });
});
