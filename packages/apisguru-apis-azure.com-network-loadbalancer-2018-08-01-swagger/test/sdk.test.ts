import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type LoadBalancer,
  type LoadBalancerListResult,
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

const LOAD_BALANCER: LoadBalancer = {
  id: "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/loadBalancers/lb",
  location: "westus",
  name: "lb",
  type: "Microsoft.Network/loadBalancers",
  sku: { name: "Basic" },
  properties: { provisioningState: "Succeeded" },
};

const LB_LIST: LoadBalancerListResult = { value: [LOAD_BALANCER] };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toHaveLength(21);
    expect(new Set(keys).size).toBe(21);
    expect(keys).toContain("GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/loadBalancers");
    expect(keys).toContain(
      "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}"
    );
    expect(keys).toContain(
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/inboundNatRules/{inboundNatRuleName}"
    );
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("loadBalancersListAll hits the subscription path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(LB_LIST));
    const client = new OrchidClient({ fetch });
    const result = await client.loadBalancersListAll({ subscriptionId: "subid" });
    expect(result).toEqual(LB_LIST);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/subscriptions/subid/providers/Microsoft.Network/loadBalancers");
    expect(url.searchParams.get("api-version")).toBe("2018-08-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("loadBalancersList encodes resource group and subscription segments", async () => {
    const { fetch, calls } = mockFetch(() => json(LB_LIST));
    const client = createClient({ fetch });
    const result = await client.loadBalancersList({ subscriptionId: "sub id", resourceGroupName: "rg 1" });
    expect(result).toEqual(LB_LIST);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub%20id/resourceGroups/rg%201/providers/Microsoft.Network/loadBalancers"
    );
  });

  test("loadBalancersGet sends the bearer token and $expand", async () => {
    const { fetch, calls } = mockFetch(() => json(LOAD_BALANCER));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.loadBalancersGet({
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      loadBalancerName: "lb",
      expand: "properties",
    });
    expect(result).toEqual(LOAD_BALANCER);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(url.pathname).toBe(
      "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/loadBalancers/lb"
    );
    expect(url.searchParams.get("$expand")).toBe("properties");
  });

  test("loadBalancersCreateOrUpdate issues PUT with a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(LOAD_BALANCER, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.loadBalancersCreateOrUpdate({
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      loadBalancerName: "lb",
      body: LOAD_BALANCER,
    });
    expect(result).toEqual(LOAD_BALANCER);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(LOAD_BALANCER);
  });

  test("loadBalancersUpdateTags issues PATCH with the tags body", async () => {
    const tagged: LoadBalancer = { ...LOAD_BALANCER, tags: { tag1: "value1" } };
    const { fetch, calls } = mockFetch(() => json(tagged));
    const client = new OrchidClient({ fetch });
    const result = await client.loadBalancersUpdateTags({
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      loadBalancerName: "lb",
      body: { tags: { tag1: "value1" } },
    });
    expect(result.tags).toEqual({ tag1: "value1" });
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ tags: { tag1: "value1" } });
  });

  test("loadBalancersDelete issues DELETE and tolerates an empty 204 body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    const result = await client.loadBalancersDelete({
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      loadBalancerName: "lb",
    });
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("nested collection and item calls build the documented paths", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch });
    const base = { subscriptionId: "subid", resourceGroupName: "rg1", loadBalancerName: "lb" };
    await client.loadBalancerBackendAddressPoolsList(base);
    await client.loadBalancerBackendAddressPoolsGet({ ...base, backendAddressPoolName: "backend" });
    await client.loadBalancerFrontendIPConfigurationsList(base);
    await client.loadBalancerFrontendIPConfigurationsGet({ ...base, frontendIPConfigurationName: "frontend" });
    await client.inboundNatRulesList(base);
    await client.loadBalancerLoadBalancingRulesList(base);
    await client.loadBalancerLoadBalancingRulesGet({ ...base, loadBalancingRuleName: "rule1" });
    await client.loadBalancerNetworkInterfacesList(base);
    await client.loadBalancerOutboundRulesList(base);
    await client.loadBalancerOutboundRulesGet({ ...base, outboundRuleName: "rule1" });
    await client.loadBalancerProbesList(base);
    await client.loadBalancerProbesGet({ ...base, probeName: "probe1" });
    const paths = calls.map((call) => new URL(call.url).pathname);
    const prefix = "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/loadBalancers/lb";
    expect(paths).toEqual([
      `${prefix}/backendAddressPools`,
      `${prefix}/backendAddressPools/backend`,
      `${prefix}/frontendIPConfigurations`,
      `${prefix}/frontendIPConfigurations/frontend`,
      `${prefix}/inboundNatRules`,
      `${prefix}/loadBalancingRules`,
      `${prefix}/loadBalancingRules/rule1`,
      `${prefix}/networkInterfaces`,
      `${prefix}/outboundRules`,
      `${prefix}/outboundRules/rule1`,
      `${prefix}/probes`,
      `${prefix}/probes/probe1`,
    ]);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(LOAD_BALANCER)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.loadBalancerProbesGet({
        subscriptionId: "subid",
        resourceGroupName: "rg1",
        loadBalancerName: "lb",
        probeName: "probe1",
      })
    ).resolves.toEqual(LOAD_BALANCER);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.loadBalancersListAll({ subscriptionId: "subid" }).catch((err: unknown) => err);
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
    await expect(client.loadBalancersListAll({ subscriptionId: "subid" })).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.loadBalancersListAll({ subscriptionId: "subid" })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("rejects missing path parameters and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions/subid/providers/Microsoft.Network/loadBalancers")).toThrow(
      "Unsupported protocol"
    );
    expect(() => client.loadBalancersList({ subscriptionId: "", resourceGroupName: "rg1" })).toThrow(
      "Missing required path parameter"
    );
    expect(() =>
      client.loadBalancerProbesGet({
        subscriptionId: "subid",
        resourceGroupName: "rg1",
        loadBalancerName: "lb",
        probeName: "",
      })
    ).toThrow("Missing required path parameter");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json(LB_LIST));
    const client = new OrchidClient({ fetch, accessToken: "bad\r\nInjected: 1" });
    await expect(client.loadBalancersListAll({ subscriptionId: "subid" })).rejects.toThrow("CRLF");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(21);
    expect(new Set(keys).size).toBe(21);
    expect(keys).toContain("DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}");
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("load_balancers_list_all handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(LB_LIST));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "load_balancers_list_all");
    if (!tool) {
      throw new Error("load_balancers_list_all tool missing");
    }
    const result = await tool.handler({ subscriptionId: "subid" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(LB_LIST));
  });

  test("load_balancers_get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: 401, message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("load_balancers_get", { subscriptionId: "s" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("load_balancers_get", {
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      loadBalancerName: "lb",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("load_balancers_delete handler deletes and serializes the empty result", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "load_balancers_delete");
    if (!tool) {
      throw new Error("load_balancers_delete tool missing");
    }
    const result = await tool.handler({
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      loadBalancerName: "lb",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("inbound_nat_rules_create_or_update handler sends the PUT body", async () => {
    const natRule = { id: "/nat", name: "natRule1.1", properties: { backendPort: 3389, protocol: "Tcp" } };
    const { fetch, calls } = mockFetch(() => json(natRule, 201));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("inbound_nat_rules_create_or_update", {
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      loadBalancerName: "lb",
      inboundNatRuleName: "natRule1.1",
      body: natRule,
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(natRule));
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(natRule);
  });

  test("unknown tools error and listTools covers the whole catalogue", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(21);
  });
});
