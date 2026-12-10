import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { SDK_ENDPOINTS } from "../src/client";
import { ROUTE_MANIFEST } from "../src/routes";

interface SpecDoc {
  paths?: Record<string, Record<string, unknown>>;
}

const SPEC_URL = new URL(
  "../../../specs/valid/apisguru-apis-github.com-ghes-3.0-1.1.4-openapi.json",
  import.meta.url
);
const METHODS = ["get", "post", "put", "patch", "delete", "head", "options"];

/** Recompute the expected manifest lines directly from the OpenAPI document. */
function expectedManifestLines(): string[] {
  const doc = JSON.parse(readFileSync(fileURLToPath(SPEC_URL), "utf8")) as SpecDoc;
  const lines: string[] = [];
  for (const [path, operations] of Object.entries(doc.paths ?? {})) {
    if (!operations || typeof operations !== "object") continue;
    const methods = METHODS.filter(
      (method) => operations[method] !== undefined && typeof operations[method] === "object"
    ).map((method) => method.toUpperCase());
    if (methods.length > 0) lines.push(`${path} ${methods.join(",")}`);
  }
  return lines;
}

describe("generated route manifest", () => {
  test("is up to date with the OpenAPI document", () => {
    expect(ROUTE_MANIFEST.split("\n")).toEqual(expectedManifestLines());
  });

  test("has one unique entry per (METHOD, path) pair", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(SDK_ENDPOINTS.length).toBe(674);
  });
});
