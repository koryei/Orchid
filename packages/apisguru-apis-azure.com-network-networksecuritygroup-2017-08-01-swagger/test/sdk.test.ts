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
    const body = typeof init?.body === "string" ? init.body : undefined;
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body,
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

const nsg = {
  id: "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/networkSecurityGroups/testnsg",
  location: "eastus",
  name: "testnsg",
  type: "Microsoft.Network/networkSecurityGroups",
  properties: { provisioningState: "Succeeded", securityRules: [] },
};

const rule = {
  id: "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/networkSecurityGroups/testnsg/securityRules/rule1",
  name: "rule1",
  properties: {
    access: "Allow",
    direction: "Inbound",
    protocol: "*",
    priority: 130,
    destinationPortRange: "80",
  },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.length).toBe(11);
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toContain(
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/networkSecurityGroups"
    );
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toContain(
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}/securityRules/{securityRuleName}"
    );
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("networkSecurityGroupsListAll builds the subscription URL with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [nsg] }));
    const client = new OrchidClient({ fetch });
    const result = await client.networkSecurityGroupsListAll("subid");
    expect(result.value?.[0]?.name).toBe("testnsg");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/subscriptions/subid/providers/Microsoft.Network/networkSecurityGroups");
    expect(url.searchParams.get("api-version")).toBe("2017-08-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("networkSecurityGroupsGet forwards $expand and sends the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(nsg));
    const client = createClient({ fetch, token: "secret-token" });
    const result = await client.networkSecurityGroupsGet("subid", "rg1", "testnsg", {
      expand: "securityRules",
    });
    expect(result.name).toBe("testnsg");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/networkSecurityGroups/testnsg"
    );
    expect(url.searchParams.get("$expand")).toBe("securityRules");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

    test("networkSecurityGroupsCreateOrUpdate sends a JSON body over PUT", async () => {
    const { fetch, calls } = mockFetch(() => json(nsg, 201));
    const client = new OrchidClient({ fetch });
    const created = await client.networkSecurityGroupsCreateOrUpdate("subid", "rg1", "testnsg", {
      location: "eastus",
    });
    expect(created.name).toBe("testnsg");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ location: "eastus" });
  });

  test("networkSecurityGroupsDelete resolves on a 200 with an empty body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = new OrchidClient({ fetch });
    await expect(client.networkSecurityGroupsDelete("subid", "rg1", "testnsg")).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("default and non-default security rule operations hit their paths", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/securityRules")
        ? json({ value: [rule] })
        : url.pathname.endsWith("/defaultSecurityRules")
          ? json({ value: [rule] })
          : json(rule)
    );
    const client = new OrchidClient({ fetch });
    const defaultList = await client.defaultSecurityRulesList("subid", "rg1", "testnsg");
    expect(defaultList.value).toHaveLength(1);
    const defaultGet = await client.defaultSecurityRulesGet("subid", "rg1", "testnsg", "AllowVnetInBound");
    expect(defaultGet.name).toBe("rule1");
    const list = await client.securityRulesList("subid", "rg1", "testnsg");
    expect(list.value?.[0]?.properties?.priority).toBe(130);
    const got = await client.securityRulesGet("subid", "rg1", "testnsg", "rule1");
    expect(got.name).toBe("rule1");
    const updated = await client.securityRulesCreateOrUpdate("subid", "rg1", "testnsg", "rule1", {
      properties: { access: "Deny", direction: "Outbound", protocol: "*", priority: 100 },
    });
    expect(updated.name).toBe("rule1");
    await client.securityRulesDelete("subid", "rg1", "testnsg", "rule1");
    expect(calls.map((c) => c.method)).toEqual(["GET", "GET", "GET", "GET", "PUT", "DELETE"]);
    expect(new URL(calls[0]?.url ?? "").pathname).toContain("/defaultSecurityRules");
    expect(new URL(calls[4]?.url ?? "").pathname).toEndWith("/securityRules/rule1");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.networkSecurityGroupsList("subid", "rg1")).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.networkSecurityGroupsListAll("subid").catch((err: unknown) => err);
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
    await expect(client.networkSecurityGroupsListAll("subid")).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.networkSecurityGroupsListAll("subid")).rejects.toThrow("Malformed JSON response");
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
      client.networkSecurityGroupsListAll("subid", { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and missing path parameters", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/anything")).toThrow("Unsupported protocol");
    const httpsClient = new OrchidClient();
    expect(() => httpsClient.buildUrl("/subscriptions/{subscriptionId}")).toThrow(
      "Missing path parameter: subscriptionId"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.length).toBe(11);
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`).sort()).toEqual(
      SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`).sort()
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("network_security_groups_list_all handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [nsg] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "network_security_groups_list_all");
    if (!tool) {
      throw new Error("network_security_groups_list_all tool missing");
    }
    const result = await tool.handler({ subscriptionId: "subid" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").value[0].name).toBe("testnsg");
  });

  test("create_or_update handlers validate input and report HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("security_rules_create_or_update", {
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      networkSecurityGroupName: "testnsg",
      securityRuleName: "rule1",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("network_security_groups_create_or_update", {
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      networkSecurityGroupName: "testnsg",
      body: { location: "eastus" },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

    test("delete, get and list tools execute against the mock server", async () => {
    const { fetch, calls } = mockFetch((url) => {
      if (url.pathname.endsWith("/securityRules/rule1")) return json(rule);
      if (url.pathname.endsWith("/securityRules")) return json({ value: [rule] });
      if (url.pathname.endsWith("/defaultSecurityRules/AllowVnetInBound")) return json(rule);
      if (url.pathname.endsWith("/defaultSecurityRules")) return json({ value: [rule] });
      if (url.pathname.endsWith("/networkSecurityGroups")) return json({ value: [nsg] });
      if (url.pathname.endsWith("/networkSecurityGroups/testnsg")) return json(nsg);
      return new Response(null, { status: 200 });
    });
    const server = createMcpServer(new OrchidClient({ fetch }));
    expect((await server.callTool("network_security_groups_list", {
      subscriptionId: "subid",
      resourceGroupName: "rg1",
    })).isError).toBeUndefined();
    expect((await server.callTool("network_security_groups_get", {
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      networkSecurityGroupName: "testnsg",
    })).isError).toBeUndefined();
    expect((await server.callTool("default_security_rules_list", {
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      networkSecurityGroupName: "testnsg",
    })).isError).toBeUndefined();
    expect((await server.callTool("default_security_rules_get", {
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      networkSecurityGroupName: "testnsg",
      defaultSecurityRuleName: "AllowVnetInBound",
    })).isError).toBeUndefined();
    expect((await server.callTool("security_rules_list", {
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      networkSecurityGroupName: "testnsg",
    })).isError).toBeUndefined();
    expect((await server.callTool("security_rules_get", {
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      networkSecurityGroupName: "testnsg",
      securityRuleName: "rule1",
    })).isError).toBeUndefined();
    expect((await server.callTool("network_security_groups_delete", {
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      networkSecurityGroupName: "testnsg",
    })).content[0]?.text).toBe("deleted");
    expect((await server.callTool("security_rules_delete", {
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      networkSecurityGroupName: "testnsg",
      securityRuleName: "rule1",
    })).content[0]?.text).toBe("deleted");
    expect(calls).toHaveLength(8);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(11);
  });
});
