import { expect, test } from "bun:test";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const SLUG = "apisguru-apis-zuora.com-2021-08-20-openapi";
const ROOT = join(import.meta.dir, "..", "..", "..");
const SPEC = join(ROOT, "specs", "valid", `${SLUG}.json`);
const PKG = join(ROOT, "packages", SLUG);

interface Endpoint {
  method: string;
  path: string;
  operationId: string;
}

function specEndpoints(): Endpoint[] {
  const doc = JSON.parse(readFileSync(SPEC, "utf8")) as { paths: Record<string, Record<string, unknown>> };
  const methods = ["get", "post", "put", "patch", "delete", "head", "options"];
  const out: Endpoint[] = [];
  for (const [p, ops] of Object.entries(doc.paths)) {
    for (const m of methods) {
      const op = ops[m] as { operationId?: string } | undefined;
      if (op && typeof op === "object") {
        out.push({ method: m.toUpperCase(), path: p, operationId: op.operationId ?? `${m}_${p}` });
      }
    }
  }
  return out;
}

test("generate endpoint manifest", () => {
  const endpoints = specEndpoints();
  const pathParams = new Map<string, string[]>();
  for (const ep of endpoints) {
    const names = [...ep.path.matchAll(/\{([^}]+)\}/g)].map((m) => m[1] as string);
    if (names.length > 0) {
      pathParams.set(ep.path, names);
    }
  }
  writeFileSync(
    join(PKG, "manifest.txt"),
    [
      `ENDPOINTS ${endpoints.length}`,
      `PATHPARAMS ${JSON.stringify([...pathParams])}`,
      ...endpoints.map((e) => `${e.method} ${e.path} ${e.operationId}`),
    ].join("\n") + "\n"
  );
  expect(endpoints.length).toBeGreaterThan(0);
});
