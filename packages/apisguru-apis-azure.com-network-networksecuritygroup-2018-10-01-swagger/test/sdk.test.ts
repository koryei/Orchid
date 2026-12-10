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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
      body: typeof init?.body === "string" ? init.body : undefined,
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

const NSG_ITEMS =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}";

const SPEC_OPERATIONS: string[] = [
  "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/networkSecurityGroups",
  "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups",
  `DELETE ${NSG_ITEMS}`,
  `GET ${NSG_ITEMS}`,
  `PATCH ${NSG_ITEMS}`,
  `PUT ${NSG_ITEMS}`,
  `GET ${NSG_ITEMS}/defaultSecurityRules`,
  `GET ${NSG_ITEMS}/defaultSecurityRules/{defaultSecurityRuleName}`,
  `GET ${NSG_ITEMS}/securityRules`,
  `DELETE ${NSG_ITEMS}/securityRules/{securityRuleName}`,
  `GET ${NSG_ITEMS}/securityRules/{securityRuleName}`,
  `PUT ${NSG_ITEMS}/securityRules/{securityRuleName}`,
];

const NSG_URL =
  "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/networkSecurityGroups/testnsg";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys: string[] = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toEqual(SPEC_OPERATIONS);
    expect(new Set(keys).size).toBe(SPEC_OPERATIONS.length);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listAllNetworkSecurityGroups fills the subscription path and api-version", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: "nsg1" }] }));
    const client = new OrchidClient({ fetch, accessToken: "token-1" });
    const result = await client.listAllNetworkSecurityGroups({ subscriptionId: "subid" });
    expect(result.value?.[0]?.name).toBe("nsg1");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      "/subscriptions/subid/providers/Microsoft.Network/networkSecurityGroups"
    );
    expect(url.searchParams.get("api-version")).toBe("2018-10-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listNetworkSecurityGroups encodes the resource group segment", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch, apiVersion: "2020-01-01" });
    await client.listNetworkSecurityGroups({ subscriptionId: "subid", resourceGroupName: "rg 1/a" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/subid/resourceGroups/rg%201%2Fa/providers/Microsoft.Network/networkSecurityGroups"
    );
    expect(url.searchParams.get("api-version")).toBe("2020-01-01");
    expect(calls[0]?.headers.get("Authorization")).toBeNull();
  });

  test("getNetworkSecurityGroup forwards $expand and resolves token factories", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "testnsg", tags: { a: "b" } }));
    const client = new OrchidClient({ fetch, accessToken: async () => "dynamic-token" });
    const nsg = await client.getNetworkSecurityGroup({
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      networkSecurityGroupName: "testnsg",
      expand: "securityRules",
    });
    expect(nsg.name).toBe("testnsg");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(NSG_URL);
    expect(url.searchParams.get("$expand")).toBe("securityRules");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer dynamic-token");
  });

  test("createOrUpdateNetworkSecurityGroup sends a JSON PUT body", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "testnsg" }, 201));
    const client = new OrchidClient({ fetch });
    const created = await client.createOrUpdateNetworkSecurityGroup({
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      networkSecurityGroupName: "testnsg",
      body: { location: "eastus", properties: { securityRules: [] } },
    });
    expect(created.name).toBe("testnsg");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      location: "eastus",
      properties: { securityRules: [] },
    });
  });

  test("updateNetworkSecurityGroupTags PATCHes a tags object", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "testnsg", tags: { tag1: "value1" } }));
    const client = new OrchidClient({ fetch });
    const updated = await client.updateNetworkSecurityGroupTags({
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      networkSecurityGroupName: "testnsg",
      tags: { tag1: "value1" },
    });
    expect(updated.tags).toEqual({ tag1: "value1" });
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ tags: { tag1: "value1" } });
  });

  test("delete operations tolerate 202 and 204 empty bodies", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? new Response(null, { status: 202 }) : new Response(null, { status: 204 })
    );
    const client = new OrchidClient({ fetch });
    await expect(
      client.deleteNetworkSecurityGroup({
        subscriptionId: "subid",
        resourceGroupName: "rg1",
        networkSecurityGroupName: "testnsg",
      })
    ).resolves.toBeUndefined();
    await expect(
      client.deleteSecurityRule({
        subscriptionId: "subid",
        resourceGroupName: "rg1",
        networkSecurityGroupName: "testnsg",
        securityRuleName: "rule1",
      })
    ).resolves.toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["DELETE", "DELETE"]);
  });

  test("default security rule operations hit their dedicated paths", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ name: "AllowVnetInBound", properties: { priority: 65000 } })
    );
    const client = new OrchidClient({ fetch });
    await client.listDefaultSecurityRules({
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      networkSecurityGroupName: "testnsg",
    });
    const rule = await client.getDefaultSecurityRule({
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      networkSecurityGroupName: "testnsg",
      defaultSecurityRuleName: "AllowVnetInBound",
    });
    expect(rule.properties?.priority).toBe(65000);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${NSG_URL}/defaultSecurityRules`);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      `${NSG_URL}/defaultSecurityRules/AllowVnetInBound`
    );
  });

  test("security rule read/write operations round-trip through the SDK", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ value: [] }) : json({ name: "rule1", properties: { access: "Deny" } })
    );
    const client = new OrchidClient({ fetch });
    await client.listSecurityRules({
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      networkSecurityGroupName: "testnsg",
    });
    const created = await client.createOrUpdateSecurityRule({
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      networkSecurityGroupName: "testnsg",
      securityRuleName: "rule1",
      body: { properties: { access: "Deny", direction: "Outbound", protocol: "*", priority: 100 } },
    });
    const fetched = await client.getSecurityRule({
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      networkSecurityGroupName: "testnsg",
      securityRuleName: "rule1",
    });
    expect(created.properties?.access).toBe("Deny");
    expect(fetched.name).toBe("rule1");
    expect(calls.map((call) => call.method)).toEqual(["GET", "PUT", "GET"]);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(`${NSG_URL}/securityRules/rule1`);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listAllNetworkSecurityGroups({ subscriptionId: "subid" })).resolves.toEqual({
      value: [],
    });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .listAllNetworkSecurityGroups({ subscriptionId: "subid" })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(
      client.getNetworkSecurityGroup({
        subscriptionId: "subid",
        resourceGroupName: "rg1",
        networkSecurityGroupName: "testnsg",
      })
    ).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(
      client.listSecurityRules({
        subscriptionId: "subid",
        resourceGroupName: "rg1",
        networkSecurityGroupName: "testnsg",
      })
    ).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.listAllNetworkSecurityGroups(
        { subscriptionId: "subid" },
        { signal: controller.signal }
      )
    ).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and missing path parameters", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions")).toThrow("Unsupported protocol");
    const { fetch } = mockFetch(() => json({}));
    const other = new OrchidClient({ fetch });
    await expect(other.listAllNetworkSecurityGroups({ subscriptionId: "" })).rejects.toThrow(
      "Missing path parameter: subscriptionId"
    );
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "value\r\nInjected: 1" } });
    await expect(client.listAllNetworkSecurityGroups({ subscriptionId: "subid" })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys: string[] = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`).sort();
    expect(keys).toEqual([...SPEC_OPERATIONS].sort());
    expect(keys).toHaveLength(SPEC_OPERATIONS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(tool.inputSchema.safeParse({}).success).toBe(false);
    }
  });

  test("network_security_groups_get handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "testnsg" }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "network_security_groups_get");
    if (!tool) {
      throw new Error("network_security_groups_get tool missing");
    }
    const result = await tool.handler({
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      networkSecurityGroupName: "testnsg",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"name":"testnsg"}');
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(NSG_URL);
  });

  test("security_rules_create_or_update forwards a validated body", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "rule1" }, 201));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("security_rules_create_or_update", {
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      networkSecurityGroupName: "testnsg",
      securityRuleName: "rule1",
      body: { properties: { access: "Allow", direction: "Inbound", protocol: "Tcp", priority: 130 } },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      properties: { access: "Allow", direction: "Inbound", protocol: "Tcp", priority: 130 },
    });
  });

  test("delete tools report success and validate their scope", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 200 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const deleted = await server.callTool("security_rules_delete", {
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      networkSecurityGroupName: "testnsg",
      securityRuleName: "rule1",
    });
    expect(deleted.content[0]?.text).toBe("deleted");
    const invalid = await server.callTool("security_rules_delete", { subscriptionId: "subid" });
    expect(invalid.isError).toBe(true);
  });

  test("handlers validate input and report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("network_security_groups_update_tags", {
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      networkSecurityGroupName: "testnsg",
      tags: { ok: 1 },
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("network_security_groups_list_all", {
      subscriptionId: "subid",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SPEC_OPERATIONS.length);
  });
});
