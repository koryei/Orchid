import { expect, test } from "bun:test";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { SDK_ENDPOINTS } from "../src/client";

const METHODS = ["get", "post", "put", "patch", "delete", "head", "options"];

interface SpecDoc {
  paths: Record<string, Record<string, { operationId?: string }>>;
}

test("src/endpoints.ts stays in sync with the OpenAPI document", () => {
  const here = path.dirname(fileURLToPath(import.meta.url));
  const specPath = path.resolve(here, "../../../specs/valid/apisguru-apis-bunq.com-1.0-openapi.json");
  const doc = JSON.parse(fs.readFileSync(specPath, "utf8")) as SpecDoc;
  const derived: { method: string; path: string; operationId: string }[] = [];
  for (const [p, ops] of Object.entries(doc.paths)) {
    for (const m of METHODS) {
      const op = ops[m];
      if (op && typeof op === "object") {
        derived.push({ method: m.toUpperCase(), path: p, operationId: op.operationId || `${m}_${p}` });
      }
    }
  }
  derived.sort((a, b) => (a.path === b.path ? a.method.localeCompare(b.method) : a.path.localeCompare(b.path)));
  const actual = SDK_ENDPOINTS.map((ep) => ({ method: ep.method, path: ep.path, operationId: ep.operationId }));
  expect(actual).toEqual(derived);
});
