import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import path from "node:path";
import { SDK_ENDPOINTS } from "../src/client";

const METHODS = ["get", "post", "put", "patch", "delete", "head", "options"] as const;

interface OperationShape {
  operationId?: string;
}

const specPath = path.join(
  process.cwd(),
  "specs",
  "valid",
  "apisguru-apis-amazonaws.com-quicksight-2018-04-01-openapi.json"
);
const snapshotPath = path.join(import.meta.dir, "spec-endpoints.txt");

function readSpecEndpoints(): string[] {
  const doc = JSON.parse(readFileSync(specPath, "utf8")) as {
    paths: Record<string, Record<string, OperationShape | undefined>>;
  };
  const lines: string[] = [];
  for (const [p, ops] of Object.entries(doc.paths)) {
    for (const m of METHODS) {
      const op = ops[m];
      if (op) lines.push(`${m.toUpperCase()} ${p} ${op.operationId ?? `${m}_${p}`}`);
    }
  }
  return lines;
}

describe("OpenAPI spec snapshot", () => {
  test("SDK_ENDPOINTS mirrors the OpenAPI operations in document order", () => {
    const specLines = readSpecEndpoints();
    const sdkLines = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path} ${e.operationId}`);
    expect(sdkLines).toEqual(specLines);
    expect(specLines.length).toBe(161);
  });

  test("recorded spec-endpoints.txt stays in sync with the OpenAPI document", () => {
    const recorded = readFileSync(snapshotPath, "utf8").split(/\r?\n/).filter(Boolean);
    expect(recorded).toEqual(readSpecEndpoints());
  });
});
