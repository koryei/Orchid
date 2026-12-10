import { expect, test } from "bun:test";
import fs from "node:fs";
import path from "node:path";
import { SDK_ENDPOINTS } from "../src/endpoints";

interface SpecDoc {
  paths?: Record<string, Record<string, unknown>>;
}

const METHODS = ["get", "post", "put", "patch", "delete", "head", "options"];

test("SDK_ENDPOINTS matches every (METHOD, path) of the OpenAPI document", () => {
  const specPath = path.resolve(
    import.meta.dir,
    "../../../specs/valid/apisguru-apis-mailchimp.com-3.0.55-openapi.json"
  );
  const doc = JSON.parse(fs.readFileSync(specPath, "utf8")) as SpecDoc;
  const expected: string[] = [];
  for (const [endpointPath, rawItem] of Object.entries(doc.paths ?? {})) {
    const item = rawItem as Record<string, unknown>;
    for (const method of METHODS) {
      const op = item[method];
      if (typeof op === "object" && op !== null) {
        expected.push(`${method.toUpperCase()} ${endpointPath}`);
      }
    }
  }
  const actual = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
  expect(expected.length).toBeGreaterThan(0);
  expect(actual).toEqual(expected);
});
