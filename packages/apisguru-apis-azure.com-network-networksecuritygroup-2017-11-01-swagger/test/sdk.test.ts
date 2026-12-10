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

function empty(status: number): Response {
  return new Response(null, { status });
}

const SUB = "subid";
const RG = "rg1";
const NSG = "testnsg";
const RULE = "rule1";
const NSG_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}";
const NSG_BASE = `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Network/networkSecurityGroups/${NSG}`;

const nsgBody = {
  id: NSG_BASE,
  location: "eastus",
  name: NSG,
  properties: { provisioningState: "Succeeded", securityRules: [] },
};

const ruleBody = {
  id: `${NSG_BASE}/securityRules/${RULE}`,
  name: RULE,
  properties: {
    access: "Allow",
    direction: "Inbound",
    priority: 100,
    protocol: "Tcp",
    destinationPortRange: "80",
    sourceAddressPrefix: "*",
  },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(keys).toHaveLength(12);
    expect(new Set(keys).size).toBe(12);
    expect(keys).toContain(
      `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/networkSecurityGroups`
    );
    expect(keys).toContain(`DELETE ${NSG_TEMPLATE}`);
    expect(keys).toContain(`PATCH ${NSG_TEMPLATE}`);
    expect(keys).toContain(`PUT ${NSG_TEMPLATE}/securityRules/{securityRuleName}`);
    expect(keys).toContain(`GET ${NSG_TEMPLATE}/defaultSecurityRules/{defaultSecurityRuleName}`);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("networkSecurityGroupsListAll hits the subscription path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [nsgBody] }));
    const client = new OrchidClient({ fetch });
    const result = await client.networkSecurityGroupsListAll({ subscriptionId: SUB });
    expect(result.value).toHaveLength(1);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      `/subscriptions/${SUB}/providers/Microsoft.Network/networkSecurityGroups`
    );
    expect(url.searchParams.get("api-version")).toBe("2017-11-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("networkSecurityGroupsList encodes the resource group and honours apiVersion override", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch, baseUrl: "https://example.test/azure/" });
    await client.networkSecurityGroupsList({
      subscriptionId: SUB,
      resourceGroupName: "rg 1/2",
      apiVersion: "2020-01-01",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/azure/subscriptions/${SUB}/resourceGroups/rg%201%2F2/providers/Microsoft.Network/networkSecurityGroups`
    );
    expect(url.searchParams.get("api-version")).toBe("2020-01-01");
  });

  test("networkSecurityGroupsGet forwards $expand and returns the resource", async () => {
    const { fetch, calls } = mockFetch(() => json(nsgBody));
    const client = new OrchidClient({ fetch });
    const nsg = await client.networkSecurityGroupsGet({
      subscriptionId: SUB,
      resourceGroupName: RG,
      networkSecurityGroupName: NSG,
      expand: "securityRules",
    });
    expect(nsg.name).toBe(NSG);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(NSG_BASE);
    expect(url.searchParams.get("$expand")).toBe("securityRules");
  });

  test("networkSecurityGroupsGet omits $expand when not supplied", async () => {
    const { fetch, calls } = mockFetch(() => json(nsgBody));
    const client = new OrchidClient({ fetch });
    await client.networkSecurityGroupsGet({
      subscriptionId: SUB,
      resourceGroupName: RG,
      networkSecurityGroupName: NSG,
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.has("$expand")).toBe(false);
  });

  test("networkSecurityGroupsCreateOrUpdate sends a JSON PUT body", async () => {
    const { fetch, calls } = mockFetch(() => json(nsgBody, 201));
    const client = new OrchidClient({ fetch });
    const created = await client.networkSecurityGroupsCreateOrUpdate({
      subscriptionId: SUB,
      resourceGroupName: RG,
      networkSecurityGroupName: NSG,
      parameters: { location: "eastus", tags: { env: "test" } },
    });
    expect(created.name).toBe(NSG);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ location: "eastus", tags: { env: "test" } });
  });

  test("networkSecurityGroupsUpdateTags sends a PATCH body", async () => {
    const { fetch, calls } = mockFetch(() => json({ ...nsgBody, tags: { tag1: "value1" } }));
    const client = new OrchidClient({ fetch });
    const updated = await client.networkSecurityGroupsUpdateTags({
      subscriptionId: SUB,
      resourceGroupName: RG,
      networkSecurityGroupName: NSG,
      parameters: { tags: { tag1: "value1" } },
    });
    expect(updated.tags).toEqual({ tag1: "value1" });
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ tags: { tag1: "value1" } });
  });

  test("networkSecurityGroupsDelete resolves on 202 and 204", async () => {
    const accepted = mockFetch(() => empty(202));
    await expect(
      new OrchidClient({ fetch: accepted.fetch }).networkSecurityGroupsDelete({
        subscriptionId: SUB,
        resourceGroupName: RG,
        networkSecurityGroupName: NSG,
      })
    ).resolves.toBeUndefined();
    expect(accepted.calls[0]?.method).toBe("DELETE");

    const noContent = mockFetch(() => empty(204));
    await expect(
      new OrchidClient({ fetch: noContent.fetch }).networkSecurityGroupsDelete({
        subscriptionId: SUB,
        resourceGroupName: RG,
        networkSecurityGroupName: NSG,
      })
    ).resolves.toBeUndefined();
  });

  test("defaultSecurityRulesList and Get address the default rule paths", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/defaultSecurityRules") ? json({ value: [ruleBody] }) : json(ruleBody)
    );
    const client = new OrchidClient({ fetch });
    const list = await client.defaultSecurityRulesList({
      subscriptionId: SUB,
      resourceGroupName: RG,
      networkSecurityGroupName: NSG,
    });
    expect(list.value).toHaveLength(1);
    const rule = await client.defaultSecurityRulesGet({
      subscriptionId: SUB,
      resourceGroupName: RG,
      networkSecurityGroupName: NSG,
      defaultSecurityRuleName: "AllowVnetInBound",
    });
    expect(rule.name).toBe(RULE);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${NSG_BASE}/defaultSecurityRules`);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      `${NSG_BASE}/defaultSecurityRules/AllowVnetInBound`
    );
  });

  test("securityRules CRUD maps to list/get/put/delete", async () => {
    const { fetch, calls } = mockFetch((url, init) => {
      if (init?.method === "DELETE") return empty(200);
      if (init?.method === "PUT") return json(ruleBody, 201);
      if (url.pathname.endsWith("/securityRules")) return json({ value: [ruleBody] });
      return json(ruleBody);
    });
    const client = new OrchidClient({ fetch });
    const base = {
      subscriptionId: SUB,
      resourceGroupName: RG,
      networkSecurityGroupName: NSG,
      securityRuleName: RULE,
    };

    const list = await client.securityRulesList(base);
    expect(list.value?.[0]?.name).toBe(RULE);
    const got = await client.securityRulesGet(base);
    expect(got.properties?.priority).toBe(100);
    const created = await client.securityRulesCreateOrUpdate({ ...base, parameters: ruleBody });
    expect(created.name).toBe(RULE);
    await expect(client.securityRulesDelete(base)).resolves.toBeUndefined();

    expect(calls.map((c) => c.method)).toEqual(["GET", "GET", "PUT", "DELETE"]);
    expect(calls.map((c) => new URL(c.url).pathname)).toEqual([
      `${NSG_BASE}/securityRules`,
      `${NSG_BASE}/securityRules/${RULE}`,
      `${NSG_BASE}/securityRules/${RULE}`,
      `${NSG_BASE}/securityRules/${RULE}`,
    ]);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.networkSecurityGroupsListAll({ subscriptionId: SUB })).resolves.toEqual({
      value: [],
    });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .networkSecurityGroupsListAll({ subscriptionId: SUB })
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
    await expect(client.networkSecurityGroupsListAll({ subscriptionId: SUB })).rejects.toThrow(
      "HTTP 401"
    );
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.networkSecurityGroupsListAll({ subscriptionId: SUB })).rejects.toThrow(
      "Malformed JSON response"
    );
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
      client.networkSecurityGroupsListAll({ subscriptionId: SUB }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects missing path parameters and unsafe base URLs", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions/x")).toThrow("Unsupported protocol");
    const httpClient = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(httpClient.networkSecurityGroupsListAll({ subscriptionId: "" })).rejects.toThrow(
      "Missing required path parameter"
    );
  });

  test("sends configured headers and blocks CRLF injection", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, headers: { Authorization: "Bearer token" } });
    await client.networkSecurityGroupsListAll({ subscriptionId: SUB });
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token");

    const hostile = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nInjected: 1" } });
    await expect(hostile.networkSecurityGroupsListAll({ subscriptionId: SUB })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(12);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(12);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("tool names are unique and listTools mirrors the catalogue", () => {
    const names = MCP_TOOLS.map((tool) => tool.name);
    expect(new Set(names).size).toBe(names.length);
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    expect(server.listTools()).toHaveLength(12);
    expect(server.name).toBe(
      "apisguru-apis-azure.com-network-networksecuritygroup-2017-11-01-swagger"
    );
  });

  test("network_security_groups_list_all handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [nsgBody] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "network_security_groups_list_all");
    if (!tool) {
      throw new Error("network_security_groups_list_all tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUB });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").value).toHaveLength(1);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUB}/providers/Microsoft.Network/networkSecurityGroups`
    );
  });

  test("security_rules_create_or_update handler validates input and forwards the body", async () => {
    const { fetch, calls } = mockFetch(() => json(ruleBody, 201));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("security_rules_create_or_update", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      networkSecurityGroupName: NSG,
      securityRuleName: RULE,
      parameters: { properties: { direction: "Sideways" } },
    });
    expect(invalid.isError).toBe(true);

    const ok = await server.callTool("security_rules_create_or_update", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      networkSecurityGroupName: NSG,
      securityRuleName: RULE,
      parameters: ruleBody,
    });
    expect(ok.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}").name).toBe(RULE);
  });

  test("network_security_groups_get handler reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "not found" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const failure = await server.callTool("network_security_groups_get", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      networkSecurityGroupName: NSG,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("network_security_groups_update_tags handler sends a PATCH", async () => {
    const { fetch, calls } = mockFetch(() => json({ ...nsgBody, tags: { tag2: "value2" } }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("network_security_groups_update_tags", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      networkSecurityGroupName: NSG,
      parameters: { tags: { tag2: "value2" } },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PATCH");
  });

  test("delete handlers report success for empty responses", async () => {
    const { fetch } = mockFetch(() => empty(200));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const nsgResult = await server.callTool("network_security_groups_delete", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      networkSecurityGroupName: NSG,
    });
    expect(nsgResult.isError).toBeUndefined();
    expect(nsgResult.content[0]?.text).toBe("OK");

    const ruleResult = await server.callTool("security_rules_delete", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      networkSecurityGroupName: NSG,
      securityRuleName: RULE,
    });
    expect(ruleResult.isError).toBeUndefined();
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toBe("Unknown tool: does_not_exist");
  });
});
