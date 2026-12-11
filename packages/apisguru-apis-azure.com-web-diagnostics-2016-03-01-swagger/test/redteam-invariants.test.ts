import { describe, expect, test } from "bun:test";
import { OrchidClient, SDK_ENDPOINTS } from "../src/client";
import { MCP_TOOLS, createMcpTools, createMcpServer } from "../src/mcp";

const SUB_ID = "00000000-0000-0000-0000-000000000000";
const RESOURCE_GROUP = "Sample-WestUSResourceGroup";
const SITE_NAME = "SampleApp";
const CATEGORY = "availability";

function client(): OrchidClient {
  return new OrchidClient({
    fetch: async () => new Response(JSON.stringify({ value: [] }), { status: 200 }),
    subscriptionId: SUB_ID,
    resourceGroupName: RESOURCE_GROUP,
  });
}

describe("red team: hardened invariants", () => {
  test("every MCP schema rejects unknown keys and every tool stays endpoint-parity", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("a rejected MCP call never leaks the submitted values", async () => {
    const server = createMcpServer(client());
    const result = await server.callTool("get_site_detector", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      siteName: SITE_NAME,
      diagnosticCategory: CATEGORY,
      detectorName: `bad${String.fromCharCode(10)}name`,
    });
    expect(result.isError).toBe(true);
    if (result.content[0]) {
      expect(result.content[0].text).toBe("Invalid or unsafe tool input");
    }
  });

  test("unknown MCP tools answer with a fixed message", async () => {
    const server = createMcpServer(client());
    const result = await server.callTool("does_not_exist", { name: "<script>" });
    expect(result.isError).toBe(true);
    if (result.content[0]) {
      expect(result.content[0].text).toBe("Unknown tool");
    }
    expect(createMcpTools(client())).toHaveLength(SDK_ENDPOINTS.length);
  });
});
