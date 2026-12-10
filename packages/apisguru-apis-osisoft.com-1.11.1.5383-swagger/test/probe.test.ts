import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { MCP_TOOLS } from "../src/mcp";
import { METHOD_BY_LETTER, SDK_ENDPOINTS } from "../src/endpoints";

const METHODS = ["get", "post", "put", "patch", "delete", "head", "options"] as const;

const SPEC_PATH = join(
  import.meta.dir,
  "..",
  "..",
  "..",
  "specs",
  "valid",
  "apisguru-apis-osisoft.com-1.11.1.5383-swagger.json"
);

function specKeys(): string[] {
  const doc = JSON.parse(readFileSync(SPEC_PATH, "utf8")) as {
    paths: Record<string, Record<string, unknown>>;
  };
  const keys: string[] = [];
  for (const [path, ops] of Object.entries(doc.paths)) {
    for (const method of METHODS) {
      const op = ops[method];
      if (op && typeof op === "object") {
        keys.push(`${method.toUpperCase()} ${path}`);
      }
    }
  }
  return keys.sort();
}

function fixtureKeys(): string[] {
  const raw = readFileSync(join(import.meta.dir, "endpoint-snapshot.txt"), "utf8");
  const keys: string[] = [];
  for (const line of raw.split("\n")) {
    const trimmed = line.trim();
    if (!trimmed.startsWith("/")) {
      continue;
    }
    const splitAt = trimmed.lastIndexOf(" ");
    const path = trimmed.slice(0, splitAt);
    for (const letter of trimmed.slice(splitAt + 1)) {
      const method = METHOD_BY_LETTER[letter];
      if (method === undefined) {
        throw new Error(`Unknown letter ${letter}`);
      }
      keys.push(`${method} ${path}`);
    }
  }
  return keys.sort();
}

test("SDK_ENDPOINTS covers 100% of the OpenAPI operations", () => {
  const expected = specKeys();
  const actual = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`).sort();
  expect(actual).toEqual(expected);
  expect(expected.length).toBe(413);
});

test("the golden endpoint snapshot still matches the OpenAPI document", () => {
  expect(fixtureKeys()).toEqual(specKeys());
});

test("MCP_TOOLS covers 100% of the OpenAPI operations", () => {
  const expected = specKeys();
  const actual = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`).sort();
  expect(actual).toEqual(expected);
});

test("every operationId is unique across SDK and MCP manifests", () => {
  const sdkIds = new Set(SDK_ENDPOINTS.map((endpoint) => endpoint.operationId));
  expect(sdkIds.size).toBe(SDK_ENDPOINTS.length);
  const mcpNames = new Set(MCP_TOOLS.map((tool) => tool.name));
  expect(mcpNames.size).toBe(MCP_TOOLS.length);
});

test("every MCP tool exposes a strict Zod schema and an executable handler", () => {
  for (const tool of MCP_TOOLS) {
    expect(typeof tool.inputSchema.safeParse).toBe("function");
    expect(tool.inputSchema.safeParse({ totallyUnknown: 1 }).success).toBe(false);
    expect(typeof tool.handler).toBe("function");
  }
});
