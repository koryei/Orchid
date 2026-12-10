import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import path from "node:path";
import { OPERATIONS } from "../src/client.js";

const SPEC = path.join(
  import.meta.dir,
  "..",
  "..",
  "..",
  "specs",
  "valid",
  "apisguru-apis-github.com-api.github.com.2022-11-28-1.1.4-openapi.json"
);

const METHODS: readonly string[] = ["get", "post", "put", "delete", "patch", "head", "options"];

interface OperationLike {
  operationId?: string;
}

interface SpecLike {
  paths?: Record<string, Record<string, OperationLike | undefined>>;
}

function specKeys(): string[] {
  const doc = JSON.parse(readFileSync(SPEC, "utf8")) as SpecLike;
  const keys: string[] = [];
  for (const [p, ops] of Object.entries(doc.paths ?? {})) {
    if (!ops) continue;
    for (const method of METHODS) {
      if (ops[method] && typeof ops[method] === "object") {
        keys.push(`${method.toUpperCase()} ${p}`);
      }
    }
  }
  return keys;
}

describe("OpenAPI parity", () => {
  test("every (METHOD, path) in the spec is exposed by the SDK", () => {
    const expected = specKeys();
    expect(expected.length).toBeGreaterThan(100);
    const remaining = new Map<string, number>();
    for (const [method, p] of OPERATIONS) {
      const key = `${method} ${p}`;
      remaining.set(key, (remaining.get(key) ?? 0) + 1);
    }
    const missing: string[] = [];
    for (const key of expected) {
      const count = remaining.get(key) ?? 0;
      if (count === 0) {
        missing.push(key);
      } else {
        remaining.set(key, count - 1);
      }
    }
    expect(missing).toEqual([]);
  });

  test("operationIds are unique across the manifest", () => {
    const ids = OPERATIONS.map(([, , operationId]) => operationId);
    expect(new Set(ids).size).toBe(ids.length);
  });
});
