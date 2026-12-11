import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import path from "node:path";
import { SDK_ENDPOINTS } from "../src/client";

const SPEC = path.join(process.cwd(), "specs", "valid", "apisguru-apis-zoom.us-2.0.0-openapi.json");
const METHODS = ["get", "post", "put", "patch", "delete", "head", "options"];

interface SpecDoc {
  paths: Record<string, Record<string, { operationId?: string } | undefined>>;
}

function specRows(doc: SpecDoc): string[] {
  const rows: string[] = [];
  for (const [p, ops] of Object.entries(doc.paths)) {
    for (const m of METHODS) {
      const op = ops[m];
      if (!op || typeof op !== "object") continue;
      rows.push(`${m.toUpperCase()} ${p} ${op.operationId ?? `${m}_${p}`}`);
    }
  }
  return rows;
}

test("the endpoint table matches the OpenAPI document exactly", () => {
  const doc = JSON.parse(readFileSync(SPEC, "utf8")) as SpecDoc;
  const expected = specRows(doc);
  expect(expected.length).toBeGreaterThan(0);
  expect(SDK_ENDPOINTS.length).toBe(expected.length);
  const actual = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path} ${e.operationId}`);
  expect(new Set(actual).size).toBe(actual.length);
  for (const row of expected) expect(actual).toContain(row);
});
