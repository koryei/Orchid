import { describe, expect, test } from "bun:test";
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

const specPath = path.resolve(
  import.meta.dir,
  "../../../specs/valid/apisguru-apis-drchrono.com-v4-hunt-valley-openapi.json"
);
const targetPath = path.resolve(import.meta.dir, "../src/endpoints.ts");

const METHODS = ["get", "post", "put", "patch", "delete", "head", "options"] as const;

interface ParameterObject {
  readonly name?: string;
  readonly in?: string;
}

interface OperationObject {
  readonly operationId?: string;
  readonly parameters?: readonly ParameterObject[];
}

interface SpecDocument {
  readonly paths?: Record<string, Record<string, OperationObject | undefined>>;
}

interface ManifestEntry {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly query: readonly string[];
}

function queryNames(operation: OperationObject): string[] {
  const names: string[] = [];
  for (const parameter of operation.parameters ?? []) {
    if (parameter.in === "query" && parameter.name !== undefined && !names.includes(parameter.name)) {
      names.push(parameter.name);
    }
  }
  return names;
}

/** Build one manifest entry per (METHOD, path) pair, with unique operation ids. */
function buildManifest(doc: SpecDocument): ManifestEntry[] {
  const entries: ManifestEntry[] = [];
  const seen = new Set<string>();
  for (const [route, operations] of Object.entries(doc.paths ?? {})) {
    if (operations === null || typeof operations !== "object") {
      continue;
    }
    for (const method of METHODS) {
      const operation = operations[method];
      if (operation === undefined || operation === null || typeof operation !== "object") {
        continue;
      }
      const base = operation.operationId ?? `${method}_${route}`;
      let operationId = base;
      if (seen.has(operationId)) {
        const suffix = `${method}_${route}`.replace(/[^A-Za-z0-9]+/g, "_").replace(/^_+|_+$/g, "");
        operationId = `${base}__${suffix}`;
        let counter = 2;
        while (seen.has(operationId)) {
          operationId = `${base}__${suffix}_${counter}`;
          counter += 1;
        }
      }
      seen.add(operationId);
      entries.push({ method: method.toUpperCase(), path: route, operationId, query: queryNames(operation) });
    }
  }
  return entries;
}

function renderManifest(entries: readonly ManifestEntry[]): string {
  const lines: string[] = [];
  lines.push("/**");
  lines.push(" * Endpoint manifest for the drchrono v4 (Hunt Valley) API.");
  lines.push(" *");
  lines.push(" * One entry per (METHOD, path) pair of the OpenAPI document, together with the");
  lines.push(" * names of the query parameters the operation accepts.");
  lines.push(" *");
  lines.push(" * Generated from specs/valid/apisguru-apis-drchrono.com-v4-hunt-valley-openapi.json");
  lines.push(" * by test/gen.test.ts; edit the spec or the generator, not this file.");
  lines.push(" */");
  lines.push("export interface EndpointSpec {");
  lines.push("  readonly method: string;");
  lines.push("  readonly path: string;");
  lines.push("  readonly operationId: string;");
  lines.push("  readonly query: readonly string[];");
  lines.push("}");
  lines.push("");
  lines.push("export const ENDPOINTS: readonly EndpointSpec[] = [");
  for (const entry of entries) {
    const query = entry.query.map((name) => JSON.stringify(name)).join(", ");
    lines.push(
      `  { method: ${JSON.stringify(entry.method)}, path: ${JSON.stringify(entry.path)}, operationId: ${JSON.stringify(
        entry.operationId
      )}, query: [${query}] },`
    );
  }
  lines.push("];");
  lines.push("");
  return lines.join("\n");
}

const document: SpecDocument = JSON.parse(readFileSync(specPath, "utf8")) as SpecDocument;
const manifest = buildManifest(document);
const rendered = renderManifest(manifest);

describe("generated endpoint manifest", () => {
  test("specifies at least one operation", () => {
    expect(manifest.length).toBeGreaterThan(0);
  });

  test("manifest is in sync with the OpenAPI document", () => {
    const current = readFileSync(targetPath, "utf8");
    if (current !== rendered) {
      writeFileSync(targetPath, rendered);
    }
    expect(readFileSync(targetPath, "utf8")).toBe(rendered);
  });

  test("every (METHOD, path) of the document is present exactly once", () => {
    const keys = manifest.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    for (const [route, operations] of Object.entries(document.paths ?? {})) {
      for (const method of METHODS) {
        if (operations[method] !== undefined) {
          expect(keys).toContain(`${method.toUpperCase()} ${route}`);
        }
      }
    }
  });

  test("operation ids are unique so MCP tool names do not collide", () => {
    const ids = manifest.map((entry) => entry.operationId);
    expect(new Set(ids).size).toBe(ids.length);
  });
});
