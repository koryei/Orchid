import { describe, expect, test } from "bun:test";
import fs from "node:fs";
import path from "node:path";
import { ENDPOINT_TABLE, SDK_ENDPOINTS } from "../src/endpoints";

const SPEC_PATH = path.join(
  import.meta.dir,
  "..",
  "..",
  "..",
  "specs",
  "valid",
  "apisguru-apis-github.com-ghes-3.2-1.1.4-openapi.json"
);

const METHOD_CODES: Readonly<Record<string, string>> = {
  get: "G",
  post: "P",
  put: "U",
  patch: "A",
  delete: "D",
  head: "H",
  options: "O",
};

function expectedTable(): string[] {
  const doc = JSON.parse(fs.readFileSync(SPEC_PATH, "utf8")) as {
    paths?: Record<string, Record<string, unknown>>;
  };
  const lines: string[] = [];
  for (const [endpointPath, operations] of Object.entries(doc.paths ?? {})) {
    if (!operations || typeof operations !== "object") {
      continue;
    }
    let codes = "";
    for (const [method, code] of Object.entries(METHOD_CODES)) {
      const operation = operations[method];
      if (operation && typeof operation === "object") {
        codes += code;
      }
    }
    if (codes.length > 0) {
      lines.push(`${endpointPath} ${codes}`);
    }
  }
  return lines;
}

describe("endpoint catalogue sync", () => {
  test("matches every (method, path) of the OpenAPI document", () => {
    const expected = expectedTable();
    const actual = ENDPOINT_TABLE.split("\n")
      .map((line) => line.trim())
      .filter(Boolean);
    expect(actual).toEqual(expected);
  });

  test("expands to exactly one endpoint per documented operation", () => {
    const expectedOperations = expectedTable().reduce((total, line) => {
      const codes = line.slice(line.indexOf(" ") + 1);
      return total + codes.length;
    }, 0);
    expect(SDK_ENDPOINTS).toHaveLength(expectedOperations);
    const pairs = new Set(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`));
    expect(pairs.size).toBe(expectedOperations);
    expect(expectedOperations).toBeGreaterThan(0);
  });
});
