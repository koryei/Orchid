import { expect, test } from "bun:test";
import fs from "node:fs";
import path from "node:path";

import { GENERATED_OPERATIONS } from "../src/endpoints.generated";

const specPath = path.resolve(
  import.meta.dir,
  "../../../specs/valid/apisguru-apis-here.com-tracking-2.1.192-openapi.json"
);

const METHODS = ["get", "post", "put", "patch", "delete", "head", "options"] as const;

interface Expected {
  method: string;
  path: string;
  operationId: string;
}

function computeExpected(): Expected[] {
  const doc = JSON.parse(fs.readFileSync(specPath, "utf8")) as {
    paths: Record<string, Record<string, unknown>>;
  };
  const ops: Expected[] = [];
  for (const [p, item] of Object.entries(doc.paths)) {
    for (const m of METHODS) {
      const op = item[m];
      if (!op || typeof op !== "object") continue;
      const operationId = (op as { operationId?: string }).operationId ?? `${m}_${p}`;
      ops.push({ method: m.toUpperCase(), path: p, operationId });
    }
  }
  ops.sort((a, b) => (a.path === b.path ? a.method.localeCompare(b.method) : a.path.localeCompare(b.path)));
  return ops;
}

test("the committed manifest is deterministic codegen output of the OpenAPI document", () => {
  const expected = computeExpected();
  const actual = GENERATED_OPERATIONS.map((o) => ({
    method: o.method,
    path: o.path,
    operationId: o.operationId,
  }));
  expect(actual).toEqual(expected);
});
