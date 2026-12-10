import { expect, test } from "bun:test";
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

interface SpecSchema {
  type?: string;
}

interface SpecParam {
  name?: string;
  in?: string;
  required?: boolean;
  schema?: SpecSchema;
}

interface SpecOperation {
  operationId?: string;
  parameters?: SpecParam[];
}

interface SpecDoc {
  paths?: Record<string, Record<string, SpecOperation>>;
}

const METHODS = ["get", "post", "put", "patch", "delete", "head", "options"] as const;

interface HarvestedParam {
  name: string;
  required: boolean;
  types: string[];
}

interface HarvestedPath {
  path: string;
  methods: string[];
  params: HarvestedParam[];
}

test("harvests the OpenAPI operation surface", () => {
  const specPath = path.join(
    import.meta.dir,
    "..",
    "..",
    "..",
    "specs",
    "valid",
    "apisguru-apis-amazonaws.com-neptune-2014-10-31-openapi.json"
  );
  const doc = JSON.parse(readFileSync(specPath, "utf8")) as SpecDoc;
  const harvested: HarvestedPath[] = [];
  for (const [p, ops] of Object.entries(doc.paths ?? {})) {
    const methods: string[] = [];
    const params = new Map<string, HarvestedParam>();
    for (const m of METHODS) {
      const op = ops[m];
      if (op === undefined) continue;
      methods.push(m.toUpperCase());
      for (const param of op.parameters ?? []) {
        if (param.name === undefined || param.in !== "query") continue;
        if (param.name === "Action" || param.name === "Version") continue;
        const type = param.schema?.type ?? "object";
        const existing = params.get(param.name);
        if (existing === undefined) {
          params.set(param.name, {
            name: param.name,
            required: param.required === true,
            types: [type],
          });
        } else if (!existing.types.includes(type)) {
          existing.types.push(type);
        }
      }
    }
    harvested.push({ path: p, methods, params: [...params.values()] });
  }
  writeFileSync(
    path.join(import.meta.dir, "operations.fixture.json"),
    JSON.stringify(harvested, null, 1)
  );
  expect(harvested.length).toBeGreaterThan(0);
});
