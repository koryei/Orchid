import { describe, expect, test } from "bun:test";
import {
  ApiError,
  NetworkSecurityGroupClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type NetworkSecurityGroup,
  type SecurityRule,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    const body = typeof init?.body === "string" ? init.body : undefined;
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers, body });
    return handler(url, init, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

const SUBSCRIPTION = "11111111-2222-3333-4444-555555555555";
const RESOURCE_GROUP = "rg1";
const GROUP_NAME = "nsg1";
const RULE_NAME = "rule1";
const GROUP_COLLECTION = `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Network/networkSecurityGroups`;
const GROUP_ITEM = `${GROUP_COLLECTION}/${GROUP_NAME}`;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/networkSecurityGroups",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups",
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}/securityRules",
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}/securityRules/{securityRuleName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}/securityRules/{securityRuleName}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}/securityRules/{securityRuleName}",
    ]);
    expect(SDK_ENDPOINTS.map((entry) => entry.operationId)).toEqual([
      "NetworkSecurityGroups_ListAll",
      "NetworkSecurityGroups_List",
      "NetworkSecurityGroups_Delete",
      "NetworkSecurityGroups_Get",
      "NetworkSecurityGroups_CreateOrUpdate",
      "SecurityRules_List",
      "SecurityRules_Delete",
      "SecurityRules_Get",
      "SecurityRules_CreateOrUpdate",
    ]);
  });
});

describe("NetworkSecurityGroupClient", () => {
  test("listAllNetworkSecurityGroups targets the management host with api-version", async () => {
    const payload = { value: [{ name: GROUP_NAME, location: "westus" }], nextLink: "next" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new NetworkSecurityGroupClient({ fetch, token: "secret-token" });
    const result = await client.listAllNetworkSecurityGroups(SUBSCRIPTION);
    expect(result).toEqual(payload);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Network/networkSecurityGroups`);
    expect(url.searchParams.get("api-version")).toBe("2015-06-15");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("listNetworkSecurityGroups and getNetworkSecurityGroup forward $expand", async () => {
    const group: NetworkSecurityGroup = { name: GROUP_NAME, etag: "etag-1" };
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ value: [group] }) : json(group)
    );
    const client = createClient({ fetch });
    const listed = await client.listNetworkSecurityGroups(SUBSCRIPTION, RESOURCE_GROUP);
    expect(listed.value).toEqual([group]);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(GROUP_COLLECTION);

    const fetched = await client.getNetworkSecurityGroup(SUBSCRIPTION, RESOURCE_GROUP, GROUP_NAME, {
      expand: "securityRules",
    });
    expect(fetched).toEqual(group);
    const url = new URL(calls[1]?.url ?? "");
    expect(url.pathname).toBe(GROUP_ITEM);
    expect(url.searchParams.get("$expand")).toBe("securityRules");
  });

  test("createOrUpdateNetworkSecurityGroup sends JSON and delete resolves on 204", async () => {
    const body: NetworkSecurityGroup = { location: "westus", properties: { provisioningState: "Succeeded" } };
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json(body, 201) : new Response(null, { status: 204 })
    );
    const client = new NetworkSecurityGroupClient({ fetch });
    const created = await client.createOrUpdateNetworkSecurityGroup(
      SUBSCRIPTION,
      RESOURCE_GROUP,
      GROUP_NAME,
      body
    );
    expect(created).toEqual(body);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);

    await expect(
      client.deleteNetworkSecurityGroup(SUBSCRIPTION, RESOURCE_GROUP, GROUP_NAME)
    ).resolves.toBeUndefined();
    expect(calls[1]?.method).toBe("DELETE");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(GROUP_ITEM);
  });

  test("security rule operations hit the nested collection", async () => {
    const rule: SecurityRule = {
      name: RULE_NAME,
      properties: { access: "Allow", direction: "Inbound", protocol: "Tcp", priority: 100 },
    };
    const { fetch, calls } = mockFetch((_url, _init, call) => {
      if (call === 1) return json({ value: [rule] });
      if (call === 2) return json(rule);
      if (call === 3) return json(rule, 201);
      return new Response(null, { status: 200 });
    });
    const client = createClient({ fetch });
    const listed = await client.listSecurityRules(SUBSCRIPTION, RESOURCE_GROUP, GROUP_NAME);
    expect(listed.value).toEqual([rule]);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${GROUP_ITEM}/securityRules`);

    await client.getSecurityRule(SUBSCRIPTION, RESOURCE_GROUP, GROUP_NAME, RULE_NAME);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(`${GROUP_ITEM}/securityRules/${RULE_NAME}`);

    const updated = await client.createOrUpdateSecurityRule(
      SUBSCRIPTION,
      RESOURCE_GROUP,
      GROUP_NAME,
      RULE_NAME,
      rule
    );
    expect(updated).toEqual(rule);
    expect(calls[2]?.method).toBe("PUT");

    await client.deleteSecurityRule(SUBSCRIPTION, RESOURCE_GROUP, GROUP_NAME, RULE_NAME);
    expect(calls[3]?.method).toBe("DELETE");
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const groups = { value: [{ name: GROUP_NAME }] };
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(groups)
    );
    const client = new NetworkSecurityGroupClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listAllNetworkSecurityGroups(SUBSCRIPTION)).resolves.toEqual(groups);
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ message: "down" }, 503));
    const failing = new NetworkSecurityGroupClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing
      .listAllNetworkSecurityGroups(SUBSCRIPTION)
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, malformed JSON, CRLF headers and cross-origin base URLs", async () => {
    const traversal = new NetworkSecurityGroupClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(
      traversal.getNetworkSecurityGroup(SUBSCRIPTION, "..", GROUP_NAME)
    ).rejects.toThrow("Path traversal segment rejected");

    const malformed = new NetworkSecurityGroupClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.listAllNetworkSecurityGroups(SUBSCRIPTION)).rejects.toThrow(
      "Malformed JSON response"
    );

    const crlf = new NetworkSecurityGroupClient({
      fetch: mockFetch(() => json({})).fetch,
      headers: { "X-Trace": "a\r\nInjected: 1" },
    });
    await expect(crlf.listAllNetworkSecurityGroups(SUBSCRIPTION)).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );

    expect(() => new NetworkSecurityGroupClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers")).toThrow(
      "Unsupported protocol"
    );
  });
});

describe("MCP server", () => {
  test("exposes one strict Zod tool per OpenAPI operation", () => {
    const sdkKeys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`).sort();
    const mcpKeys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`).sort();
    expect(mcpKeys).toEqual(sdkKeys);
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("network_security_groups_list_all handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [{ name: GROUP_NAME }] }));
    const tools = createMcpTools(new NetworkSecurityGroupClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "network_security_groups_list_all");
    if (!tool) {
      throw new Error("network_security_groups_list_all tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUBSCRIPTION });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"value\":[{\"name\":\"nsg1\"}]}");
  });

  test("network_security_groups_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new NetworkSecurityGroupClient({ fetch }));
    const invalid = await server.callTool("network_security_groups_get", {
      subscriptionId: "",
      resourceGroupName: RESOURCE_GROUP,
      networkSecurityGroupName: GROUP_NAME,
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("network_security_groups_get", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      networkSecurityGroupName: GROUP_NAME,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("security_rules_create_or_update forwards the parsed body and unknown tools fail", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: RULE_NAME }));
    const server = createMcpServer(new NetworkSecurityGroupClient({ fetch }));
    const result = await server.callTool("security_rules_create_or_update", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      networkSecurityGroupName: GROUP_NAME,
      securityRuleName: RULE_NAME,
      body: { properties: { access: "Deny", direction: "Outbound", protocol: "Udp", priority: 200 } },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${GROUP_ITEM}/securityRules/${RULE_NAME}`);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      properties: { access: "Deny", direction: "Outbound", protocol: "Udp", priority: 200 },
    });

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(9);
  });
});
