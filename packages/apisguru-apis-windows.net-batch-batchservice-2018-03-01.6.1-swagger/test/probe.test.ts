import { describe, expect, test } from "bun:test";
import fs from "node:fs";
import path from "node:path";
import { SDK_ENDPOINTS } from "../src/client.js";
import { MCP_TOOLS } from "../src/mcp.js";

const SPEC_PATH = path.join(import.meta.dir, "..", "..", "..", "specs", "valid", "apisguru-apis-windows.net-batch-batchservice-2018-03-01.6.1-swagger.json");
const DOC_PATH = path.join(import.meta.dir, "endpoints.txt");

interface SpecParam {
  in?: string;
  name?: string;
  $ref?: string;
}

interface SpecOperation {
  operationId?: string;
  parameters?: SpecParam[];
  requestBody?: unknown;
}

interface SpecDoc {
  paths: Record<string, Record<string, SpecOperation>>;
  components: { parameters: Record<string, SpecParam> };
}

function loadSpec(): SpecDoc {
  return JSON.parse(fs.readFileSync(SPEC_PATH, "utf8")) as SpecDoc;
}

const METHODS = ["get", "post", "put", "patch", "delete", "head", "options"];

function specOperations() {
  const doc = loadSpec();
  const out: Array<{ operationId: string; method: string; path: string; op: SpecOperation }> = [];
  for (const [p, ops] of Object.entries(doc.paths)) {
    for (const m of METHODS) {
      const op = ops[m];
      if (op) out.push({ operationId: op.operationId ?? `${m}_${p}`, method: m.toUpperCase(), path: p, op });
    }
  }
  return out;
}

describe("spec documentation", () => {
  test("endpoints.txt documents every operation with its method and path", () => {
    const doc = fs.readFileSync(DOC_PATH, "utf8");
    const ops = specOperations();
    expect(ops.length).toBe(77);
    for (const entry of ops) {
      expect(doc).toContain(`${entry.operationId} | ${entry.method} | ${entry.path} |`);
    }
  });

  test("endpoints.txt records required path parameters for every templated path", () => {
    const doc = loadSpec();
    const docLines = fs.readFileSync(DOC_PATH, "utf8").split("\n");
    for (const entry of specOperations()) {
      const pathParams = (entry.op.parameters ?? [])
        .map((raw) => (raw.$ref ? (doc.components.parameters[raw.$ref.split("/").pop() ?? ""] ?? {}) : raw))
        .filter((prm) => prm.in === "path")
        .map((prm) => prm.name ?? "");
      if (pathParams.length === 0) continue;
      const line = docLines.find((candidate) => candidate.startsWith(`${entry.operationId} |`));
      expect(line).toBeDefined();
      for (const param of pathParams) {
        expect(line).toContain(`${param}*`);
      }
    }
  });

  test("SDK and MCP manifests agree on operation ids", () => {
    const sdkIds = new Set(SDK_ENDPOINTS.map((e) => e.operationId));
    const mcpIds = new Set(MCP_TOOLS.map((t) => t.operationId));
    const specIds = specOperations().map((e) => e.operationId);
    for (const id of specIds) {
      expect(sdkIds.has(id)).toBe(true);
      expect(mcpIds.has(id)).toBe(true);
    }
  });
});
