import { describe, expect, test } from "bun:test";
import path from "node:path";
import { ENDPOINTS } from "../src/endpoints";

interface OperationLike {
  operationId?: string;
}

interface SpecDocument {
  paths: Record<string, Record<string, OperationLike | undefined>>;
}

const HTTP_METHODS = ["get", "post", "put", "patch", "delete", "head", "options"] as const;

describe("spec parity", () => {
  test("the operation table covers every (METHOD, path) in the OpenAPI document", async () => {
    const pkgRoot = path.resolve(import.meta.dir, "..");
    const specPath = path.resolve(pkgRoot, "..", "..", "specs", "valid", "apisguru-apis-docusign.net-v2.1-openapi.json");
    const doc = JSON.parse(await Bun.file(specPath).text()) as SpecDocument;
    const expected: string[] = [];
    for (const [templatePath, operations] of Object.entries(doc.paths)) {
      if (!operations) continue;
      for (const method of HTTP_METHODS) {
        const operation = operations[method];
        if (!operation || typeof operation !== "object") continue;
        expected.push(`${method.toUpperCase()} ${templatePath}`);
      }
    }
    const actual = ENDPOINTS.map(([method, templatePath]) => `${method} ${templatePath}`);
    expect(actual.length).toBe(expected.length);
    expect([...actual].sort()).toEqual([...expected].sort());
  });
});
