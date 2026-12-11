import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import path from "node:path";
import { OPERATION_FIELDS } from "../src/operations";

interface SpecNode {
  $ref?: string;
  allOf?: SpecNode[];
  properties?: Record<string, SpecNode>;
  required?: string[];
}

interface OperationNode extends SpecNode {
  operationId?: string;
  requestBody?: { content?: Record<string, { schema?: SpecNode }> };
}

interface SpecDoc {
  paths: Record<string, Record<string, OperationNode | undefined>>;
  components?: { schemas?: Record<string, SpecNode> };
}

const METHODS = ["get", "post", "put", "patch", "delete", "head", "options"];

function resolve(schemas: Record<string, SpecNode>, node: SpecNode | undefined): SpecNode {
  if (!node) return {};
  const out: SpecNode = {};
  if (node.$ref) {
    const name = node.$ref.split("/").pop() ?? "";
    Object.assign(out, resolve(schemas, schemas[name]));
  }
  for (const sub of node.allOf ?? []) Object.assign(out, resolve(schemas, sub));
  if (node.properties) out.properties = node.properties;
  if (node.required) out.required = node.required;
  return out;
}

function specRequiredFields(): Map<string, string[]> {
  const specPath = path.join(
    import.meta.dir,
    "..",
    "..",
    "..",
    "specs",
    "valid",
    "apisguru-apis-amazonaws.com-gamelift-2015-10-01-openapi.json"
  );
  const doc = JSON.parse(readFileSync(specPath, "utf8")) as SpecDoc;
  const schemas = doc.components?.schemas ?? {};
  const result = new Map<string, string[]>();
  for (const ops of Object.values(doc.paths)) {
    for (const m of METHODS) {
      const op = ops[m];
      if (!op?.operationId) continue;
      const body = resolve(schemas, op.requestBody?.content?.["application/json"]?.schema);
      result.set(op.operationId, [...(body.required ?? [])].sort());
    }
  }
  return result;
}

function fieldsFor(operation: string): { required: string[]; optional: string[] } | undefined {
  const row = OPERATION_FIELDS.find((entry) => entry[0] === operation);
  if (!row) return undefined;
  const split = (value: string): string[] =>
    value.length === 0 ? [] : value.split(",").map((spec) => spec.split(":")[0] ?? "");
  return { required: split(row[1]).sort(), optional: split(row[2]) };
}

describe("operation inventory", () => {
  const spec = specRequiredFields();

  test("every spec operation is described exactly once", () => {
    expect(OPERATION_FIELDS.length).toBe(spec.size);
    expect(new Set(OPERATION_FIELDS.map((row) => row[0])).size).toBe(OPERATION_FIELDS.length);
  });

  test("required request fields match the OpenAPI request schemas", () => {
    const mismatches: string[] = [];
    for (const [operation, required] of spec) {
      const entry = fieldsFor(operation);
      if (!entry) {
        mismatches.push(`${operation}: missing from inventory`);
        continue;
      }
      if (entry.required.join(",") !== required.join(",")) {
        mismatches.push(`${operation}: ${entry.required.join(",")} != ${required.join(",")}`);
      }
    }
    expect(mismatches).toEqual([]);
  });

  test("no field is listed both as required and optional", () => {
    const overlaps: string[] = [];
    for (const [operation, required, optional] of OPERATION_FIELDS) {
      const entry = fieldsFor(operation);
      const optionalNames = entry?.optional ?? [];
      for (const name of required.length === 0 ? [] : required.split(",").map((s) => s.split(":")[0])) {
        if (optionalNames.includes(name ?? "")) overlaps.push(`${operation}.${name}`);
      }
    }
    expect(overlaps).toEqual([]);
  });
});
