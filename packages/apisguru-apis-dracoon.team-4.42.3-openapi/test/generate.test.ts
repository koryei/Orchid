import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { ENDPOINT_ROWS } from "../src/endpoints.generated";

const here = dirname(import.meta.path);
const specPath = join(here, "..", "..", "..", "specs", "valid", "apisguru-apis-dracoon.team-4.42.3-openapi.json");
const METHODS = ["get", "post", "put", "patch", "delete", "head", "options"];

test("generated endpoint table is in sync with the OpenAPI document", () => {
  const doc = JSON.parse(readFileSync(specPath, "utf8")) as {
    paths: Record<string, Record<string, { operationId?: string } | undefined>>;
  };
  const expected: string[] = [];
  for (const [route, operations] of Object.entries(doc.paths)) {
    for (const method of METHODS) {
      const operation = operations[method];
      if (operation && typeof operation === "object") {
        expected.push(`${method.toUpperCase()} ${route} ${operation.operationId ?? ""}`);
      }
    }
  }
  const actual = ENDPOINT_ROWS.map((row) => `${row[0]} ${row[1]} ${row[2]}`);
  expect(actual).toEqual(expected);
});
