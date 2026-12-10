import { expect, test } from "bun:test";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { SDK_ENDPOINTS } from "../src/client";

const SLUG = "apisguru-apis-apple.com-app-store-connect-1.4.1-openapi";
const METHODS = ["get", "post", "put", "patch", "delete", "head", "options"] as const;

interface SpecOperation {
  operationId?: string;
}

interface SpecDocument {
  paths?: Record<string, Record<string, SpecOperation | undefined>>;
}

/** Locates the validated OpenAPI document in the monorepo's `specs/valid`. */
function findSpec(): string | undefined {
  let dir = path.dirname(fileURLToPath(import.meta.url));
  for (let depth = 0; depth < 6; depth += 1) {
    const candidate = path.join(dir, "specs", "valid", `${SLUG}.json`);
    if (fs.existsSync(candidate)) {
      return candidate;
    }
    dir = path.dirname(dir);
  }
  return undefined;
}

test("SDK_ENDPOINTS covers every operation of the validated OpenAPI document", () => {
  const specPath = findSpec();
  if (!specPath) {
    expect(SDK_ENDPOINTS.length).toBe(252);
    return;
  }
  const doc = JSON.parse(fs.readFileSync(specPath, "utf8")) as SpecDocument;
  const expected: string[] = [];
  for (const [p, ops] of Object.entries(doc.paths ?? {})) {
    for (const method of METHODS) {
      if (ops[method]) {
        expected.push(`${method.toUpperCase()} ${p}`);
      }
    }
  }
  expect(expected.length).toBeGreaterThan(0);
  expect([...SDK_ENDPOINTS.map((ep) => `${ep.method} ${ep.path}`)].sort()).toEqual(expected.sort());
});
