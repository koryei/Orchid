import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type FirewallRule,
  type Server,
  type ServerListResult,
  type VirtualNetworkRule,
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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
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

const SERVER: Server = {
  id: "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.DBforMariaDB/servers/srv",
  location: "westus",
  name: "srv",
  properties: { administratorLogin: "cloudsa", version: "5.7", sslEnforcement: "Enabled" },
  sku: { capacity: 2, family: "Gen5", name: "GP_Gen5_2", tier: "GeneralPurpose" },
  type: "Microsoft.DBforMariaDB/servers",
};

const SERVER_LIST: ServerListResult = { value: [SERVER] };

const FIREWALL_RULE: FirewallRule = {
  id: "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.DBforMariaDB/servers/srv/firewallRules/rule1",
  name: "rule1",
  properties: { endIpAddress: "255.255.255.255", startIpAddress: "0.0.0.0" },
  type: "Microsoft.DBforMariaDB/servers/firewallRules",
};

const VNET_RULE: VirtualNetworkRule = {
  id: "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.DBforMariaDB/servers/srv/virtualNetworkRules/vnet1",
  name: "vnet1",
  properties: { ignoreMissingVnetServiceEndpoint: false, state: "Ready", virtualNetworkSubnetId: "/subnets/x" },
  type: "Microsoft.DBforMariaDB/servers/virtualNetworkRules",
};

describe("SDK endpoint manifest", () => {
  test("covers every path/method of the MariaDB OpenAPI document", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toHaveLength(42);
    expect(new Set(keys).size).toBe(42);
    expect(keys).toContain("GET /providers/Microsoft.DBforMariaDB/operations");
    expect(keys).toContain(
      "POST /subscriptions/{subscriptionId}/providers/Microsoft.DBforMariaDB/checkNameAvailability"
    );
    expect(keys).toContain(
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMariaDB/servers/{serverName}/configurations/{configurationName}"
    );
    expect(keys).toContain(
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMariaDB/servers/{serverName}/virtualNetworkRules/{virtualNetworkRuleName}"
    );
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("serversList targets the subscription servers path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(SERVER_LIST));
    const client = new OrchidClient({ fetch });
    const result = await client.serversList({ subscriptionId: "sub" });
    expect(result).toEqual(SERVER_LIST);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/subscriptions/sub/providers/Microsoft.DBforMariaDB/servers");
    expect(url.searchParams.get("api-version")).toBe("2018-06-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("serversGet interpolates and encodes every path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json(SERVER));
    const client = createClient({ fetch });
    const result = await client.serversGet({
      subscriptionId: "sub id",
      resourceGroupName: "rg/one",
      serverName: "srv one",
    });
    expect(result).toEqual(SERVER);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub%20id/resourceGroups/rg%2Fone/providers/Microsoft.DBforMariaDB/servers/srv%20one"
    );
  });

  test("serversCreate sends PUT with a JSON body and bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(SERVER, 201));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const created = await client.serversCreate({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      serverName: "srv",
      body: {
        location: "westus",
        properties: { createMode: "Default", sslEnforcement: "Enabled" },
      },
    });
    expect(created).toEqual(SERVER);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      location: "westus",
      properties: { createMode: "Default", sslEnforcement: "Enabled" },
    });
  });

  test("serversDelete resolves with undefined on an empty 204", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(
      client.serversDelete({ subscriptionId: "sub", resourceGroupName: "rg", serverName: "srv" })
    ).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("firewallRulesCreateOrUpdate issues PUT on the firewall rule path", async () => {
    const { fetch, calls } = mockFetch(() => json(FIREWALL_RULE, 201));
    const client = new OrchidClient({ fetch });
    const rule = await client.firewallRulesCreateOrUpdate({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      serverName: "srv",
      resourceName: "rule1",
      body: FIREWALL_RULE,
    });
    expect(rule).toEqual(FIREWALL_RULE);
    expect(calls[0]?.method).toBe("PUT");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.DBforMariaDB/servers/srv/firewallRules/rule1"
    );
  });

  test("queryTextsListByServer repeats the queryIds query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch });
    await client.queryTextsListByServer({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      serverName: "srv",
      queryIds: ["1", "2"],
    });
    expect(new URL(calls[0]?.url ?? "").searchParams.getAll("queryIds")).toEqual(["1", "2"]);
  });

  test("virtualNetworkRulesGet reads a single rule", async () => {
    const { fetch, calls } = mockFetch(() => json(VNET_RULE));
    const client = new OrchidClient({ fetch });
    const rule = await client.virtualNetworkRulesGet({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      serverName: "srv",
      resourceName: "vnet1",
    });
    expect(rule).toEqual(VNET_RULE);
    expect(calls[0]?.method).toBe("GET");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(SERVER_LIST)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.serversList({ subscriptionId: "sub" })).resolves.toEqual(SERVER_LIST);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "503", message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.serversList({ subscriptionId: "sub" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "503", message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "NotFound" } }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.serversList({ subscriptionId: "sub" })).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.serversList({ subscriptionId: "sub" })).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters and unsupported protocols", () => {
    const client = new OrchidClient();
    expect(() =>
      client.serversGet({ subscriptionId: "", resourceGroupName: "rg", serverName: "srv" })
    ).toThrow("Missing required path parameter");
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers/x")).toThrow(
      "Unsupported protocol"
    );
  });

  test("percent-encodes CRLF in path parameters instead of injecting headers", async () => {
    const { fetch, calls } = mockFetch(() => json(SERVER));
    const client = new OrchidClient({ fetch });
    await client.serversGet({ subscriptionId: "sub", resourceGroupName: "rg\r\nX-Evil: 1", serverName: "srv" });
    const pathname = new URL(calls[0]?.url ?? "").pathname;
    expect(pathname).toContain("rg%0D%0AX-Evil%3A%201");
    expect(pathname.includes("\r")).toBe(false);
    expect(calls[0]?.headers.get("X-Evil")).toBeNull();
  });

  test("rejects CRLF sequences in injected header values", async () => {
    const { fetch } = mockFetch(() => json(SERVER_LIST));
    const poisoned = new OrchidClient({ fetch, accessToken: "abc\r\nX-Injected: 1" });
    await expect(poisoned.serversList({ subscriptionId: "sub" })).rejects.toThrow("Invalid CRLF sequence");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.serversList({ subscriptionId: "sub" }, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(42);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(42);
    expect(keys).toContain(
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMariaDB/servers/{serverName}/waitStatistics/{waitStatisticsId}"
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("operations_list handler executes the SDK call", async () => {
    const payload = { value: [{ name: "Microsoft.DBforMariaDB/servers/read" }] };
    const { fetch } = mockFetch(() => json(payload));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "operations_list");
    if (!tool) {
      throw new Error("operations_list tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(payload));
  });

  test("servers_get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "AuthorizationFailed" } }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("servers_get", { subscriptionId: "sub" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("servers_get", {
      subscriptionId: "sub",
      resourceGroupName: "rg",
      serverName: "srv",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("servers_list returns serialized data and unknown tools error", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(SERVER_LIST)).fetch }));
    const ok = await server.callTool("servers_list", { subscriptionId: "sub" });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(SERVER_LIST));
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(42);
  });

  test("firewall_rules_delete handler deletes and serializes the empty result", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "firewall_rules_delete");
    if (!tool) {
      throw new Error("firewall_rules_delete tool missing");
    }
    const result = await tool.handler({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      serverName: "srv",
      resourceName: "rule1",
    });
    expect(result.content[0]?.text).toBe("null");
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("query_texts_list_by_server rejects an empty queryIds array", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({ value: [] })).fetch }));
    const invalid = await server.callTool("query_texts_list_by_server", {
      subscriptionId: "sub",
      resourceGroupName: "rg",
      serverName: "srv",
      queryIds: [],
    });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
  });
});
