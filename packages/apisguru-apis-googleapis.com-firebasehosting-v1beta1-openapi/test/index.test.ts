import { describe, expect, test } from "bun:test";
import * as client from "../src/client";
import * as index from "../src/index";
import * as mcp from "../src/mcp";

describe("package index", () => {
  test("re-exports the SDK client surface", () => {
    expect(index.OrchidClient).toBe(client.OrchidClient);
    expect(index.ApiError).toBe(client.ApiError);
    expect(index.createClient).toBe(client.createClient);
    expect(index.SDK_ENDPOINTS).toBe(client.SDK_ENDPOINTS);
  });

  test("re-exports the MCP server surface", () => {
    expect(index.MCP_TOOLS).toBe(mcp.MCP_TOOLS);
    expect(index.createMcpTools).toBe(mcp.createMcpTools);
    expect(index.createMcpServer).toBe(mcp.createMcpServer);
    expect(index.MCP_SERVER.tools).toHaveLength(mcp.MCP_TOOLS.length);
    expect(index.MCP_SERVER.tools.map((tool) => tool.name)).toEqual(mcp.MCP_TOOLS.map((tool) => tool.name));
  });

  test("default MCP server lists every tool", () => {
    const listed = mcp.MCP_SERVER.listTools();
    expect(listed).toHaveLength(mcp.MCP_TOOLS.length);
    expect(listed.map((tool) => tool.name)).toEqual(mcp.MCP_TOOLS.map((tool) => tool.name));
    for (const tool of listed) {
      expect(tool.description.length).toBeGreaterThan(10);
    }
  });
});
