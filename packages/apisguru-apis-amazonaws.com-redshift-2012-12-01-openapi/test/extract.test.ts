import { describe, expect, test } from "bun:test";
import fs from "node:fs";
import path from "node:path";
import { SDK_ENDPOINTS } from "../src/index.ts";

const SPEC = path.resolve(
  import.meta.dir,
  "../../../specs/valid/apisguru-apis-amazonaws.com-redshift-2012-12-01-openapi.json"
);
const LOCK = path.resolve(import.meta.dir, "..", "spec-endpoints.json");

interface SpecEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

function specEndpoints(): SpecEndpoint[] {
  const doc = JSON.parse(fs.readFileSync(SPEC, "utf8")) as {
    paths: Record<string, Record<string, { operationId?: string }>>;
  };
  const methods = ["get", "post", "put", "patch", "delete", "head", "options"];
  const endpoints: SpecEndpoint[] = [];
  for (const [p, ops] of Object.entries(doc.paths)) {
    for (const m of methods) {
      const op = ops[m];
      if (op) {
        endpoints.push({ method: m.toUpperCase(), path: p, operationId: op.operationId ?? `${m}_${p}` });
      }
    }
  }
  return endpoints;
}

describe("spec endpoint lock", () => {
  test("checked-in lock file matches the OpenAPI spec", () => {
    const locked = JSON.parse(fs.readFileSync(LOCK, "utf8")) as SpecEndpoint[];
    expect(locked).toEqual(specEndpoints());
  });

  test("SDK_ENDPOINTS matches the locked spec endpoints exactly", () => {
    const locked = JSON.parse(fs.readFileSync(LOCK, "utf8")) as SpecEndpoint[];
    const sdk = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path} ${e.operationId}`).sort();
    const expected = locked.map((e) => `${e.method} ${e.path} ${e.operationId}`).sort();
    expect(sdk).toEqual(expected);
  });
});
