import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { ENDPOINT_TABLE } from "../src/endpoints";

const SPEC_URL = new URL("../../../specs/valid/apisguru-apis-stripe.com-2022-11-15-openapi.json", import.meta.url);
const METHODS = ["get", "post", "put", "patch", "delete", "head", "options"];

interface PathItem {
  [method: string]: unknown;
}

test("ENDPOINT_TABLE matches every operation of the OpenAPI document", () => {
  const doc = JSON.parse(readFileSync(SPEC_URL, "utf8")) as { paths?: Record<string, PathItem> };
  const expected: string[] = [];
  for (const [path, ops] of Object.entries(doc.paths ?? {})) {
    if (!ops || typeof ops !== "object") continue;
    for (const method of METHODS) {
      const op = ops[method];
      if (op && typeof op === "object") {
        expected.push(`${method.toUpperCase()} ${path}`);
      }
    }
  }
  const actual = ENDPOINT_TABLE.map(([method, path]) => `${method} ${path}`);
  expect(expected.length).toBeGreaterThan(0);
  expect(new Set(actual)).toEqual(new Set(expected));
  expect(actual).toHaveLength(expected.length);
});
