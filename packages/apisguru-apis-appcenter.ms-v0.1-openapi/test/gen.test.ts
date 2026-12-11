import { describe, expect, test } from "bun:test";
import fs from "node:fs";
import path from "node:path";
import { SDK_ENDPOINTS } from "../src/endpoints";

const ROOT = path.resolve(import.meta.dir, "..", "..", "..");
const SPEC_PATH = path.join(ROOT, "specs", "valid", "apisguru-apis-appcenter.ms-v0.1-openapi.json");
const INDEX_PATH = path.resolve(import.meta.dir, "..", "endpoints.generated.txt");
const METHODS = ["get", "post", "put", "patch", "delete", "head", "options"];

interface SpecDoc {
  readonly paths?: Record<string, Record<string, unknown>>;
}

function specKeys(): string[] {
  const doc = JSON.parse(fs.readFileSync(SPEC_PATH, "utf8")) as SpecDoc;
  const keys: string[] = [];
  for (const [p, ops] of Object.entries(doc.paths ?? {})) {
    for (const m of METHODS) {
      if (ops[m] && typeof ops[m] === "object") {
        keys.push(`${m.toUpperCase()} ${p}`);
      }
    }
  }
  return keys.sort();
}

describe("SDK_ENDPOINTS manifest", () => {
  test("covers 100% of the OpenAPI operations", () => {
    const expected = specKeys();
    const actual = SDK_ENDPOINTS.map((e) => `${e.method.toUpperCase()} ${e.path}`).sort();
    expect(actual).toEqual(expected);
    expect(actual.length).toBe(352);
  });

  test("is unique and every entry carries an operation id", () => {
    const keys = SDK_ENDPOINTS.map((e) => `${e.method.toUpperCase()} ${e.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.method).toBe(endpoint.method.toUpperCase());
      expect(endpoint.operationId.length).toBeGreaterThan(0);
    }
  });

  test("endpoints.generated.txt matches the manifest", () => {
    const index = fs.readFileSync(INDEX_PATH, "utf8").trim().split("\n");
    expect(index[0]).toBe(`# ${SDK_ENDPOINTS.length} App Center operations (METHOD path operationId)`);
    const listed = index.slice(1);
    expect(listed.length).toBe(SDK_ENDPOINTS.length);
    SDK_ENDPOINTS.forEach((endpoint, i) => {
      expect(listed[i]).toBe(`${endpoint.method} ${endpoint.path} ${endpoint.operationId}`);
    });
  });
});
