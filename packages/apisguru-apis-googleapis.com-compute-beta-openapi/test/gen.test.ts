import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import path from "node:path";
import { SDK_ENDPOINTS } from "../src/client";
import { SPEC_OPERATIONS } from "../src/metadata";

const SLUG = "apisguru-apis-googleapis.com-compute-beta-openapi";
const specPath = path.join(import.meta.dir, "..", "..", "..", "specs", "valid", `${SLUG}.json`);

interface SpecParameter {
  name?: string;
  in?: string;
}

interface SpecOperation {
  operationId?: string;
  parameters?: SpecParameter[];
  requestBody?: { content?: Record<string, unknown> };
}

interface SpecDoc {
  paths?: Record<string, Record<string, SpecOperation | undefined> & { parameters?: SpecParameter[] }>;
}

const METHODS = ["get", "post", "put", "patch", "delete", "head", "options"] as const;

describe("generated tables match the OpenAPI document", () => {
  test("every spec operation is present with its operationId and metadata", () => {
    const doc = JSON.parse(readFileSync(specPath, "utf8")) as SpecDoc;
    const byKey = new Map(SPEC_OPERATIONS.map((op) => [`${op.method} ${op.path}`, op]));
    let count = 0;
    for (const [route, item] of Object.entries(doc.paths ?? {})) {
      const shared = Array.isArray(item.parameters) ? item.parameters : [];
      for (const method of METHODS) {
        const candidate = item[method];
        if (!candidate || typeof candidate !== "object") continue;
        count += 1;
        const key = `${method.toUpperCase()} ${route}`;
        const meta = byKey.get(key);
        expect(meta).toBeDefined();
        expect(meta?.operationId).toBe(candidate.operationId ?? `${method}_${route}`);
        expect(meta?.hasBody).toBe(Boolean(candidate.requestBody));
        const params = [...shared, ...(Array.isArray(candidate.parameters) ? candidate.parameters : [])];
        const queryNames = new Set(
          params.filter((param) => param.in === "query" && typeof param.name === "string").map((param) => param.name)
        );
        expect(meta?.queryParams.map((param) => param.name).sort()).toEqual([...queryNames].sort() as string[]);
      }
    }
    expect(count).toBe(SPEC_OPERATIONS.length);
    expect(count).toBe(SDK_ENDPOINTS.length);
  });
});
