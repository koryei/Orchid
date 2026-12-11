import { describe, expect, test } from "bun:test";
import { OrchidClient } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import { jsonResponse, startMockServer } from "./support/mock-server";

function serverFor(baseUrl: string, extra: ConstructorParameters<typeof OrchidClient>[0] = {}) {
  const client = new OrchidClient({ baseUrl, maxRetries: 1, baseDelayMs: 1, ...extra });
  return createMcpServer(client);
}

describe("MCP chaos behaviour", () => {
  test("every tool rejects unknown input keys through its Zod schema", () => {
    for (const tool of MCP_TOOLS) {
      const parsed = tool.inputSchema.safeParse({ unknownKey: 1 });
      expect(parsed.success).toBe(false);
    }
  });

  test("every tool rejects an empty object when path params are required", () => {
    for (const tool of MCP_TOOLS) {
      const needsParams = /\{/.test(tool.path);
      const parsed = tool.inputSchema.safeParse({});
      expect(parsed.success).toBe(!needsParams);
    }
  });

  test("reports a retried 503 as an error result with the status prefix", async () => {
    const server = startMockServer(() => jsonResponse({ error: { code: "Unavailable" } }, 503));
    try {
      const mcp = serverFor(server.baseUrl);
      const result = await mcp.callTool("operations_list", {});
      expect(result.isError).toBe(true);
      expect(result.content[0]?.text.startsWith("503:")).toBe(true);
      expect(server.count()).toBe(2);
    } finally {
      server.stop();
    }
  });

  test("surfaces malformed JSON from a 200 response as an error result", async () => {
    const server = startMockServer(() => new Response("{oops", { status: 200 }));
    try {
      const mcp = serverFor(server.baseUrl, { maxRetries: 0 });
      const result = await mcp.callTool("operations_list", {});
      expect(result.isError).toBe(true);
      expect(result.content[0]?.text).toBe("200: Malformed JSON response");
    } finally {
      server.stop();
    }
  });

  test("serializes an empty 204 delete into the null text result", async () => {
    const server = startMockServer(() => new Response(null, { status: 204 }));
    try {
      const mcp = serverFor(server.baseUrl);
      const unknown = await mcp.callTool("does_not_exist", {});
      expect(unknown.isError).toBe(true);
      const ok = await mcp.callTool("virtual_machines_delete", {
        subscriptionId: "sub",
        resourceGroupName: "rg",
        virtualMachineName: "vm-1",
      });
      expect(ok.isError).toBeUndefined();
      expect(ok.content[0]?.text).toBe("null");
    } finally {
      server.stop();
    }
  });

  test("validates the stop mode enum before dispatching", async () => {
    const server = startMockServer(() => new Response(null, { status: 202 }));
    try {
      const mcp = serverFor(server.baseUrl);
      const bad = await mcp.callTool("virtual_machines_stop", {
        subscriptionId: "sub",
        resourceGroupName: "rg",
        virtualMachineName: "vm-1",
        mode: "explode",
      });
      expect(bad.isError).toBe(true);
      expect(bad.content[0]?.text).toContain("Invalid input");
      expect(server.count()).toBe(0);
      const good = await mcp.callTool("virtual_machines_stop", {
        subscriptionId: "sub",
        resourceGroupName: "rg",
        virtualMachineName: "vm-1",
        mode: "poweroff",
      });
      expect(good.isError).toBeUndefined();
      expect(server.calls[0]?.url.searchParams.get("mode")).toBe("poweroff");
    } finally {
      server.stop();
    }
  });

  test("listTools mirrors the tool catalogue one to one", () => {
    const mcp = serverFor("http://127.0.0.1:1");
    const listed = mcp.listTools();
    expect(listed).toHaveLength(MCP_TOOLS.length);
    expect(listed.map((entry) => entry.name)).toEqual(MCP_TOOLS.map((entry) => entry.name));
    expect(mcp.name).toBe("apisguru-apis-azure.com-vmwarecloudsimple-2019-04-01-swagger");
  });

  test("createMcpTools keeps every tool bound to a distinct operation", () => {
    const tools = createMcpTools(new OrchidClient({ baseUrl: "http://127.0.0.1:1" }));
    const operationIds = tools.map((tool) => tool.operationId);
    expect(new Set(operationIds).size).toBe(operationIds.length);
    expect(tools.every((tool) => tool.description.length > 0)).toBe(true);
  });
});
