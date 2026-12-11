import { describe, expect, test } from "bun:test";
import { AndroidPublisherClient, createClient } from "../src/client";
import { MCP_SERVER, MCP_TOOLS, OPERATION_DEFINITIONS, createMcpTools } from "../src/mcp";
import * as index from "../src/index";

const BOOLEAN_FIELDS = new Set([
  "ackBundleInstallationWarning",
  "autoConvertMissingPrices",
  "revoke",
]);
const NUMBER_FIELDS = new Set(["maxResults", "startIndex"]);

function shapeOf(tool: { inputSchema: unknown }): Record<string, unknown> {
  return (tool.inputSchema as unknown as { shape: Record<string, unknown> }).shape;
}

function validSample(tool: { inputSchema: unknown }): Record<string, unknown> {
  const sample: Record<string, unknown> = {};
  for (const key of Object.keys(shapeOf(tool))) {
    if (key === "packageName") sample[key] = "com.example.app";
    else if (key === "editId") sample[key] = "e1";
    else if (key === "apkVersionCode") sample[key] = 7;
    else if (key === "language") sample[key] = "de-AT";
    else if (key === "imageType") sample[key] = "icon";
    else if (key === "expansionFileType") sample[key] = "main";
    else if (key === "deobfuscationFileType") sample[key] = "proguard";
    else if (key === "track") sample[key] = "production";
    else if (key === "body") sample[key] = { probe: true };
    else if (BOOLEAN_FIELDS.has(key)) sample[key] = true;
    else if (NUMBER_FIELDS.has(key)) sample[key] = 1;
    else sample[key] = `v-${key}`;
  }
  return sample;
}

describe("chaos: package surface stays coherent", () => {
  test("index re-exports the client, MCP server and token source", () => {
    expect(index.AndroidPublisherClient).toBe(AndroidPublisherClient);
    expect(index.MCP_SERVER).toBe(MCP_SERVER);
    expect(typeof index.TokenSource).toBe("function");
    expect(index.createClient()).toBeInstanceOf(AndroidPublisherClient);
  });

  test("MCP_SERVER and MCP_TOOLS agree on every operation", () => {
    expect(MCP_SERVER.tools).toHaveLength(MCP_TOOLS.length);
    expect(OPERATION_DEFINITIONS.map((def) => def.operationId)).toEqual(
      MCP_TOOLS.map((tool) => tool.operationId)
    );
    expect(MCP_SERVER.listTools().map((tool) => tool.name)).toEqual(MCP_TOOLS.map((tool) => tool.name));
  });

  test("every MCP schema rejects an empty object with a readable error", () => {
    for (const tool of MCP_TOOLS) {
      const parsed = tool.inputSchema.safeParse({});
      expect(parsed.success).toBe(false);
      if (!parsed.success) {
        expect(parsed.error.issues.length).toBeGreaterThan(0);
      }
    }
  });

  test("every MCP schema accepts a fully populated valid input", () => {
    for (const tool of MCP_TOOLS) {
      const parsed = tool.inputSchema.safeParse(validSample(tool));
      expect(`${tool.name}:${parsed.success}`).toBe(`${tool.name}:true`);
    }
  });

  test("unknown keys are rejected by the strict schemas", () => {
    for (const tool of MCP_TOOLS) {
      const result = tool.inputSchema.safeParse({ packageName: "com.example.app", rogue: 1 });
      expect(result.success).toBe(false);
    }
  });

  test("each tool handler dispatches the operation it advertises", async () => {
    const seen: string[] = [];
    const client = new AndroidPublisherClient({
      fetch: async (input, init) => {
        seen.push(`${init?.method ?? "GET"} ${new URL(String(input)).pathname}`);
        return new Response("{}", { status: 200, headers: { "Content-Type": "application/json" } });
      },
    });
    const tools = createMcpTools(client);
    for (const tool of tools) {
      const result = await tool.handler(validSample(tool));
      expect(`${tool.name}:${result.isError === true}`).toBe(`${tool.name}:false`);
    }
    expect(seen).toHaveLength(tools.length);
    expect(seen.every((line) => line.includes("/com.example.app"))).toBe(true);
  });

  test("MCP_TOOLS covers exactly the SDK endpoint table", () => {
    const sdk = index.SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`).sort();
    const mcp = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`).sort();
    expect(mcp).toEqual(sdk);
  });
});
