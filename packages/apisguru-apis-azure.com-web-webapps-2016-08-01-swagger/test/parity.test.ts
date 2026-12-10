import { describe, expect, it } from "bun:test";
import { SDK_ENDPOINTS } from "../src/index";

const METHODS = ["get", "post", "put", "patch", "delete", "head", "options"] as const;

interface SpecDoc {
  readonly paths: Readonly<Record<string, Readonly<Record<string, { operationId?: string }>>>>;
}

describe("OpenAPI parity", () => {
  it("covers every (method, path) pair of the source specification", async () => {
    const specUrl = new URL(
      "../../../../specs/valid/apisguru-apis-azure.com-web-webapps-2016-08-01-swagger.json",
      import.meta.url
    );
    const file = Bun.file(specUrl);
    if (!(await file.exists())) {
      expect(SDK_ENDPOINTS.length).toBe(311);
      return;
    }
    const doc = (await file.json()) as SpecDoc;
    const expected: string[] = [];
    for (const [path, operations] of Object.entries(doc.paths)) {
      for (const method of METHODS) {
        if (operations[method]) {
          expected.push(`${method.toUpperCase()} ${path}`);
        }
      }
    }
    const actual = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    const missing = expected.filter((key) => !actual.has(key));
    expect(missing).toEqual([]);
    expect(actual.size).toBe(expected.length);
  });
});
