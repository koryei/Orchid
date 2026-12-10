import { expect, test } from "bun:test";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { ENDPOINT_SPECS } from "../src/endpoints.js";

const specPath = join(
  import.meta.dir,
  "..",
  "..",
  "..",
  "specs",
  "valid",
  "apisguru-apis-evetech.net-0.8.6-swagger.json",
);

const METHODS = ["get", "post", "put", "patch", "delete", "head", "options"];

function specOperations(): string[] {
  const doc = JSON.parse(readFileSync(specPath, "utf8")) as {
    paths: Record<string, Record<string, { operationId?: string } | undefined>>;
  };
  const out: string[] = [];
  for (const [p, ops] of Object.entries(doc.paths)) {
    for (const m of METHODS) {
      const op = ops[m];
      if (op) out.push(`${m.toUpperCase()} ${p} ${op.operationId ?? ""}`);
    }
  }
  return out;
}

test("manifest matches every operation in the OpenAPI document", () => {
  const spec = specOperations();
  const mine = ENDPOINT_SPECS.map(([m, p, o]) => `${m} ${p} ${o}`);
  const key = (line: string): string => line.split(" ").slice(0, 2).join(" ");
  const mineKeys = new Set(mine.map(key));
  const specKeys = new Set(spec.map(key));
  const missing = spec.filter((line) => !mineKeys.has(key(line)));
  const extra = mine.filter((line) => !specKeys.has(key(line)));
  const badOpId = spec.filter((line) => !mine.includes(line) && mineKeys.has(key(line)));
  writeFileSync(
    join(import.meta.dir, "..", "parity_diff.json"),
    JSON.stringify({ specCount: spec.length, mineCount: mine.length, missing, extra, badOpId }, null, 2),
  );
  expect({ missing, extra, badOpId }).toEqual({ missing: [], extra: [], badOpId: [] });
});
