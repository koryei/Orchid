/**
 * Generator invariants: re-derives path/query parameters from the OpenAPI
 * document and checks the generated `TOOL_RECORDS` match it exactly.
 */
import { expect, test } from "bun:test";
import { TOOL_RECORDS } from "../src/index";

const SLUG = "apisguru-apis-github.com-ghes-3.8-1.1.4-openapi";
const DOC_PATH = `${import.meta.dir}/../../../specs/valid/${SLUG}.json`;

interface ParameterSpec {
  in?: string;
  name?: string;
  $ref?: string;
}

interface OperationSpec {
  operationId?: string;
  parameters?: ParameterSpec[];
  requestBody?: unknown;
}

interface PathItemSpec {
  parameters?: ParameterSpec[];
  get?: OperationSpec;
  post?: OperationSpec;
  put?: OperationSpec;
  patch?: OperationSpec;
  delete?: OperationSpec;
  head?: OperationSpec;
  options?: OperationSpec;
}

interface DocumentSpec {
  paths?: Record<string, PathItemSpec>;
  components?: { parameters?: Record<string, ParameterSpec> };
}

const METHODS = ["get", "post", "put", "patch", "delete", "head", "options"] as const;

test("generated tool records mirror the OpenAPI parameters", async () => {
  const raw = await Bun.file(DOC_PATH).text();
  const doc = JSON.parse(raw) as DocumentSpec;
  const sharedParams = doc.components?.parameters ?? {};
  const resolve = (param: ParameterSpec): ParameterSpec =>
    param.$ref ? sharedParams[param.$ref.replace("#/components/parameters/", "")] ?? param : param;

  const expected: string[] = [];
  for (const [endpointPath, item] of Object.entries(doc.paths ?? {})) {
    for (const method of METHODS) {
      const op = item[method];
      if (!op) continue;
      const params = [...(item.parameters ?? []), ...(op.parameters ?? [])].map(resolve);
      const pathParams = new Set<string>();
      const queryParams = new Set<string>();
      for (const param of params) {
        if (!param.name) continue;
        if (param.in === "path") pathParams.add(param.name);
        if (param.in === "query") queryParams.add(param.name);
      }
      expected.push(
        [
          method.toUpperCase(),
          endpointPath,
          op.operationId ?? `${method}_${endpointPath}`,
          [...pathParams].join(","),
          [...queryParams].join(","),
          op.requestBody ? "1" : "0",
        ].join("|")
      );
    }
  }

  const actual = TOOL_RECORDS.map((record) =>
    [
      record.method,
      record.path,
      record.operationId,
      [...record.pathParams].join(","),
      [...record.queryParams].join(","),
      record.hasBody ? "1" : "0",
    ].join("|")
  );

  expect(actual.length).toBe(expected.length);
  expect(actual).toEqual(expected);
});
