import { describe, expect, test } from "bun:test";
import fs from "node:fs";
import path from "node:path";
import { SDK_ENDPOINTS } from "../src/client.js";
import { MCP_TOOLS } from "../src/mcp.js";

interface ParitySnapshot {
  source: string;
  operations: string[];
}

const SNAPSHOT_PATH = path.join(import.meta.dir, "..", "endpoint-dump.json");

function loadSnapshot(): ParitySnapshot {
  return JSON.parse(fs.readFileSync(SNAPSHOT_PATH, "utf8")) as ParitySnapshot;
}

describe("OpenAPI parity snapshot", () => {
  test("SDK_ENDPOINTS matches every (METHOD, path) of the Hetzner Cloud spec", () => {
    const snapshot = loadSnapshot();
    expect(snapshot.source).toBe("specs/valid/apisguru-apis-hetzner.cloud-1.0.0-openapi.json");
    const sdk = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    const missing = snapshot.operations.filter((op) => !sdk.has(op));
    expect(missing).toEqual([]);
    expect(sdk.size).toBe(snapshot.operations.length);
  });

  test("MCP_TOOLS matches every (METHOD, path) of the Hetzner Cloud spec", () => {
    const snapshot = loadSnapshot();
    const tools = new Set(MCP_TOOLS.map((t) => `${t.method} ${t.path}`));
    const missing = snapshot.operations.filter((op) => !tools.has(op));
    expect(missing).toEqual([]);
    expect(tools.size).toBe(snapshot.operations.length);
  });

  test("every MCP tool name is unique", () => {
    const names = MCP_TOOLS.map((t) => t.name);
    expect(new Set(names).size).toBe(names.length);
  });
});
