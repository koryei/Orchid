import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "bun:test";
import { SDK_ENDPOINTS } from "../src/client";

const SPEC = join(
  import.meta.dir,
  "..",
  "..",
  "..",
  "specs",
  "valid",
  "apisguru-apis-amazonaws.com-chime-2018-05-01-openapi.json"
);

const METHODS = ["get", "post", "put", "patch", "delete", "head", "options"] as const;

interface SpecOperation {
  method: string;
  path: string;
  operationId: string;
}

function specOperations(): SpecOperation[] {
  const doc = JSON.parse(readFileSync(SPEC, "utf8")) as {
    paths: Record<string, Record<string, { operationId?: string } | undefined>>;
  };
  const operations: SpecOperation[] = [];
  for (const [path, item] of Object.entries(doc.paths)) {
    for (const method of METHODS) {
      const operation = item[method];
      if (operation && typeof operation === "object") {
        operations.push({
          method: method.toUpperCase(),
          path,
          operationId: operation.operationId ?? `${method}_${path}`,
        });
      }
    }
  }
  return operations;
}

describe("OpenAPI parity", () => {
  test("SDK_ENDPOINTS covers every (METHOD, path) of the Chime spec", () => {
    const expected = specOperations();
    expect(expected.length).toBe(191);
    const actual = new Set(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`));
    const missing = expected.filter((op) => !actual.has(`${op.method} ${op.path}`));
    expect(missing).toEqual([]);
  });

  test("operation ids match the spec exactly", () => {
    const expected = new Map(specOperations().map((op) => [`${op.method} ${op.path}`, op.operationId]));
    const mismatched = SDK_ENDPOINTS.filter(
      (endpoint) => endpoint.operationId !== expected.get(`${endpoint.method} ${endpoint.path}`)
    );
    expect(mismatched).toEqual([]);
  });
});
