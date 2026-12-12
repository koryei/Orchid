import { describe, expect, test } from "bun:test";
import { MySqlClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

const SUB = "ffffffff-ffff-ffff-ffff-ffffffffffff";
const RG = "testrg";
const SRV = "mysqltestsvc";

interface Recorded {
  url: string;
  method: string;
}

function recordingFetch(handler: (call: number) => Response): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({ url: url.toString(), method: init?.method ?? "GET" });
    return handler(calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function toolNamed(name: string, tools: ReturnType<typeof createMcpTools> = MCP_TOOLS) {
  const tool = tools.find((entry) => entry.name === name);
  if (tool === undefined) {
    throw new Error(`missing tool ${name}`);
  }
  return tool;
}

describe("MCP schema generation", () => {
  test("every tool has a strict schema that rejects unknown properties", () => {
    expect(MCP_TOOLS).toHaveLength(46);
    for (const tool of MCP_TOOLS) {
      expect(tool.inputSchema.safeParse({ unexpectedProperty: true }).success).toBe(false);
      expect(tool.description.includes(tool.method)).toBe(true);
    }
  });

  test("list_operations takes an empty input object", async () => {
    const { fetch } = recordingFetch(() => json({ value: [] }));
    const tool = toolNamed("list_operations", createMcpTools(new MySqlClient({ fetch })));
    expect(tool.inputSchema.safeParse({}).success).toBe(true);
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
  });

  test("create_recommended_action_session requires databaseName and sends it as a query", async () => {
    const { fetch, calls } = recordingFetch(() => new Response(null, { status: 200 }));
    const tool = toolNamed("create_recommended_action_session", createMcpTools(new MySqlClient({ fetch })));
    const missing = await tool.handler({ subscriptionId: SUB, resourceGroupName: RG, serverName: SRV, advisorName: "a" });
    expect(missing.isError).toBe(true);
    const ok = await tool.handler({
      subscriptionId: SUB,
      resourceGroupName: RG,
      serverName: SRV,
      advisorName: "a",
      databaseName: "db1",
    });
    expect(ok.isError).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").searchParams.get("databaseName")).toBe("db1");
  });

  test("list_recommended_actions forwards the optional sessionId", async () => {
    const { fetch, calls } = recordingFetch(() => json({ value: [] }));
    const tool = toolNamed("list_recommended_actions", createMcpTools(new MySqlClient({ fetch })));
    const result = await tool.handler({
      subscriptionId: SUB,
      resourceGroupName: RG,
      serverName: SRV,
      advisorName: "a",
      sessionId: "session-1",
    });
    expect(result.isError).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").searchParams.get("sessionId")).toBe("session-1");
  });

  test("the security alert policy name is restricted to Default", () => {
    const tool = toolNamed("get_security_alert_policy");
    const base = { subscriptionId: SUB, resourceGroupName: RG, serverName: SRV };
    expect(tool.inputSchema.safeParse({ ...base, securityAlertPolicyName: "Default" }).success).toBe(true);
    expect(tool.inputSchema.safeParse({ ...base, securityAlertPolicyName: "Other" }).success).toBe(false);
  });

  test("delete summaries name the last path parameter", async () => {
    const { fetch } = recordingFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new MySqlClient({ fetch }));
    const result = await server.callTool("delete_virtual_network_rule", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      serverName: SRV,
      virtualNetworkRuleName: "vn-1",
    });
    expect(result.content[0]?.text).toBe('{"status":"deleted","virtualNetworkRuleName":"vn-1"}');
  });

  test("empty delete responses are summarised instead of returning undefined", async () => {
    const { fetch } = recordingFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new MySqlClient({ fetch }));
    const result = await server.callTool("delete_server", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      serverName: SRV,
    });
    expect(result.content[0]?.text).toBe('{"status":"deleted","serverName":"mysqltestsvc"}');
  });

  test("a hostile prototype key in a tool payload is rejected", async () => {
    const { fetch, calls } = recordingFetch(() => json({ name: SRV }));
    const server = createMcpServer(new MySqlClient({ fetch }));
    const payload = JSON.parse('{"subscriptionId":"s","resourceGroupName":"r","serverName":"n","__proto__":{"x":1}}');
    const result = await server.callTool("get_server", payload);
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("unsafe key");
    expect(calls).toHaveLength(0);
  });

  test("tool names are snake_case derivatives of the SDK method names", () => {
    const names = MCP_TOOLS.map((tool) => tool.name);
    expect(names).toContain("list_servers_by_resource_group");
    expect(names).toContain("create_or_update_firewall_rule");
    expect(new Set(names).size).toBe(names.length);
  });
});
