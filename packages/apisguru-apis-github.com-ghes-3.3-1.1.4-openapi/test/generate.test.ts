import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import path from "node:path";

const SPEC = path.resolve(
  import.meta.dir,
  "../../../specs/valid/apisguru-apis-github.com-ghes-3.3-1.1.4-openapi.json"
);

interface PathItem {
  [method: string]: { operationId?: string } | undefined;
}

interface SpecDoc {
  paths: Record<string, PathItem>;
  info: { version: string; title: string };
}

const METHODS = ["get", "post", "put", "patch", "delete", "head", "options"];

describe("OpenAPI spec parity", () => {
  test("SDK_ENDPOINTS covers every (METHOD, path) in the spec exactly once", async () => {
    const doc = JSON.parse(readFileSync(SPEC, "utf8")) as SpecDoc;
    const { SDK_ENDPOINTS } = await import("../src/endpoints");
    const expected: string[] = [];
    for (const [p, ops] of Object.entries(doc.paths)) {
      for (const m of METHODS) {
        if (ops[m]) expected.push(`${m.toUpperCase()} ${p}`);
      }
    }
    expect(expected.length).toBeGreaterThan(500);
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`).sort()).toEqual(
      expected.sort()
    );
    expect(doc.info.version).toBe("1.1.4");
  });
});
