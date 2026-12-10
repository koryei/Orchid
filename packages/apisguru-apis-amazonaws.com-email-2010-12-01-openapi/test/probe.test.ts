/**
 * Spec parity guard: every (METHOD, path) declared by the validated OpenAPI
 * document must be reachable through both the SDK manifest and the MCP tool
 * list, and no extra endpoint may be advertised.
 */
import { describe, expect, test } from "bun:test";
import fs from "node:fs";
import path from "node:path";
import { SDK_ENDPOINTS } from "../src/client";
import { MCP_TOOLS } from "../src/mcp";
import { OPERATIONS } from "../src/operations";

const specPath = path.join(
  import.meta.dir,
  "..",
  "..",
  "..",
  "specs",
  "valid",
  "apisguru-apis-amazonaws.com-email-2010-12-01-openapi.json"
);

const METHODS = ["get", "post", "put", "patch", "delete", "head", "options"] as const;

interface SpecDocument {
  paths: Record<string, Record<string, unknown>>;
}

function specKeys(): string[] {
  const doc = JSON.parse(fs.readFileSync(specPath, "utf8")) as SpecDocument;
  const keys: string[] = [];
  for (const [p, item] of Object.entries(doc.paths)) {
    for (const method of METHODS) {
      if (item[method] && typeof item[method] === "object") {
        keys.push(`${method.toUpperCase()} ${p}`);
      }
    }
  }
  return keys;
}

describe("OpenAPI parity", () => {
  test("SDK_ENDPOINTS matches the specification exactly", () => {
    const expected = specKeys().sort();
    expect(expected.length).toBeGreaterThan(0);
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`).sort()).toEqual(expected);
  });

  test("MCP_TOOLS matches the specification exactly", () => {
    const expected = specKeys().sort();
    expect(MCP_TOOLS.map((t) => `${t.method} ${t.path}`).sort()).toEqual(expected);
  });

  test("operation table covers every unique spec path", () => {
    const doc = JSON.parse(fs.readFileSync(specPath, "utf8")) as SpecDocument;
    expect(OPERATIONS.map((op) => `/#Action=${op.action}`).sort()).toEqual(
      Object.keys(doc.paths).sort()
    );
  });
});
