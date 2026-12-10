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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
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

const base = "https://management.azure.com";
const sub = "subid";
const rg = "rg1";
const nsg = "testnsg";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(keys).toHaveLength(12);
    expect(new Set(keys).size).toBe(12);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
    expect(keys).toContain(
      `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}/securityRules/{securityRuleName}`
    );
  });
});

describe("OrchidClient", () => {
  test("lists all NSGs in a subscription with api-version query", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: "nsg1" }] }));
    const client = new OrchidClient({ fetch, accessToken: "tok" });
    const result = await client.networkSecurityGroupsListAll({ subscriptionId: sub });
    expect(result.value?.[0]?.name).toBe("nsg1");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe(base);
    expect(url.pathname).toBe(`/subscriptions/${sub}/providers/Microsoft.Network/networkSecurityGroups`);
    expect(url.searchParams.get("api-version")).toBe("2018-11-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer tok");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("gets one NSG, URL-encodes path params and forwards $expand", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: nsg, id: "id1" }));
    const client = createClient({ fetch });
    const result = await client.networkSecurityGroupsGet({
      subscriptionId: sub,
      resourceGroupName: "rg 1/x",
      networkSecurityGroupName: nsg,
      expand: "securityRules",
    });
    expect(result.name).toBe(nsg);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${sub}/resourceGroups/rg%201%2Fx/providers/Microsoft.Network/networkSecurityGroups/${nsg}`
    );
    expect(url.searchParams.get("$expand")).toBe("securityRules");
  });

  test("createOrUpdate sends the JSON body with PUT and returns the resource", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: nsg, location: "westus" }, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.networkSecurityGroupsCreateOrUpdate({
      subscriptionId: sub,
      resourceGroupName: rg,
      networkSecurityGroupName: nsg,
      body: { location: "westus", properties: { securityRules: [] } },
    });
    expect(result.location).toBe("westus");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ location: "westus", properties: { securityRules: [] } });
  });

  test("updateTags patches a tags object", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: nsg, tags: { tag1: "value1" } }));
    const client = new OrchidClient({ fetch });
    const result = await client.networkSecurityGroupsUpdateTags({
      subscriptionId: sub,
      resourceGroupName: rg,
      networkSecurityGroupName: nsg,
      body: { tags: { tag1: "value1" } },
    });
    expect(result.tags).toEqual({ tag1: "value1" });
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ tags: { tag1: "value1" } });
  });

  test("delete resolves with no content and does not parse an empty body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(
      client.networkSecurityGroupsDelete({ subscriptionId: sub, resourceGroupName: rg, networkSecurityGroupName: nsg })
    ).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("default and custom security rule list/get round-trip", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/defaultSecurityRules")
        ? json({ value: [{ name: "AllowVnetInBound" }] })
        : json({ name: "rule1", properties: { access: "Allow", priority: 130 } })
    );
    const client = new OrchidClient({ fetch });
    const list = await client.defaultSecurityRulesList({
      subscriptionId: sub,
      resourceGroupName: rg,
      networkSecurityGroupName: nsg,
    });
    expect(list.value?.[0]?.name).toBe("AllowVnetInBound");
    const rule = await client.securityRulesGet({
      subscriptionId: sub,
      resourceGroupName: rg,
      networkSecurityGroupName: nsg,
      securityRuleName: "rule1",
    });
    expect(rule.properties?.priority).toBe(130);
    expect(new URL(calls[1]?.url ?? "").pathname.endsWith("/securityRules/rule1")).toBe(true);
  });

  test("defaultSecurityRulesGet addresses a named default rule", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "AllowVnetInBound" }));
    const client = new OrchidClient({ fetch });
    const rule = await client.defaultSecurityRulesGet({
      subscriptionId: sub,
      resourceGroupName: rg,
      networkSecurityGroupName: nsg,
      defaultSecurityRuleName: "AllowVnetInBound",
    });
    expect(rule.name).toBe("AllowVnetInBound");
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/defaultSecurityRules/AllowVnetInBound")).toBe(true);
  });

  test("securityRulesList, securityRulesCreateOrUpdate and securityRulesDelete hit the rule paths", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) => {
      if (call === 1) return json({ value: [] });
      if (call === 2) return json({ name: "rule1" }, 201);
      return new Response(null, { status: 200 });
    });
    const client = new OrchidClient({ fetch });
    const scope = { subscriptionId: sub, resourceGroupName: rg, networkSecurityGroupName: nsg };
    await client.securityRulesList(scope);
    await client.securityRulesCreateOrUpdate({ ...scope, securityRuleName: "rule1", body: { name: "rule1" } });
    await client.securityRulesDelete({ ...scope, securityRuleName: "rule1" });
    expect(calls.map((c) => c.method)).toEqual(["GET", "PUT", "DELETE"]);
    expect(calls[1]?.body).toBe(JSON.stringify({ name: "rule1" }));
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.networkSecurityGroupsList({ subscriptionId: sub, resourceGroupName: rg })).resolves.toEqual({
      value: [],
    });
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError after exhausting 503 retries", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .networkSecurityGroupsList({ subscriptionId: sub, resourceGroupName: rg })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.networkSecurityGroupsListAll({ subscriptionId: sub })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("validates path params and rejects cross-origin or non-http base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}", { subscriptionId: sub })).toThrow(
      "Unsupported protocol"
    );
    const ok = new OrchidClient();
    expect(() => ok.buildUrl("/subscriptions/{subscriptionId}", {})).toThrow("Missing required path parameter");
    expect(() => ok.buildUrl("/subscriptions/{subscriptionId}", { subscriptionId: "../evil" })).not.toThrow();
  });
});

describe("MCP server", () => {
  test("exposes one strict-schema tool per OpenAPI operation", () => {
    expect(MCP_TOOLS).toHaveLength(12);
    expect(new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).size).toBe(12);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("network_security_groups_list handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: "nsg1" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "network_security_groups_list");
    if (!tool) {
      throw new Error("network_security_groups_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: sub, resourceGroupName: rg });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ value: [{ name: "nsg1" }] }));
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${sub}/resourceGroups/${rg}/providers/Microsoft.Network/networkSecurityGroups`
    );
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("security_rules_get", { subscriptionId: sub });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("security_rules_get", {
      subscriptionId: sub,
      resourceGroupName: rg,
      networkSecurityGroupName: nsg,
      securityRuleName: "rule1",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("mutating tools forward bodies to the SDK", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "rule1" }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("security_rules_create_or_update", {
      subscriptionId: sub,
      resourceGroupName: rg,
      networkSecurityGroupName: nsg,
      securityRuleName: "rule1",
      body: { properties: { access: "Deny", direction: "Outbound", protocol: "*", priority: 100 } },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      properties: { access: "Deny", direction: "Outbound", protocol: "*", priority: 100 },
    });
    expect(server.listTools()).toHaveLength(12);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toBe("Unknown tool: does_not_exist");
  });
});
