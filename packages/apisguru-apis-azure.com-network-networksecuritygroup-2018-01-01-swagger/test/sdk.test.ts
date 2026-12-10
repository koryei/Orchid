import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: URL;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(handler: (url: URL, init: RequestInit | undefined, call: number) => Response): {
  fetch: FetchLike;
  calls: Recorded[];
} {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    const body = typeof init?.body === "string" ? init.body : undefined;
    calls.push({ url, method: init?.method ?? "GET", headers, body });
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

const SUBSCRIPTION = "subid";
const GROUP = "rg1";
const NSG = "testnsg";
const RULE = "rule1";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toHaveLength(12);
    expect(new Set(keys).size).toBe(12);
    expect(keys).toContain(`GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/networkSecurityGroups`);
    expect(keys).toContain(
      `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}/securityRules/{securityRuleName}`
    );
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listAllNetworkSecurityGroups builds the subscription path with api-version and auth", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: NSG }] }));
    const client = new OrchidClient({ fetch, subscriptionId: SUBSCRIPTION, token: "secret-token" });
    const result = await client.listAllNetworkSecurityGroups();
    expect(result["value"]).toEqual([{ name: NSG }]);
    expect(calls).toHaveLength(1);
    const call = calls[0];
    if (!call) throw new Error("no call recorded");
    expect(call.method).toBe("GET");
    expect(call.url.origin).toBe("https://management.azure.com");
    expect(call.url.pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Network/networkSecurityGroups`
    );
    expect(call.url.searchParams.get("api-version")).toBe("2018-01-01");
    expect(call.headers.get("Authorization")).toBe("Bearer secret-token");
    expect(call.headers.get("Accept")).toBe("application/json");
  });

  test("listNetworkSecurityGroups scopes to a resource group", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch, subscriptionId: SUBSCRIPTION });
    await client.listNetworkSecurityGroups({ resourceGroupName: GROUP });
    expect(calls[0]?.url.pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/${GROUP}/providers/Microsoft.Network/networkSecurityGroups`
    );
  });

  test("getNetworkSecurityGroup forwards $expand and returns the decoded group", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: NSG, location: "westus" }));
    const client = new OrchidClient({ fetch, subscriptionId: SUBSCRIPTION });
    const group = await client.getNetworkSecurityGroup({
      resourceGroupName: GROUP,
      networkSecurityGroupName: NSG,
      expand: "securityRules",
    });
    expect(group["name"]).toBe(NSG);
    expect(calls[0]?.url.searchParams.get("$expand")).toBe("securityRules");
  });

  test("createOrUpdateNetworkSecurityGroup sends a JSON body with PUT", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: NSG }, 201));
    const client = new OrchidClient({ fetch, subscriptionId: SUBSCRIPTION });
    await client.createOrUpdateNetworkSecurityGroup(
      { resourceGroupName: GROUP, networkSecurityGroupName: NSG },
      { location: "eastus" }
    );
    const call = calls[0];
    if (!call) throw new Error("no call recorded");
    expect(call.method).toBe("PUT");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(call.body ?? "{}")).toEqual({ location: "eastus" });
  });

  test("updateNetworkSecurityGroupTags PATCHes tags", async () => {
    const { fetch, calls } = mockFetch(() => json({ tags: { tag1: "value1" } }));
    const client = new OrchidClient({ fetch, subscriptionId: SUBSCRIPTION });
    await client.updateNetworkSecurityGroupTags(
      { resourceGroupName: GROUP, networkSecurityGroupName: NSG },
      { tags: { tag1: "value1" } }
    );
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ tags: { tag1: "value1" } });
  });

  test("deleteNetworkSecurityGroup tolerates empty 204 responses", async () => {
    const { fetch, calls } = mockFetch(() => new Response("", { status: 204 }));
    const client = new OrchidClient({ fetch, subscriptionId: SUBSCRIPTION });
    const result = await client.deleteNetworkSecurityGroup({
      resourceGroupName: GROUP,
      networkSecurityGroupName: NSG,
    });
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("default and custom security rule operations hit their own paths", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "AllowVnetInBound" }));
    const client = new OrchidClient({ fetch, subscriptionId: SUBSCRIPTION });
    await client.listDefaultSecurityRules({ resourceGroupName: GROUP, networkSecurityGroupName: NSG });
    await client.getDefaultSecurityRule({
      resourceGroupName: GROUP,
      networkSecurityGroupName: NSG,
      defaultSecurityRuleName: "AllowVnetInBound",
    });
    await client.listSecurityRules({ resourceGroupName: GROUP, networkSecurityGroupName: NSG });
    await client.getSecurityRule({
      resourceGroupName: GROUP,
      networkSecurityGroupName: NSG,
      securityRuleName: RULE,
    });
    expect(calls.map((call) => call.url.pathname)).toEqual([
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/${GROUP}/providers/Microsoft.Network/networkSecurityGroups/${NSG}/defaultSecurityRules`,
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/${GROUP}/providers/Microsoft.Network/networkSecurityGroups/${NSG}/defaultSecurityRules/AllowVnetInBound`,
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/${GROUP}/providers/Microsoft.Network/networkSecurityGroups/${NSG}/securityRules`,
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/${GROUP}/providers/Microsoft.Network/networkSecurityGroups/${NSG}/securityRules/${RULE}`,
    ]);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUBSCRIPTION, baseDelayMs: 1 });
    await expect(client.listAllNetworkSecurityGroups()).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError once retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, subscriptionId: SUBSCRIPTION, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listAllNetworkSecurityGroups().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, subscriptionId: SUBSCRIPTION, maxRetries: 3 });
    await expect(client.listAllNetworkSecurityGroups()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, subscriptionId: SUBSCRIPTION, maxRetries: 0 });
    await expect(client.listAllNetworkSecurityGroups()).rejects.toThrow("Malformed JSON response");
  });

  test("blocks SSRF via cross-origin base URLs and path traversal segments", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test", subscriptionId: SUBSCRIPTION });
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x", {})).toThrow("Unsupported protocol");
    const safe = new OrchidClient({ subscriptionId: SUBSCRIPTION });
    expect(() => safe.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "../admin" })).toThrow(
      "Invalid path parameter"
    );
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, subscriptionId: SUBSCRIPTION, maxRetries: 0 });
    await expect(client.listAllNetworkSecurityGroups({ signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one strict tool per OpenAPI operation", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(12);
    expect(new Set(keys).size).toBe(12);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list tool executes the SDK call through the injected client", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: NSG }] }));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: SUBSCRIPTION }));
    const tool = tools.find((entry) => entry.name === "network_security_groups_list");
    if (!tool) throw new Error("network_security_groups_list tool missing");
    const result = await tool.handler({ resourceGroupName: GROUP });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ value: [{ name: NSG }] }));
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2018-01-01");
  });

  test("rule creation tool validates input and forwards the body", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: RULE }, 201));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUBSCRIPTION }));
    const result = await server.callTool("security_rules_create_or_update", {
      resourceGroupName: GROUP,
      networkSecurityGroupName: NSG,
      securityRuleName: RULE,
      properties: { protocol: "Tcp", access: "Allow", direction: "Inbound", priority: 130 },
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      properties: { protocol: "Tcp", access: "Allow", direction: "Inbound", priority: 130 },
    });
  });

  test("invalid input and HTTP failures become tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad" }, 400));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUBSCRIPTION }));
    const invalid = await server.callTool("network_security_groups_get", { resourceGroupName: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("network_security_groups_list_all", {});
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("unknown tools return an error result and listTools reports every tool", async () => {
    const server = createMcpServer(
      new OrchidClient({ fetch: mockFetch(() => json({})).fetch, subscriptionId: SUBSCRIPTION })
    );
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(12);
  });
});
