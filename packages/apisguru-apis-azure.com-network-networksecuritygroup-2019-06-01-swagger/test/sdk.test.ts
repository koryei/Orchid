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
const NSG = "testnsg";
const RULE = "rule1";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toEqual([
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/networkSecurityGroups",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups",
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}",
      "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}/defaultSecurityRules",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}/defaultSecurityRules/{defaultSecurityRuleName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}/securityRules",
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}/securityRules/{securityRuleName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}/securityRules/{securityRuleName}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}/securityRules/{securityRuleName}",
    ]);
    expect(new Set(keys).size).toBe(keys.length);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("NetworkSecurityGroupClient", () => {
  test("networkSecurityGroupsListAll targets the management host with api-version", async () => {
    const payload = { value: [{ name: NSG, location: "westus" }], nextLink: "next" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new NetworkSecurityGroupClient({ fetch, token: "secret-token" });
    const result = await client.networkSecurityGroupsListAll(SUBSCRIPTION);
    expect(result).toEqual(payload);

    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Network/networkSecurityGroups`
    );
    expect(url.searchParams.get("api-version")).toBe("2019-06-01");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("networkSecurityGroupsGet forwards $expand and escapes path segments", async () => {
    const nsg: NetworkSecurityGroup = { id: "id-1", name: NSG, location: "westus" };
    const { fetch, calls } = mockFetch(() => json(nsg));
    const client = createClient({ fetch });
    const result = await client.networkSecurityGroupsGet(RESOURCE_GROUP, NSG, SUBSCRIPTION, "securityRules");
    expect(result).toEqual(nsg);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Network/networkSecurityGroups/${NSG}`
    );
    expect(url.searchParams.get("$expand")).toBe("securityRules");
  });

  test("createOrUpdate and updateTags send JSON bodies with the right verbs", async () => {
    const created: NetworkSecurityGroup = {
      id: "id-1",
      location: "eastus",
      name: NSG,
      properties: { provisioningState: "Succeeded" },
    };
    const patched: NetworkSecurityGroup = { ...created, tags: { tag1: "value1" } };
    const { fetch, calls } = mockFetch((_url, _init, call) => (call === 1 ? json(created) : json(patched)));
    const client = new NetworkSecurityGroupClient({ fetch });

    await expect(
      client.networkSecurityGroupsCreateOrUpdate(RESOURCE_GROUP, NSG, SUBSCRIPTION, created)
    ).resolves.toEqual(created);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(created);

    await expect(
      client.networkSecurityGroupsUpdateTags(RESOURCE_GROUP, NSG, SUBSCRIPTION, { tags: { tag1: "value1" } })
    ).resolves.toEqual(patched);
    expect(calls[1]?.method).toBe("PATCH");
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({ tags: { tag1: "value1" } });
  });

  test("securityRulesGet and securityRulesCreateOrUpdate hit the nested rule path", async () => {
    const rule: SecurityRule = {
      id: "rule-id",
      name: RULE,
      properties: { access: "Allow", direction: "Inbound", protocol: "*", priority: 130 },
    };
    const { fetch, calls } = mockFetch(() => json(rule));
    const client = createClient({ fetch });

    await expect(client.securityRulesGet(RESOURCE_GROUP, NSG, RULE, SUBSCRIPTION)).resolves.toEqual(rule);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Network/networkSecurityGroups/${NSG}/securityRules/${RULE}`
    );

    await client.securityRulesCreateOrUpdate(RESOURCE_GROUP, NSG, RULE, SUBSCRIPTION, rule);
    expect(calls[1]?.method).toBe("PUT");
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual(rule);
  });

  test("delete operations resolve on 202 and 204 responses", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? new Response(null, { status: 202 }) : new Response(null, { status: 204 })
    );
    const client = new NetworkSecurityGroupClient({ fetch });
    await expect(client.networkSecurityGroupsDelete(RESOURCE_GROUP, NSG, SUBSCRIPTION)).resolves.toBeUndefined();
    await expect(client.securityRulesDelete(RESOURCE_GROUP, NSG, RULE, SUBSCRIPTION)).resolves.toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["DELETE", "DELETE"]);
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const rules = { value: [{ name: RULE }] };
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(rules)
    );
    const client = new NetworkSecurityGroupClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.securityRulesList(RESOURCE_GROUP, NSG, SUBSCRIPTION)).resolves.toEqual(rules);
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ message: "down" }, 503));
    const failing = new NetworkSecurityGroupClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing.defaultSecurityRulesList(RESOURCE_GROUP, NSG, SUBSCRIPTION).catch(
      (err: unknown) => err
    );
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, malformed JSON and unsupported protocols", async () => {
    const traversal = new NetworkSecurityGroupClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(traversal.networkSecurityGroupsGet("../secrets", NSG, SUBSCRIPTION)).rejects.toThrow(
      "Path traversal segment rejected"
    );

    const malformed = new NetworkSecurityGroupClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.networkSecurityGroupsListAll(SUBSCRIPTION)).rejects.toThrow(
      "Malformed JSON response"
    );

    expect(() => new NetworkSecurityGroupClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers")).toThrow(
      "Unsupported protocol"
    );
  });
});

describe("MCP server", () => {
  test("exposes one strict Zod tool per OpenAPI operation", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("network_security_groups_list_all handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [{ name: NSG }] }));
    const tools = createMcpTools(new NetworkSecurityGroupClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "network_security_groups_list_all");
    if (!tool) {
      throw new Error("network_security_groups_list_all tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUBSCRIPTION });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"value\":[{\"name\":\"testnsg\"}]}");
  });

  test("network_security_groups_get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new NetworkSecurityGroupClient({ fetch }));
    const invalid = await server.callTool("network_security_groups_get", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      networkSecurityGroupName: "",
    });
    expect(invalid.isError).toBe(true);

    const failure = await server.callTool("network_security_groups_get", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      networkSecurityGroupName: NSG,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("security_rules_create_or_update forwards the parsed body and unknown tools fail", async () => {
    const rule: SecurityRule = {
      name: RULE,
      properties: { access: "Deny", direction: "Outbound", protocol: "*", priority: 100 },
    };
    const { fetch, calls } = mockFetch(() => json(rule));
    const server = createMcpServer(new NetworkSecurityGroupClient({ fetch }));
    const result = await server.callTool("security_rules_create_or_update", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      networkSecurityGroupName: NSG,
      securityRuleName: RULE,
      body: rule,
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(rule);

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(12);
  });
});
