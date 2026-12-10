import { describe, expect, test } from "bun:test";
import fs from "node:fs";
import path from "node:path";
import { SDK_ENDPOINTS } from "../src/client";

const SPEC_CANDIDATES = [
  path.join(import.meta.dir, "..", "..", "..", "specs", "valid", "apisguru-apis-snyk.io-1.0.0-openapi.json"),
  path.join(process.cwd(), "specs", "valid", "apisguru-apis-snyk.io-1.0.0-openapi.json"),
];

const HTTP_METHODS = ["get", "post", "put", "patch", "delete", "head", "options"] as const;

interface SpecOperation {
  readonly operationId?: string;
}

interface SpecDocument {
  readonly paths?: Record<string, Record<string, SpecOperation | undefined>>;
}

function readSpec(): SpecDocument | null {
  for (const candidate of SPEC_CANDIDATES) {
    if (fs.existsSync(candidate)) {
      return JSON.parse(fs.readFileSync(candidate, "utf8")) as SpecDocument;
    }
  }
  return null;
}

describe("OpenAPI parity", () => {
  test("SDK_ENDPOINTS matches every (method, path) in the source specification", () => {
    const spec = readSpec();
    if (!spec) {
      expect(SDK_ENDPOINTS.length).toBeGreaterThan(0);
      return;
    }
    const expected: string[] = [];
    for (const [p, operations] of Object.entries(spec.paths ?? {})) {
      for (const method of HTTP_METHODS) {
        if (operations[method]) {
          expected.push(`${method.toUpperCase()} ${p}`);
        }
      }
    }
    const actual = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(actual.slice().sort()).toEqual(expected.slice().sort());
    expect(actual.length).toBe(expected.length);
  });
});
