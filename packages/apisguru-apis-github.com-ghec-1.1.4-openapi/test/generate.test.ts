import { describe, expect, test } from "bun:test";
import fs from "node:fs";
import path from "node:path";
import { SDK_ENDPOINTS } from "../src/endpoints";
import { OPERATION_PARAMS } from "../src/operation-params";

const SPEC = path.resolve(
  import.meta.dir,
  "../../../specs/valid/apisguru-apis-github.com-ghec-1.1.4-openapi.json"
);
const METHODS = ["get", "post", "put", "patch", "delete", "head", "options"];

interface SpecParameter {
  name?: string;
  in?: string;
  $ref?: string;
}

interface SpecOperation {
  operationId?: string;
  parameters?: SpecParameter[];
  requestBody?: unknown;
}

interface SpecDoc {
  paths?: Record<string, Record<string, SpecOperation | undefined>>;
  components?: { parameters?: Record<string, SpecParameter> };
}

const doc: SpecDoc = JSON.parse(fs.readFileSync(SPEC, "utf8"));
const sharedParameters = doc.components?.parameters ?? {};

const specOperations: { key: string; operationId: string; query: string[]; hasBody: boolean }[] = [];
for (const [specPath, ops] of Object.entries(doc.paths ?? {})) {
  if (!ops) continue;
  for (const method of METHODS) {
    const op = ops[method];
    if (!op) continue;
    const query: string[] = [];
    for (const raw of op.parameters ?? []) {
      const param = raw.$ref ? sharedParameters[raw.$ref.split("/").pop() ?? ""] : raw;
      if (param?.in === "query" && param.name && !query.includes(param.name)) {
        query.push(param.name);
      }
    }
    specOperations.push({
      key: `${method.toUpperCase()} ${specPath}`,
      operationId: op.operationId ?? `${method}_${specPath}`,
      query,
      hasBody: op.requestBody !== undefined,
    });
  }
}

describe("generated manifest parity with the OpenAPI document", () => {
  test("SDK_ENDPOINTS matches every (method, path) of the spec in document order", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual(
      specOperations.map((op) => op.key)
    );
  });

  test("operation ids are carried over from the spec", () => {
    const byKey = new Map(specOperations.map((op) => [op.key, op.operationId]));
    for (const entry of SDK_ENDPOINTS) {
      const expected = byKey.get(`${entry.method} ${entry.path}`) ?? "";
      expect(entry.operationId).toBe(expected.replace(/\s+/g, "-").replace(/`/g, "'"));
    }
  });

  test("OPERATION_PARAMS has exactly one entry per operation with matching query names", () => {
    expect(Object.keys(OPERATION_PARAMS)).toHaveLength(specOperations.length);
    for (const op of specOperations) {
      const meta = OPERATION_PARAMS[op.key];
      expect(meta).toBeDefined();
      expect([...(meta?.query ?? [])]).toEqual(op.query);
      expect(meta?.hasBody).toBe(op.hasBody);
    }
  });
});
