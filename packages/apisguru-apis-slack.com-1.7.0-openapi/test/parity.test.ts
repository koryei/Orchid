import { describe, expect, test } from "bun:test";
import fs from "node:fs";
import path from "node:path";
import { SDK_ENDPOINTS } from "../src/client";
import { MCP_TOOLS } from "../src/mcp";

type Json = Record<string, unknown>;

const METHODS = ["get", "post", "put", "patch", "delete", "head", "options"];
const SPEC_PATH = path.resolve(
  import.meta.dir,
  "../../../specs/valid/apisguru-apis-slack.com-1.7.0-openapi.json"
);
const INDEX_PATH = path.join(import.meta.dir, "..", "ENDPOINTS.txt");

interface SpecOperation {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly required: readonly string[];
}

/** Extract every (METHOD, path) operation from the OpenAPI document. */
function readSpecOperations(): SpecOperation[] {
  const doc = JSON.parse(fs.readFileSync(SPEC_PATH, "utf8")) as Json;
  const paths = (doc.paths ?? {}) as Record<string, Record<string, Json | undefined>>;
  const requestBodies = ((doc.components as Json | undefined)?.requestBodies ?? {}) as Record<string, Json>;
  const operations: SpecOperation[] = [];
  for (const [p, item] of Object.entries(paths)) {
    for (const m of METHODS) {
      const op = item[m];
      if (!op) continue;
      const required = new Set<string>();
      for (const param of (op.parameters ?? []) as Array<Json>) {
        if (param.required === true && typeof param.name === "string") required.add(param.name);
      }
      let body = (op.requestBody ?? {}) as Json;
      if (typeof body.$ref === "string") {
        body = requestBodies[body.$ref.split("/").pop() ?? ""] ?? {};
      }
      if (body.required === true) {
        for (const media of Object.values((body.content ?? {}) as Record<string, Json>)) {
          const schema = (media.schema ?? {}) as Json;
          for (const name of (schema.required ?? []) as unknown[]) {
            if (typeof name === "string") required.add(name);
          }
        }
      }
      operations.push({
        method: m.toUpperCase(),
        path: p,
        operationId: typeof op.operationId === "string" ? op.operationId : `${m}_${p}`,
        required: [...required],
      });
    }
  }
  return operations;
}

/** Parse the committed endpoint index (TSV: method, path, operationId, required). */
function readIndex(): SpecOperation[] {
  return fs
    .readFileSync(INDEX_PATH, "utf8")
    .split(/\r?\n/)
    .filter((line) => line.trim().length > 0)
    .map((line) => {
      const [method, p, operationId, required] = line.split("\t");
      return {
        method: method ?? "",
        path: p ?? "",
        operationId: operationId ?? "",
        required: (required ?? "").length > 0 ? (required ?? "").split(",") : [],
      };
    });
}

describe("OpenAPI parity", () => {
  const specOps = readSpecOperations();
  const specTriples = specOps.map((op) => ({ method: op.method, path: op.path, operationId: op.operationId }));

  test("the spec contains the full Slack Web API surface", () => {
    expect(specOps.length).toBe(174);
    expect(specOps.every((op) => op.path.startsWith("/"))).toBe(true);
  });

  test("the committed endpoint index matches the spec exactly", () => {
    expect(readIndex()).toEqual(specOps);
  });

  test("SDK_ENDPOINTS covers every spec operation with its operationId", () => {
    const sdk = SDK_ENDPOINTS.map((endpoint) => ({
      method: endpoint.method,
      path: endpoint.path,
      operationId: endpoint.operationId,
    }));
    expect(sdk).toEqual(specTriples);
  });

  test("SDK_ENDPOINTS records the required parameters of each operation", () => {
    for (const op of specOps) {
      const endpoint = SDK_ENDPOINTS.find((entry) => entry.operationId === op.operationId);
      if (!endpoint) throw new Error(`missing SDK endpoint ${op.operationId}`);
      expect([...endpoint.required]).toEqual([...op.required]);
    }
  });

  test("MCP_TOOLS covers every spec operation with an executable handler", () => {
    const mcp = MCP_TOOLS.map((tool) => ({
      method: tool.method,
      path: tool.path,
      operationId: tool.operationId,
    }));
    expect(mcp).toEqual(specTriples);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
    }
  });

  test("every required parameter is enforced by the MCP input schema", () => {
    for (const op of specOps) {
      const tool = MCP_TOOLS.find((entry) => entry.operationId === op.operationId);
      if (!tool) throw new Error(`missing MCP tool for ${op.operationId}`);
      const empty = tool.inputSchema.safeParse({});
      expect(empty.success).toBe(op.required.length === 0);
    }
  });
});
