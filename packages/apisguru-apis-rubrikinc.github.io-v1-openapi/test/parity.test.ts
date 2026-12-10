import { expect, test } from "bun:test";
import fs from "node:fs";
import path from "node:path";
import { SDK_ENDPOINTS } from "../src/client";

const SPEC = path.join(
  process.cwd(),
  "specs",
  "valid",
  "apisguru-apis-rubrikinc.github.io-v1-openapi.json"
);

const METHODS = ["get", "post", "put", "patch", "delete", "head", "options"];

interface Operation {
  readonly operationId?: string;
}

test("covers 100% of the operations of the OpenAPI document", () => {
  if (!fs.existsSync(SPEC)) {
    return;
  }
  const doc = JSON.parse(fs.readFileSync(SPEC, "utf8")) as {
    paths: Record<string, Record<string, Operation>>;
  };
  const expected: string[] = [];
  for (const [p, ops] of Object.entries(doc.paths)) {
    for (const m of METHODS) {
      const op = ops[m];
      if (op && typeof op === "object") {
        expected.push(`${m.toUpperCase()} ${p}`);
      }
    }
  }
  const actual = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
  expect(actual).toEqual(expected);
});
