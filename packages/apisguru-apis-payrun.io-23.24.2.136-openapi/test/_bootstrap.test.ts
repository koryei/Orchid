import { expect, test } from "bun:test";
import fs from "node:fs";
import { OPERATIONS } from "../src/operations";

interface SpecOperation {
  operationId?: string;
}

interface SpecDocument {
  paths?: Record<string, Record<string, SpecOperation>>;
}

const METHODS = ["get", "post", "put", "patch", "delete", "head", "options"];

test("src/operations.ts stays in sync with the OpenAPI document", () => {
  const specUrl = new URL("../../../specs/valid/apisguru-apis-payrun.io-23.24.2.136-openapi.json", import.meta.url);
  const doc = JSON.parse(fs.readFileSync(specUrl, "utf8")) as SpecDocument;
  const expected: string[] = [];
  for (const [path, ops] of Object.entries(doc.paths ?? {})) {
    for (const method of METHODS) {
      if (!ops[method]) continue;
      expected.push(`${method.toUpperCase()} ${path}`);
    }
  }
  const actual = OPERATIONS.map((row) => `${row[0]} ${row[1]}`);
  expect([...actual].sort()).toEqual([...expected].sort());
  expect(actual).toHaveLength(expected.length);
});
