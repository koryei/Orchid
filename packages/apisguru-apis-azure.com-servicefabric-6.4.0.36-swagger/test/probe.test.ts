import { expect, test } from "bun:test";
import fs from "node:fs";
import path from "node:path";
import { SDK_ENDPOINTS } from "../src/client";

const METHODS = ["get", "post", "put", "patch", "delete", "head", "options"];

test("SDK_ENDPOINTS matches every (METHOD, path) of the OpenAPI document", () => {
  const specPath = path.resolve(
    import.meta.dir,
    "../../..",
    "specs",
    "valid",
    "apisguru-apis-azure.com-servicefabric-6.4.0.36-swagger.json"
  );
  const doc = JSON.parse(fs.readFileSync(specPath, "utf8")) as {
    paths: Record<string, Record<string, { operationId?: string } | undefined>>;
  };
  const expected: string[] = [];
  for (const [p, ops] of Object.entries(doc.paths)) {
    for (const m of METHODS) {
      if (ops[m]) {
        expected.push(`${m.toUpperCase()} ${p}`);
      }
    }
  }
  const actual = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
  expect(actual.length).toBe(expected.length);
  expect(new Set(actual)).toEqual(new Set(expected));
  for (const endpoint of SDK_ENDPOINTS) {
    expect(endpoint.operationId.length).toBeGreaterThan(0);
  }
});
