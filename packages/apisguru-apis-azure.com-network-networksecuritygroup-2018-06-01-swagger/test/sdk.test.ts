import { describe, expect, test } from "bun:test";
import {
  ApiError,
  NetworkSecurityGroupClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type NetworkSecurityGroup,
  type NetworkSecurityGroupListResult,
  type SecurityRule,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
      body: typeof init?.body === "string" ? init.body : null,
    });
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

const SUBSCRIPTION_ID = "subid";
const RESOURCE_GROUP = "rg1";
const NSG_NAME = "testnsg";
const RULE_NAME = "rule1";

const NSG: NetworkSecurityGroup = {
  id: `/subscriptions/${SUBSCRIPTION_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Network/networkSecurityGroups/${NSG_NAME}`,
  location: "westus",
  name: NSG_NAME,
  type: "Microsoft.Network/networkSecurityGroups",
  properties: { provisioningState: "Succeeded", securityRules: [], defaultSecurityRules: [] },
};

const NSG_LIST: NetworkSecurityGroupListResult = { value: [NSG], nextLink: "https://next.page" };

const RULE: SecurityRule = {
  id: `/subscriptions/${SUBSCRIPTION_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Network/networkSecurityGroups/${NSG_NAME}/securityRules/${RULE_NAME}`,
  name: RULE_NAME,
  properties: {
    access: "Allow",
    destinationAddressPrefix: "*",
    destinationPortRange: "80",
    direction: "Inbound",
    priority: 130,
    protocol: "*",
    provisioningState: "Succeeded",
    sourceAddressPrefix: "*",
    sourcePortRange: "*",
  },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toHaveLength(12);
    expect(keys).toContain(
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/networkSecurityGroups"
    );
    expect(keys).toContain(
      "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}"
    );
    expect(keys).toContain(
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}/securityRules/{securityRuleName}"
    );
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("NetworkSecurityGroupClient", () => {
  test("listAllNetworkSecurityGroups targets the subscription scope with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(NSG_LIST));
    const client = new NetworkSecurityGroupClient({ fetch, accessToken: "token-value" });
    const result = await client.listAllNetworkSecurityGroups({ subscriptionId: SUBSCRIPTION_ID });
    expect(result).toEqual(NSG_LIST);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      `/subscriptions/${SUBSCRIPTION_ID}/providers/Microsoft.Network/networkSecurityGroups`
    );
    expect(url.searchParams.get("api-version")).toBe("2018-06-01");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("listNetworkSecurityGroups encodes the resource group scope", async () => {
    const { fetch, calls } = mockFetch(() => json(NSG_LIST));
    const client = createClient({ fetch });
    await client.listNetworkSecurityGroups({
      subscriptionId: SUBSCRIPTION_ID,
      resourceGroupName: "rg 1/slash",
      apiVersion: "2019-01-01",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${SUBSCRIPTION_ID}/resourceGroups/rg%201%2Fslash/providers/Microsoft.Network/networkSecurityGroups`
    );
    expect(url.searchParams.get("api-version")).toBe("2019-01-01");
  });

  test("getNetworkSecurityGroup passes $expand and returns the resource", async () => {
    const { fetch, calls } = mockFetch(() => json(NSG));
    const client = new NetworkSecurityGroupClient({ fetch });
    const result = await client.getNetworkSecurityGroup({
      subscriptionId: SUBSCRIPTION_ID,
      resourceGroupName: RESOURCE_GROUP,
      networkSecurityGroupName: NSG_NAME,
      expand: "securityRules",
    });
    expect(result.name).toBe(NSG_NAME);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname.endsWith(`/networkSecurityGroups/${NSG_NAME}`)).toBe(true);
    expect(url.searchParams.get("$expand")).toBe("securityRules");
  });

  test("createOrUpdateNetworkSecurityGroup issues PUT with a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(NSG, 201));
    const client = new NetworkSecurityGroupClient({ fetch });
    const result = await client.createOrUpdateNetworkSecurityGroup({
      subscriptionId: SUBSCRIPTION_ID,
      resourceGroupName: RESOURCE_GROUP,
      networkSecurityGroupName: NSG_NAME,
      body: NSG,
    });
    expect(result.location).toBe("westus");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.body).toBe(JSON.stringify(NSG));
  });

  test("updateNetworkSecurityGroupTags issues PATCH with tags", async () => {
    const tagged: NetworkSecurityGroup = { ...NSG, tags: { tag1: "value1" } };
    const { fetch, calls } = mockFetch(() => json(tagged));
    const client = new NetworkSecurityGroupClient({ fetch });
    const result = await client.updateNetworkSecurityGroupTags({
      subscriptionId: SUBSCRIPTION_ID,
      resourceGroupName: RESOURCE_GROUP,
      networkSecurityGroupName: NSG_NAME,
      body: { tags: { tag1: "value1" } },
    });
    expect(result.tags).toEqual({ tag1: "value1" });
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.body).toBe(JSON.stringify({ tags: { tag1: "value1" } }));
  });

  test("deleteNetworkSecurityGroup tolerates a 204 empty body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new NetworkSecurityGroupClient({ fetch });
    await expect(
      client.deleteNetworkSecurityGroup({
        subscriptionId: SUBSCRIPTION_ID,
        resourceGroupName: RESOURCE_GROUP,
        networkSecurityGroupName: NSG_NAME,
      })
    ).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("listDefaultSecurityRules and getDefaultSecurityRule use the default rules paths", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/defaultSecurityRules") ? json({ value: [RULE] }) : json(RULE)
    );
    const client = new NetworkSecurityGroupClient({ fetch });
    const list = await client.listDefaultSecurityRules({
      subscriptionId: SUBSCRIPTION_ID,
      resourceGroupName: RESOURCE_GROUP,
      networkSecurityGroupName: NSG_NAME,
    });
    const single = await client.getDefaultSecurityRule({
      subscriptionId: SUBSCRIPTION_ID,
      resourceGroupName: RESOURCE_GROUP,
      networkSecurityGroupName: NSG_NAME,
      defaultSecurityRuleName: "AllowVnetInBound",
    });
    expect(list.value).toHaveLength(1);
    expect(single.name).toBe(RULE_NAME);
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/defaultSecurityRules")).toBe(true);
    expect(
      new URL(calls[1]?.url ?? "").pathname.endsWith("/defaultSecurityRules/AllowVnetInBound")
    ).toBe(true);
  });

  test("security rule CRUD methods hit the securityRules collection", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/securityRules") ? json({ value: [RULE] }) : json(RULE)
    );
    const client = new NetworkSecurityGroupClient({ fetch });
    const list = await client.listSecurityRules({
      subscriptionId: SUBSCRIPTION_ID,
      resourceGroupName: RESOURCE_GROUP,
      networkSecurityGroupName: NSG_NAME,
    });
    const single = await client.getSecurityRule({
      subscriptionId: SUBSCRIPTION_ID,
      resourceGroupName: RESOURCE_GROUP,
      networkSecurityGroupName: NSG_NAME,
      securityRuleName: RULE_NAME,
    });
    const created = await client.createOrUpdateSecurityRule({
      subscriptionId: SUBSCRIPTION_ID,
      resourceGroupName: RESOURCE_GROUP,
      networkSecurityGroupName: NSG_NAME,
      securityRuleName: RULE_NAME,
      body: RULE,
    });
    expect(list.value?.[0]?.name).toBe(RULE_NAME);
    expect(single.properties?.priority).toBe(130);
    expect(created.properties?.access).toBe("Allow");
    expect(calls.map((call) => call.method)).toEqual(["GET", "GET", "PUT"]);
    expect(new URL(calls[2]?.url ?? "").pathname.endsWith(`/securityRules/${RULE_NAME}`)).toBe(true);
  });

  test("deleteSecurityRule issues DELETE and resolves", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const client = new NetworkSecurityGroupClient({ fetch });
    await client.deleteSecurityRule({
      subscriptionId: SUBSCRIPTION_ID,
      resourceGroupName: RESOURCE_GROUP,
      networkSecurityGroupName: NSG_NAME,
      securityRuleName: RULE_NAME,
    });
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(NSG_LIST)
    );
    const client = new NetworkSecurityGroupClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.listAllNetworkSecurityGroups({ subscriptionId: SUBSCRIPTION_ID })
    ).resolves.toEqual(NSG_LIST);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new NetworkSecurityGroupClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .listNetworkSecurityGroups({
        subscriptionId: SUBSCRIPTION_ID,
        resourceGroupName: RESOURCE_GROUP,
      })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "missing" }, 404));
    const client = new NetworkSecurityGroupClient({ fetch, maxRetries: 3 });
    await expect(
      client.getNetworkSecurityGroup({
        subscriptionId: SUBSCRIPTION_ID,
        resourceGroupName: RESOURCE_GROUP,
        networkSecurityGroupName: NSG_NAME,
      })
    ).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new NetworkSecurityGroupClient({ fetch, maxRetries: 0 });
    await expect(
      client.listAllNetworkSecurityGroups({ subscriptionId: SUBSCRIPTION_ID })
    ).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters, CRLF injection and unsupported protocols", async () => {
    const { fetch } = mockFetch(() => json(NSG_LIST));
    const client = new NetworkSecurityGroupClient({ fetch, maxRetries: 0 });
    expect(() => client.buildUrl("/subscriptions/subid")).not.toThrow();
    await expect(client.listAllNetworkSecurityGroups({ subscriptionId: "" })).rejects.toThrow(
      "Missing required path parameter: subscriptionId"
    );
    const injected = new NetworkSecurityGroupClient({
      fetch,
      headers: { "X-Test": "a\r\nX-Evil: 1" },
    });
    await expect(
      injected.listAllNetworkSecurityGroups({ subscriptionId: SUBSCRIPTION_ID })
    ).rejects.toThrow("Invalid CRLF sequence");
    const ftp = new NetworkSecurityGroupClient({ baseUrl: "ftp://example.test" });
    expect(() => ftp.buildUrl("/subscriptions/subid")).toThrow("Unsupported protocol");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new NetworkSecurityGroupClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.listAllNetworkSecurityGroups({
        subscriptionId: SUBSCRIPTION_ID,
        signal: controller.signal,
      })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(12);
    expect(keys).toContain(
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}/securityRules"
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list_all_network_security_groups handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(NSG_LIST));
    const tools = createMcpTools(new NetworkSecurityGroupClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_all_network_security_groups");
    if (!tool) {
      throw new Error("list_all_network_security_groups tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUBSCRIPTION_ID });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(NSG_LIST));
  });

  test("get_network_security_group validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new NetworkSecurityGroupClient({ fetch }));
    const invalid = await server.callTool("get_network_security_group", {
      resourceGroupName: RESOURCE_GROUP,
    });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("get_network_security_group", {
      subscriptionId: SUBSCRIPTION_ID,
      resourceGroupName: RESOURCE_GROUP,
      networkSecurityGroupName: NSG_NAME,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("delete_security_rule serialises the empty result and unknown tools error", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new NetworkSecurityGroupClient({ fetch }));
    const result = await server.callTool("delete_security_rule", {
      subscriptionId: SUBSCRIPTION_ID,
      resourceGroupName: RESOURCE_GROUP,
      networkSecurityGroupName: NSG_NAME,
      securityRuleName: RULE_NAME,
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(12);
  });

  test("create_or_update_security_rule forwards the Zod-parsed body", async () => {
    const { fetch, calls } = mockFetch(() => json(RULE));
    const tools = createMcpTools(new NetworkSecurityGroupClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "create_or_update_security_rule");
    if (!tool) {
      throw new Error("create_or_update_security_rule tool missing");
    }
    const result = await tool.handler({
      subscriptionId: SUBSCRIPTION_ID,
      resourceGroupName: RESOURCE_GROUP,
      networkSecurityGroupName: NSG_NAME,
      securityRuleName: RULE_NAME,
      body: RULE,
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    const sent = calls[0]?.body ?? "{}";
    expect(JSON.parse(sent)).toEqual(JSON.parse(JSON.stringify(RULE)));
  });
});
