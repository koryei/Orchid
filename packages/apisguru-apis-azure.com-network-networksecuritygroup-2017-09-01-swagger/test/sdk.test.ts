import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type NetworkSecurityGroup,
  type NetworkSecurityGroupListResult,
  type SecurityRule,
  type SecurityRuleListResult,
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

const NSG: NetworkSecurityGroup = {
  id: "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/networkSecurityGroups/testnsg",
  location: "westus",
  name: "testnsg",
  type: "Microsoft.Network/networkSecurityGroups",
  properties: { provisioningState: "Succeeded", securityRules: [] },
};

const NSG_LIST: NetworkSecurityGroupListResult = { value: [NSG] };

const RULE: SecurityRule = {
  id: `${NSG.id ?? ""}/securityRules/rule1`,
  name: "rule1",
  properties: { access: "Allow", direction: "Inbound", protocol: "*", priority: 130 },
};

const RULE_LIST: SecurityRuleListResult = { value: [RULE] };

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
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}/defaultSecurityRules/{defaultSecurityRuleName}"
    );
    expect(keys).toContain(
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}/securityRules/{securityRuleName}"
    );
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("networkSecurityGroupsListAll hits the subscription path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(NSG_LIST));
    const client = new OrchidClient({ fetch });
    const result = await client.networkSecurityGroupsListAll({ subscriptionId: "subid" });
    expect(result).toEqual(NSG_LIST);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/subscriptions/subid/providers/Microsoft.Network/networkSecurityGroups");
    expect(url.searchParams.get("api-version")).toBe("2017-09-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("networkSecurityGroupsList interpolates and encodes the resource group", async () => {
    const { fetch, calls } = mockFetch(() => json(NSG_LIST));
    const client = createClient({ fetch });
    const result = await client.networkSecurityGroupsList({
      subscriptionId: "sub",
      resourceGroupName: "rg one",
    });
    expect(result).toEqual(NSG_LIST);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/resourceGroups/rg%20one/providers/Microsoft.Network/networkSecurityGroups"
    );
  });

  test("networkSecurityGroupsGet sends GET with $expand and the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(NSG));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.networkSecurityGroupsGet({
      subscriptionId: "sub",
      resourceGroupName: "rg1",
      networkSecurityGroupName: "testnsg",
      expand: "securityRules",
    });
    expect(result).toEqual(NSG);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.pathname).toBe(
      "/subscriptions/sub/resourceGroups/rg1/providers/Microsoft.Network/networkSecurityGroups/testnsg"
    );
    expect(url.searchParams.get("$expand")).toBe("securityRules");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("networkSecurityGroupsCreateOrUpdate issues PUT with a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(NSG, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.networkSecurityGroupsCreateOrUpdate(
      { subscriptionId: "sub", resourceGroupName: "rg1", networkSecurityGroupName: "testnsg" },
      { location: "westus", properties: {} }
    );
    expect(result.name).toBe("testnsg");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ location: "westus", properties: {} });
  });

  test("networkSecurityGroupsUpdateTags issues PATCH with the tags body", async () => {
    const tagged: NetworkSecurityGroup = { ...NSG, tags: { tag1: "value1" } };
    const { fetch, calls } = mockFetch(() => json(tagged));
    const client = new OrchidClient({ fetch });
    const result = await client.networkSecurityGroupsUpdateTags(
      { subscriptionId: "sub", resourceGroupName: "rg1", networkSecurityGroupName: "testnsg" },
      { tags: { tag1: "value1" } }
    );
    expect(result.tags).toEqual({ tag1: "value1" });
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ tags: { tag1: "value1" } });
  });

  test("networkSecurityGroupsDelete tolerates an empty 204 body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    const result = await client.networkSecurityGroupsDelete({
      subscriptionId: "sub",
      resourceGroupName: "rg1",
      networkSecurityGroupName: "testnsg",
    });
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("defaultSecurityRulesList and Get hit the default rules paths", async () => {
    const { fetch, calls } = mockFetch((url) =>
      json(url.pathname.endsWith("/AllowVnetInBound") ? RULE : RULE_LIST)
    );
    const client = new OrchidClient({ fetch });
    const list = await client.defaultSecurityRulesList({
      subscriptionId: "sub",
      resourceGroupName: "rg1",
      networkSecurityGroupName: "nsg1",
    });
    expect(list).toEqual(RULE_LIST);
    const one = await client.defaultSecurityRulesGet({
      subscriptionId: "sub",
      resourceGroupName: "rg1",
      networkSecurityGroupName: "nsg1",
      defaultSecurityRuleName: "AllowVnetInBound",
    });
    expect(one).toEqual(RULE);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/resourceGroups/rg1/providers/Microsoft.Network/networkSecurityGroups/nsg1/defaultSecurityRules/AllowVnetInBound"
    );
  });

  test("securityRules list/get/put/delete use the securityRules path", async () => {
    const { fetch, calls } = mockFetch((url, init) => {
      if (init?.method === "DELETE") {
        return new Response(null, { status: 200 });
      }
      if (init?.method === "PUT") {
        return json(RULE, 201);
      }
      return json(url.pathname.endsWith("/securityRules") ? RULE_LIST : RULE);
    });
    const client = new OrchidClient({ fetch });
    const scope = {
      subscriptionId: "sub",
      resourceGroupName: "rg1",
      networkSecurityGroupName: "testnsg",
      securityRuleName: "rule1",
    };
    const list = await client.securityRulesList({
      subscriptionId: "sub",
      resourceGroupName: "rg1",
      networkSecurityGroupName: "testnsg",
    });
    expect(list).toEqual(RULE_LIST);
    const got = await client.securityRulesGet(scope);
    expect(got.name).toBe("rule1");
    const created = await client.securityRulesCreateOrUpdate(scope, RULE);
    expect(created).toEqual(RULE);
    const deleted = await client.securityRulesDelete(scope);
    expect(deleted).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["GET", "GET", "PUT", "DELETE"]);
    expect(new URL(calls[3]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/resourceGroups/rg1/providers/Microsoft.Network/networkSecurityGroups/testnsg/securityRules/rule1"
    );
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(NSG_LIST)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.networkSecurityGroupsListAll({ subscriptionId: "sub" })).resolves.toEqual(NSG_LIST);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .networkSecurityGroupsListAll({ subscriptionId: "sub" })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: 503, message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 400, message: "bad request" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(
      client.networkSecurityGroupsGet({
        subscriptionId: "sub",
        resourceGroupName: "rg1",
        networkSecurityGroupName: "nsg",
      })
    ).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.networkSecurityGroupsListAll({ subscriptionId: "sub" })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("rejects missing path parameters and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() =>
      client.buildUrl("/subscriptions/sub/providers/Microsoft.Network/networkSecurityGroups")
    ).toThrow("Unsupported protocol");
    expect(() =>
      client.networkSecurityGroupsList({ subscriptionId: "", resourceGroupName: "rg1" })
    ).toThrow("Missing required path parameter");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.networkSecurityGroupsListAll({ subscriptionId: "sub" }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(12);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toContain(
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}"
    );
    expect(keys).toContain(
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}/securityRules/{securityRuleName}"
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("network_security_groups_list_all handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(NSG_LIST));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "network_security_groups_list_all");
    if (!tool) {
      throw new Error("network_security_groups_list_all tool missing");
    }
    const result = await tool.handler({ subscriptionId: "subid" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(NSG_LIST));
  });

  test("security_rules_get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: 401, message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("security_rules_get", { subscriptionId: "s" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("security_rules_get", {
      subscriptionId: "s",
      resourceGroupName: "rg",
      networkSecurityGroupName: "nsg",
      securityRuleName: "rule",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("network_security_groups_create_or_update handler sends the body and unknown tools error", async () => {
    const { fetch, calls } = mockFetch(() => json(NSG, 201));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const ok = await server.callTool("network_security_groups_create_or_update", {
      subscriptionId: "sub",
      resourceGroupName: "rg1",
      networkSecurityGroupName: "testnsg",
      body: { location: "westus" },
    });
    expect(ok.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ location: "westus" });
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(12);
  });

  test("network_security_groups_delete handler deletes and serializes the empty result", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "network_security_groups_delete");
    if (!tool) {
      throw new Error("network_security_groups_delete tool missing");
    }
    const result = await tool.handler({
      subscriptionId: "sub",
      resourceGroupName: "rg1",
      networkSecurityGroupName: "testnsg",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
  });
});
