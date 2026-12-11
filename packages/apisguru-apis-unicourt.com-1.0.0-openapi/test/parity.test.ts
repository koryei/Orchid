import { describe, expect, test } from "bun:test";
import fs from "node:fs";
import path from "node:path";
import { SDK_ENDPOINTS } from "../src/index";

const specPath = path.resolve(import.meta.dir, "../../../specs/valid/apisguru-apis-unicourt.com-1.0.0-openapi.json");

describe("OpenAPI parity", () => {
  test("every spec operation is in SDK_ENDPOINTS", () => {
    const doc = JSON.parse(fs.readFileSync(specPath, "utf8")) as { paths: Record<string, Record<string, unknown>> };
    const methods = ["get", "post", "put", "patch", "delete", "head", "options"];
    const have = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    const missing: string[] = [];
    let total = 0;
    for (const [p, ops] of Object.entries(doc.paths)) {
      for (const m of methods) {
        if (!ops[m]) continue;
        total++;
        const key = `${m.toUpperCase()} ${p}`;
        if (!have.has(key)) missing.push(key);
      }
    }
    expect(total).toBe(158);
    expect(missing).toEqual([]);
  });
});
