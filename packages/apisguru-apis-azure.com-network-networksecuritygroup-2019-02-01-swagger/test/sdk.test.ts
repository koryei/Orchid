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
const NSG_NAME = "testnsg";
const RULE_NAME = "rule1";
const NSG_PATH = `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Network/networkSecurityGroups/${NSG_NAME}`;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/networkSecurityGroups`,
      `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups`,
      `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}`,
      `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}`,
      `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}`,
      `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}`,
      `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}/defaultSecurityRules`,
      `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}/defaultSecurityRules/{defaultSecurityRuleName}`,
      `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}/securityRules`,
      `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}/securityRules/{securityRuleName}`,
      `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}/securityRules/{securityRuleName}`,
      `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}/securityRules/{securityRuleName}`,
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("NetworkSecurityGroupClient", () => {
  test("networkSecurityGroupsListAll targets the management host with api-version and decodes JSON", async () => {
    const payload = { value: [{ id: NSG_PATH, name: NSG_NAME }], nextLink: "next" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new NetworkSecurityGroupClient({ fetch, token: "secret-token" });
    const result = await client.networkSecurityGroupsListAll(SUBSCRIPTION);
    expect(result).toEqual(payload);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Network/networkSecurityGroups`);
    expect(url.searchParams.get("api-version")).toBe("2019-02-01");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("networkSecurityGroupsGet forwards $expand and networkSecurityGroupsList uses the resource group path", async () => {
    const group: NetworkSecurityGroup = { id: NSG_PATH, name: NSG_NAME, location: "westus" };
    const { fetch, calls } = mockFetch(() => json(group));
    const client = createClient({ fetch });
    await expect(
      client.networkSecurityGroupsGet(SUBSCRIPTION, RESOURCE_GROUP, NSG_NAME, { expand: "securityRules" })
    ).resolves.toEqual(group);
    await client.networkSecurityGroupsList(SUBSCRIPTION, RESOURCE_GROUP);

    const getUrl = new URL(calls[0]?.url ?? "");
    expect(getUrl.pathname).toBe(NSG_PATH);
    expect(getUrl.searchParams.get("$expand")).toBe("securityRules");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Network/networkSecurityGroups`
    );
  });

  test("createOrUpdate, updateTags and delete send the right verbs and bodies", async () => {
    const created: NetworkSecurityGroup = { id: NSG_PATH, name: NSG_NAME, tags: { tag1: "value1" } };
    const { fetch, calls } = mockFetch(() => json(created, 201));
    const client = createClient({ fetch });
    await expect(
      client.networkSecurityGroupsCreateOrUpdate(SUBSCRIPTION, RESOURCE_GROUP, NSG_NAME, {
        location: "eastus",
        properties: { securityRules: [] },
      })
    ).resolves.toEqual(created);
    await client.networkSecurityGroupsUpdateTags(SUBSCRIPTION, RESOURCE_GROUP, NSG_NAME, {
      tags: { tag1: "value1" },
    });
    await expect(
      client.networkSecurityGroupsDelete(SUBSCRIPTION, RESOURCE_GROUP, NSG_NAME)
    ).resolves.toBeUndefined();

    expect(calls.map((call) => call.method)).toEqual(["PUT", "PATCH", "DELETE"]);
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ location: "eastus", properties: { securityRules: [] } });
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({ tags: { tag1: "value1" } });
    expect(new URL(calls[2]?.url ?? "").pathname).toBe(NSG_PATH);
  });

  test("default and custom security rule operations resolve correctly", async () => {
    const rule: SecurityRule = {
      name: RULE_NAME,
      properties: { access: "Allow", direction: "Inbound", protocol: "*", priority: 130 },
    };
    const list = { value: [rule] };
    const single = mockFetch(() => json(rule));
    const listing = mockFetch(() => json(list));
    const client = createClient({ fetch: single.fetch });
    const listClient = createClient({ fetch: listing.fetch });

    await expect(listClient.defaultSecurityRulesList(SUBSCRIPTION, RESOURCE_GROUP, NSG_NAME)).resolves.toEqual(list);
    await expect(
      client.defaultSecurityRulesGet(SUBSCRIPTION, RESOURCE_GROUP, NSG_NAME, "AllowVnetInBound")
    ).resolves.toEqual(rule);
    await expect(listClient.securityRulesList(SUBSCRIPTION, RESOURCE_GROUP, NSG_NAME)).resolves.toEqual(list);
    await expect(client.securityRulesGet(SUBSCRIPTION, RESOURCE_GROUP, NSG_NAME, RULE_NAME)).resolves.toEqual(rule);
    await expect(
      client.securityRulesCreateOrUpdate(SUBSCRIPTION, RESOURCE_GROUP, NSG_NAME, RULE_NAME, rule)
    ).resolves.toEqual(rule);
    await expect(client.securityRulesDelete(SUBSCRIPTION, RESOURCE_GROUP, NSG_NAME, RULE_NAME)).resolves.toBeUndefined();

    expect(single.calls.map((call) => call.method)).toEqual(["GET", "GET", "PUT", "DELETE"]);
    const paths = single.calls.map((call) => new URL(call.url).pathname);
    expect(paths[0]).toBe(`${NSG_PATH}/defaultSecurityRules/AllowVnetInBound`);
    expect(paths[1]).toBe(`${NSG_PATH}/securityRules/${RULE_NAME}`);
    expect(paths[2]).toBe(`${NSG_PATH}/securityRules/${RULE_NAME}`);
    expect(JSON.parse(single.calls[2]?.body ?? "{}")).toEqual(rule);
    expect(listing.calls.map((call) => new URL(call.url).pathname)).toEqual([
      `${NSG_PATH}/defaultSecurityRules`,
      `${NSG_PATH}/securityRules`,
    ]);
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const payload = { value: [{ name: NSG_NAME }] };
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(payload)
    );
    const client = new NetworkSecurityGroupClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.networkSecurityGroupsListAll(SUBSCRIPTION)).resolves.toEqual(payload);
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ message: "down" }, 503));
    const failing = new NetworkSecurityGroupClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing.securityRulesList(SUBSCRIPTION, RESOURCE_GROUP, NSG_NAME).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, malformed JSON and cross-origin base URLs", async () => {
    const traversal = new NetworkSecurityGroupClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(
      traversal.networkSecurityGroupsGet(SUBSCRIPTION, RESOURCE_GROUP, "..")
    ).rejects.toThrow("Path traversal segment rejected");

    const malformed = new NetworkSecurityGroupClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.networkSecurityGroupsListAll(SUBSCRIPTION)).rejects.toThrow("Malformed JSON response");

    expect(() => new NetworkSecurityGroupClient({ baseUrl: "ftp://example.test" }).buildUrl("/subscriptions")).toThrow(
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

  test("network_security_groups_get handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: NSG_NAME, location: "westus" }));
    const tools = createMcpTools(new NetworkSecurityGroupClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "network_security_groups_get");
    if (!tool) {
      throw new Error("network_security_groups_get tool missing");
    }
    const result = await tool.handler({
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      networkSecurityGroupName: NSG_NAME,
      expand: "securityRules",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"name\":\"testnsg\",\"location\":\"westus\"}");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("$expand")).toBe("securityRules");
  });

  test("security_rules_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new NetworkSecurityGroupClient({ fetch }));
    const invalid = await server.callTool("security_rules_get", {
      subscriptionId: "",
      resourceGroupName: RESOURCE_GROUP,
      networkSecurityGroupName: NSG_NAME,
      securityRuleName: RULE_NAME,
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("security_rules_get", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      networkSecurityGroupName: NSG_NAME,
      securityRuleName: RULE_NAME,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("security_rules_create_or_update tool forwards the parsed body and unknown tools fail", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: RULE_NAME }, 201));
    const server = createMcpServer(new NetworkSecurityGroupClient({ fetch }));
    const result = await server.callTool("security_rules_create_or_update", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      networkSecurityGroupName: NSG_NAME,
      securityRuleName: RULE_NAME,
      body: {
        name: RULE_NAME,
        properties: { access: "Deny", direction: "Outbound", protocol: "*", priority: 100 },
      },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      name: RULE_NAME,
      properties: { access: "Deny", direction: "Outbound", protocol: "*", priority: 100 },
    });

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(12);
  });
});
