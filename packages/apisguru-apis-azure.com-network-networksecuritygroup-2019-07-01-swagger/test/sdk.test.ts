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
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers });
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
  id: "/subscriptions/sub/resourceGroups/rg1/providers/Microsoft.Network/networkSecurityGroups/testnsg",
  location: "eastus",
  name: "testnsg",
  properties: { provisioningState: "Succeeded", securityRules: [] },
  type: "Microsoft.Network/networkSecurityGroups",
};

const NSG_LIST: NetworkSecurityGroupListResult = {
  nextLink: "https://management.azure.com/next",
  value: [NSG],
};

const RULE: SecurityRule = {
  id: "/subscriptions/sub/resourceGroups/rg1/providers/Microsoft.Network/networkSecurityGroups/testnsg/securityRules/rule1",
  name: "rule1",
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

const RULE_LIST: SecurityRuleListResult = { value: [RULE] };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toHaveLength(12);
    expect(keys).toContain(
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/networkSecurityGroups"
    );
    expect(keys).toContain(
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}/securityRules/{securityRuleName}"
    );
    expect(keys).toContain(
      "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}"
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
    expect(url.searchParams.get("api-version")).toBe("2019-07-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("networkSecurityGroupsList encodes the resource group segment", async () => {
    const { fetch, calls } = mockFetch(() => json(NSG_LIST));
    const client = createClient({ fetch });
    const result = await client.networkSecurityGroupsList({
      subscriptionId: "sub id",
      resourceGroupName: "rg 1",
    });
    expect(result.value?.[0]?.name).toBe("testnsg");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub%20id/resourceGroups/rg%201/providers/Microsoft.Network/networkSecurityGroups"
    );
    expect(url.searchParams.get("api-version")).toBe("2019-07-01");
  });

  test("networkSecurityGroupsGet forwards $expand and the bearer token", async () => {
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
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(url.pathname).toBe(
      "/subscriptions/sub/resourceGroups/rg1/providers/Microsoft.Network/networkSecurityGroups/testnsg"
    );
    expect(url.searchParams.get("$expand")).toBe("securityRules");
  });

  test("networkSecurityGroupsCreateOrUpdate issues PUT with a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(NSG, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.networkSecurityGroupsCreateOrUpdate(
      { subscriptionId: "sub", resourceGroupName: "rg1", networkSecurityGroupName: "testnsg" },
      { location: "eastus" }
    );
    expect(result.name).toBe("testnsg");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
  });

  test("networkSecurityGroupsUpdateTags issues PATCH with the tags object", async () => {
    const tagged: NetworkSecurityGroup = { ...NSG, tags: { tag1: "value1" } };
    const { fetch, calls } = mockFetch(() => json(tagged));
    const client = new OrchidClient({ fetch });
    const result = await client.networkSecurityGroupsUpdateTags(
      { subscriptionId: "sub", resourceGroupName: "rg1", networkSecurityGroupName: "testnsg" },
      { tags: { tag1: "value1" } }
    );
    expect(result.tags).toEqual({ tag1: "value1" });
    expect(calls[0]?.method).toBe("PATCH");
  });

  test("networkSecurityGroupsDelete issues DELETE and tolerates an empty 204 body", async () => {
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

  test("defaultSecurityRulesList and Get address the default rules paths", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/AllowVnetInBound") ? json(RULE) : json(RULE_LIST)
    );
    const client = new OrchidClient({ fetch });
    const list = await client.defaultSecurityRulesList({
      subscriptionId: "sub",
      resourceGroupName: "rg1",
      networkSecurityGroupName: "nsg1",
    });
    expect(list.value).toHaveLength(1);
    const single = await client.defaultSecurityRulesGet({
      subscriptionId: "sub",
      resourceGroupName: "rg1",
      networkSecurityGroupName: "nsg1",
      defaultSecurityRuleName: "AllowVnetInBound",
    });
    expect(single.name).toBe("rule1");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/resourceGroups/rg1/providers/Microsoft.Network/networkSecurityGroups/nsg1/defaultSecurityRules"
    );
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/resourceGroups/rg1/providers/Microsoft.Network/networkSecurityGroups/nsg1/defaultSecurityRules/AllowVnetInBound"
    );
  });

  test("securityRulesList, Get, CreateOrUpdate and Delete cover the rule lifecycle", async () => {
    const { fetch, calls } = mockFetch((_url, init) => {
      if (init?.method === "DELETE") {
        return new Response(null, { status: 204 });
      }
      if (init?.method === "PUT") {
        return json(RULE, 201);
      }
      return json(RULE_LIST);
    });
    const client = new OrchidClient({ fetch });
    const base = { subscriptionId: "sub", resourceGroupName: "rg1", networkSecurityGroupName: "nsg1" };
    await client.securityRulesList(base);
    await client.securityRulesGet({ ...base, securityRuleName: "rule1" });
    await client.securityRulesCreateOrUpdate({ ...base, securityRuleName: "rule1" }, RULE);
    await client.securityRulesDelete({ ...base, securityRuleName: "rule1" });
    expect(calls.map((call) => call.method)).toEqual(["GET", "GET", "PUT", "DELETE"]);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/resourceGroups/rg1/providers/Microsoft.Network/networkSecurityGroups/nsg1/securityRules"
    );
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/resourceGroups/rg1/providers/Microsoft.Network/networkSecurityGroups/nsg1/securityRules/rule1"
    );
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(NSG)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.networkSecurityGroupsGet({
        subscriptionId: "sub",
        resourceGroupName: "rg1",
        networkSecurityGroupName: "testnsg",
      })
    ).resolves.toEqual(NSG);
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
    await expect(client.networkSecurityGroupsListAll({ subscriptionId: "sub" })).rejects.toThrow("HTTP 400");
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
      client.buildUrl("/subscriptions/{subscriptionId}/providers/Microsoft.Network/networkSecurityGroups")
    ).toThrow("Unsupported protocol");
    expect(() =>
      client.networkSecurityGroupsGet({
        subscriptionId: "",
        resourceGroupName: "rg1",
        networkSecurityGroupName: "testnsg",
      })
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
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(12);
    expect(keys).toContain("GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/networkSecurityGroups");
    expect(keys).toContain(
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}/securityRules/{securityRuleName}"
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
    const result = await tool.handler({ subscriptionId: "sub" });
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
      subscriptionId: "sub",
      resourceGroupName: "rg1",
      networkSecurityGroupName: "nsg1",
      securityRuleName: "rule1",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("network_security_groups_get returns serialized data and unknown tools error", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(NSG)).fetch }));
    const ok = await server.callTool("network_security_groups_get", {
      subscriptionId: "sub",
      resourceGroupName: "rg1",
      networkSecurityGroupName: "testnsg",
    });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(NSG));
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(12);
  });

  const invocationCases: readonly { tool: string; input: unknown; method: string }[] = [
    {
      tool: "network_security_groups_create_or_update",
      input: {
        subscriptionId: "sub",
        resourceGroupName: "rg1",
        networkSecurityGroupName: "testnsg",
        body: { location: "eastus" },
      },
      method: "PUT",
    },
    {
      tool: "network_security_groups_update_tags",
      input: {
        subscriptionId: "sub",
        resourceGroupName: "rg1",
        networkSecurityGroupName: "testnsg",
        body: { tags: { tag1: "value1" } },
      },
      method: "PATCH",
    },
    {
      tool: "network_security_groups_delete",
      input: { subscriptionId: "sub", resourceGroupName: "rg1", networkSecurityGroupName: "testnsg" },
      method: "DELETE",
    },
    {
      tool: "network_security_groups_list",
      input: { subscriptionId: "sub", resourceGroupName: "rg1" },
      method: "GET",
    },
    {
      tool: "default_security_rules_list",
      input: { subscriptionId: "sub", resourceGroupName: "rg1", networkSecurityGroupName: "nsg1" },
      method: "GET",
    },
    {
      tool: "default_security_rules_get",
      input: {
        subscriptionId: "sub",
        resourceGroupName: "rg1",
        networkSecurityGroupName: "nsg1",
        defaultSecurityRuleName: "AllowVnetInBound",
      },
      method: "GET",
    },
    {
      tool: "security_rules_list",
      input: { subscriptionId: "sub", resourceGroupName: "rg1", networkSecurityGroupName: "nsg1" },
      method: "GET",
    },
    {
      tool: "security_rules_create_or_update",
      input: {
        subscriptionId: "sub",
        resourceGroupName: "rg1",
        networkSecurityGroupName: "nsg1",
        securityRuleName: "rule1",
        body: RULE,
      },
      method: "PUT",
    },
    {
      tool: "security_rules_delete",
      input: {
        subscriptionId: "sub",
        resourceGroupName: "rg1",
        networkSecurityGroupName: "nsg1",
        securityRuleName: "rule1",
      },
      method: "DELETE",
    },
  ];

  for (const entry of invocationCases) {
    test(`${entry.tool} handler issues ${entry.method}`, async () => {
      const { fetch, calls } = mockFetch((_url, init) =>
        init?.method === "DELETE" ? new Response(null, { status: 204 }) : json(NSG, 201)
      );
      const tools = createMcpTools(new OrchidClient({ fetch }));
      const tool = tools.find((candidate) => candidate.name === entry.tool);
      if (!tool) {
        throw new Error(`${entry.tool} tool missing`);
      }
      const result = await tool.handler(entry.input);
      expect(result.isError).toBeUndefined();
      expect(calls[0]?.method).toBe(entry.method);
      if (entry.method === "DELETE") {
        expect(result.content[0]?.text).toBe("null");
      }
    });
  }
});
