import { describe, expect, test } from "bun:test";
import {
  ApiError,
  EventHubClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type IpFilterRule,
  type NetworkRuleSet,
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
const RESOURCE_GROUP = "myResourceGroup";
const NAMESPACE = "sdk-Namespace-5849";
const CLUSTER = "testCluster";
const IP_RULE = "sdk-IPFilterRules-7337";
const VNET_RULE = "sdk-VirtualNetworkRules-9191";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /providers/Microsoft.EventHub/operations",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.EventHub/availableClusterRegions",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.EventHub/namespaces",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/clusters",
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/clusters/{clusterName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/clusters/{clusterName}",
      "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/clusters/{clusterName}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/clusters/{clusterName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/clusters/{clusterName}/namespaces",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/clusters/{clusterName}/quotaConfiguration/default",
      "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/clusters/{clusterName}/quotaConfiguration/default",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/namespaces",
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/namespaces/{namespaceName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/namespaces/{namespaceName}",
      "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/namespaces/{namespaceName}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/namespaces/{namespaceName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/namespaces/{namespaceName}/ipfilterrules",
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/namespaces/{namespaceName}/ipfilterrules/{ipFilterRuleName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/namespaces/{namespaceName}/ipfilterrules/{ipFilterRuleName}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/namespaces/{namespaceName}/ipfilterrules/{ipFilterRuleName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/namespaces/{namespaceName}/networkRuleSets/default",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/namespaces/{namespaceName}/networkRuleSets/default",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/namespaces/{namespaceName}/virtualnetworkrules",
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/namespaces/{namespaceName}/virtualnetworkrules/{virtualNetworkRuleName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/namespaces/{namespaceName}/virtualnetworkrules/{virtualNetworkRuleName}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/namespaces/{namespaceName}/virtualnetworkrules/{virtualNetworkRuleName}",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("EventHubClient", () => {
  test("namespacesList targets the management host with api-version and decodes JSON", async () => {
    const payload = {
      value: [{ id: `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}`, name: NAMESPACE }],
      nextLink: "next",
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new EventHubClient({ fetch, token: "secret-token" });
    const result = await client.namespacesList(SUBSCRIPTION);
    expect(result).toEqual(payload);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`/subscriptions/${SUBSCRIPTION}/providers/Microsoft.EventHub/namespaces`);
    expect(url.searchParams.get("api-version")).toBe("2018-01-01-preview");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("namespace createOrUpdate sends a JSON body and returns the created namespace", async () => {
    const created = { id: "id", name: NAMESPACE, properties: { provisioningState: "Created" } };
    const { fetch, calls } = mockFetch(() => json(created, 201));
    const client = createClient({ fetch });
    const result = await client.namespacesCreateOrUpdate(SUBSCRIPTION, RESOURCE_GROUP, NAMESPACE, {
      location: "South Central US",
      sku: { name: "Standard", capacity: 1 },
    });
    expect(result).toEqual(created);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      location: "South Central US",
      sku: { name: "Standard", capacity: 1 },
    });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.EventHub/namespaces/${NAMESPACE}`
    );
  });

  test("ip filter rule create, get and delete resolve correctly", async () => {
    const rule: IpFilterRule = {
      name: IP_RULE,
      properties: { action: "Accept", filterName: IP_RULE, ipMask: "13.78.143.246/32" },
    };
    const { fetch, calls } = mockFetch(() => json(rule));
    const client = createClient({ fetch });
    await expect(
      client.namespacesCreateOrUpdateIpFilterRule(SUBSCRIPTION, RESOURCE_GROUP, NAMESPACE, IP_RULE, rule)
    ).resolves.toEqual(rule);
    await expect(
      client.namespacesGetIpFilterRule(SUBSCRIPTION, RESOURCE_GROUP, NAMESPACE, IP_RULE)
    ).resolves.toEqual(rule);
    await expect(
      client.namespacesDeleteIpFilterRule(SUBSCRIPTION, RESOURCE_GROUP, NAMESPACE, IP_RULE)
    ).resolves.toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["PUT", "GET", "DELETE"]);
    expect(new URL(calls[2]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.EventHub/namespaces/${NAMESPACE}/ipfilterrules/${IP_RULE}`
    );
  });

  test("network rule set get/put and virtual network rule listing keep path parameters intact", async () => {
    const ruleSet: NetworkRuleSet = {
      name: "default",
      properties: {
        defaultAction: "Deny",
        ipRules: [{ action: "Allow", ipMask: "1.1.1.1" }],
        virtualNetworkRules: [{ ignoreMissingVnetServiceEndpoint: true, subnet: { id: "subnet-id" } }],
      },
    };
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/virtualnetworkrules") ? json({ value: [] }) : json(ruleSet)
    );
    const client = createClient({ fetch });
    await expect(
      client.namespacesGetNetworkRuleSet(SUBSCRIPTION, RESOURCE_GROUP, NAMESPACE)
    ).resolves.toEqual(ruleSet);
    await expect(
      client.namespacesCreateOrUpdateNetworkRuleSet(SUBSCRIPTION, RESOURCE_GROUP, NAMESPACE, ruleSet)
    ).resolves.toEqual(ruleSet);
    await expect(
      client.namespacesListVirtualNetworkRules(SUBSCRIPTION, RESOURCE_GROUP, NAMESPACE)
    ).resolves.toEqual({ value: [] });
    expect(calls.map((call) => call.method)).toEqual(["GET", "PUT", "GET"]);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.EventHub/namespaces/${NAMESPACE}/networkRuleSets/default`
    );
  });

  test("cluster lifecycle covers get, patch, put and delete", async () => {
    const cluster = { id: "id", name: CLUSTER, sku: { name: "Dedicated", capacity: 4 } as const };
    const { fetch, calls } = mockFetch(() => json(cluster));
    const client = createClient({ fetch });
    await expect(client.clustersGet(SUBSCRIPTION, RESOURCE_GROUP, CLUSTER)).resolves.toEqual(cluster);
    await expect(
      client.clustersPatch(SUBSCRIPTION, RESOURCE_GROUP, CLUSTER, { tags: { tag3: "value3" } })
    ).resolves.toEqual(cluster);
    await expect(client.clustersPut(SUBSCRIPTION, RESOURCE_GROUP, CLUSTER, cluster)).resolves.toEqual(cluster);
    await expect(client.clustersDelete(SUBSCRIPTION, RESOURCE_GROUP, CLUSTER)).resolves.toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["GET", "PATCH", "PUT", "DELETE"]);
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const operations = { value: [{ name: "Microsoft.EventHub/register/action" }] };
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(operations)
    );
    const client = new EventHubClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.operationsList()).resolves.toEqual(operations);
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ message: "down" }, 503));
    const failing = new EventHubClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing.clustersGet(SUBSCRIPTION, RESOURCE_GROUP, CLUSTER).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, malformed JSON and cross-origin base URLs", async () => {
    const traversal = new EventHubClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(traversal.namespacesGet(SUBSCRIPTION, RESOURCE_GROUP, "..")).rejects.toThrow(
      "Path traversal segment rejected"
    );

    const malformed = new EventHubClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.operationsList()).rejects.toThrow("Malformed JSON response");

    expect(() => new EventHubClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers")).toThrow(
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

  test("namespaces_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [{ name: NAMESPACE }] }));
    const tools = createMcpTools(new EventHubClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "namespaces_list");
    if (!tool) {
      throw new Error("namespaces_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUBSCRIPTION });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"value\":[{\"name\":\"sdk-Namespace-5849\"}]}");
  });

  test("namespaces_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new EventHubClient({ fetch }));
    const invalid = await server.callTool("namespaces_get", { subscriptionId: SUBSCRIPTION, resourceGroupName: "", namespaceName: NAMESPACE });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("namespaces_get", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      namespaceName: NAMESPACE,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("namespaces_create_or_update_ip_filter_rule forwards the parsed body and unknown tools fail", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: IP_RULE }, 200));
    const server = createMcpServer(new EventHubClient({ fetch }));
    const result = await server.callTool("namespaces_create_or_update_ip_filter_rule", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      namespaceName: NAMESPACE,
      ipFilterRuleName: IP_RULE,
      body: { properties: { action: "Accept", filterName: IP_RULE, ipMask: "13.78.143.246/32" } },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      properties: { action: "Accept", filterName: IP_RULE, ipMask: "13.78.143.246/32" },
    });

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(26);
  });
});
