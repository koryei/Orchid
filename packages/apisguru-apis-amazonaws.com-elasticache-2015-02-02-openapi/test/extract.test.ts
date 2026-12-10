import { expect, test } from "bun:test";
import fs from "node:fs";
import path from "node:path";
import { SDK_ENDPOINTS } from "../src/client";

interface SpecEndpoint {
  method: string;
  path: string;
  operationId: string;
  awsName: string;
}

/** Snapshot of every (METHOD, path) pair in the OpenAPI document. */
const snapshot: SpecEndpoint[] = JSON.parse(
  fs.readFileSync(path.join(import.meta.dir, "endpoints.gen.json"), "utf8")
) as SpecEndpoint[];

test("SDK_ENDPOINTS matches the OpenAPI endpoint snapshot exactly", () => {
  const expected = snapshot.map((entry) => `${entry.method} ${entry.path}`).sort();
  const actual = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`).sort();
  expect(actual).toEqual(expected);
});

test("every snapshot entry carries an operation id derived from its action", () => {
  for (const entry of snapshot) {
    expect(entry.path).toBe(`/#Action=${entry.awsName}`);
    expect(entry.operationId).toBe(`${entry.method}_${entry.awsName}`);
  }
});
