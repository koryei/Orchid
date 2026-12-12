/**
 * Generic parity checks over the whole generated surface: every route-table row
 * must be reachable through both the SDK and the MCP catalogue, and every
 * read-only or delete tool must dispatch to its own method and path.
 */
import { describe, expect, it } from "bun:test";
import { MCP_TOOLS, SDK_ENDPOINTS, createClient } from "../src/index";
import { createFetchMock, jsonResponse } from "./helpers";

const baseUrl = "https://ip-messaging.example.test";

/** Path parameters of a tool, substituted with a constant test value. */
function pathArgs(path: string): Record<string, string> {
  const args: Record<string, string> = {};
  for (const match of path.matchAll(/\{([^}]+)\}/g)) {
    const name = match[1];
    if (name !== undefined) args[name] = `IS${name}`;
  }
  return args;
}

/** Fill a path template with the same constant values the test passes. */
function expectedPath(path: string): string {
  return path.replace(/\{([^}]+)\}/g, (_match, name: string) => `IS${name}`);
}

describe("generated surface parity", () => {
  it("exposes exactly one MCP tool per SDK endpoint", () => {
    const sdk = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`).sort();
    const mcp = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`).sort();
    expect(mcp).toEqual(sdk);
    expect(new Set(MCP_TOOLS.map((tool) => tool.name)).size).toBe(MCP_TOOLS.length);
  });

  it("derives snake-case tool names from the operation ids", () => {
    const tool = MCP_TOOLS.find((entry) => entry.operationId === "ListChannelWebhook");
    expect(tool?.name).toBe("list_channel_webhook");
    const update = MCP_TOOLS.find((entry) => entry.operationId === "UpdateUserChannel");
    expect(update?.name).toBe("update_user_channel");
  });

  it("dispatches every read-only and delete tool to its own method and path", async () => {
    const { fetch, calls } = createFetchMock(() => jsonResponse({}));
    const client = createClient({ baseUrl, fetch });
    const tools = MCP_TOOLS.filter((tool) => /^(Get|List|Fetch|Delete)/.test(tool.operationId) || tool.method === "GET");
    for (const tool of tools) {
      calls.length = 0;
      await tool.handler(client, pathArgs(tool.path));
      expect(calls).toHaveLength(1);
      expect(calls[0]?.method).toBe(tool.method);
      expect(new URL(calls[0]?.url ?? "").pathname).toBe(expectedPath(tool.path));
    }
    expect(tools.length).toBeGreaterThan(0);
  });

  it("rejects unknown keys and polluting keys for every tool", () => {
    for (const tool of MCP_TOOLS) {
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(tool.inputSchema.safeParse(JSON.parse('{"__proto__":{"x":1}}')).success).toBe(false);
    }
  });
});
