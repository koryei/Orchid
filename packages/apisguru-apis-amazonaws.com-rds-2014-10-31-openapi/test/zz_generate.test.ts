import { describe, expect, test } from "bun:test";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { OPERATIONS } from "../src/operations";
import { PARAMS } from "../src/params";

const SLUG = "apisguru-apis-amazonaws.com-rds-2014-10-31-openapi";

interface SpecDocument {
  paths: Record<string, { get?: { parameters?: Array<{ name: string }> } }>;
}

function specPath(): string {
  const candidates = [
    join(process.cwd(), "specs", "valid", `${SLUG}.json`),
    join(import.meta.dir, "..", "..", "..", "specs", "valid", `${SLUG}.json`),
  ];
  for (const candidate of candidates) {
    if (existsSync(candidate)) {
      return candidate;
    }
  }
  return candidates[0] as string;
}

function loadSpec(): SpecDocument {
  return JSON.parse(readFileSync(specPath(), "utf8")) as SpecDocument;
}

function paramNames(path: string, doc: SpecDocument): string[] {
  const item = doc.paths[path];
  return (item?.get?.parameters ?? [])
    .map((p) => p.name)
    .filter((name) => name !== "Action" && name !== "Version")
    .sort();
}

describe("spec drift", () => {
  test("the operation table matches every path in the OpenAPI document", () => {
    const doc = loadSpec();
    const specOperations: string[] = Object.keys(doc.paths).map((p) => p.replace("/#Action=", ""));
    expect([...OPERATIONS].map((op) => String(op)).sort()).toEqual(
      [...new Set(specOperations)].sort()
    );
  });

  test("every declared parameter is captured for its operation", () => {
    const doc = loadSpec();
    for (const [path, item] of Object.entries(doc.paths)) {
      if (!item.get) continue;
      const operation = path.replace("/#Action=", "");
      const modelParams = PARAMS[operation as (typeof OPERATIONS)[number]]
        .map((entry) => entry[0])
        .sort();
      expect(modelParams).toEqual(paramNames(path, doc));
    }
  });
});
