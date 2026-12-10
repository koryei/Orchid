import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type LoadBalancer,
  type PagedList,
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

const LB_RESOURCE: LoadBalancer = {
  id: "/subscriptions/sub/resourceGroups/rg1/providers/Microsoft.Network/loadBalancers/lb",
  location: "eastus",
  name: "lb",
  properties: { provisioningState: "Succeeded" },
  sku: { name: "Standard" },
  type: "Microsoft.Network/loadBalancers",
};

const LB_LIST: PagedList<LoadBalancer> = { value: [LB_RESOURCE] };

const SCOPE = { subscriptionId: "sub", resourceGroupName: "rg1", loadBalancerName: "lb" };

describe("SDK endpoint manifest", () => {
  test("covers all 21 OpenAPI operations exactly once", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toHaveLength(21);
    expect(new Set(keys).size).toBe(21);
    expect(keys).toContain("GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/loadBalancers");
    expect(keys).toContain(
      "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}"
    );
    expect(keys).toContain(
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/inboundNatRules/{inboundNatRuleName}"
    );
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("loadBalancersListAll hits the subscription path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(LB_LIST));
    const client = new OrchidClient({ fetch });
    const result = await client.loadBalancersListAll({ subscriptionId: "sub" });
    expect(result).toEqual(LB_LIST);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/subscriptions/sub/providers/Microsoft.Network/loadBalancers");
    expect(url.searchParams.get("api-version")).toBe("2019-04-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("loadBalancersList interpolates and encodes the resource group", async () => {
    const { fetch, calls } = mockFetch(() => json(LB_LIST));
    const client = createClient({ fetch });
    await client.loadBalancersList({ subscriptionId: "sub id", resourceGroupName: "rg/1" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub%20id/resourceGroups/rg%2F1/providers/Microsoft.Network/loadBalancers"
    );
  });

  test("loadBalancersGet forwards $expand and the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(LB_RESOURCE));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.loadBalancersGet({ ...SCOPE, expand: "properties" });
    expect(result).toEqual(LB_RESOURCE);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub/resourceGroups/rg1/providers/Microsoft.Network/loadBalancers/lb"
    );
    expect(url.searchParams.get("$expand")).toBe("properties");
  });

  test("loadBalancersCreateOrUpdate sends a JSON PUT body", async () => {
    const { fetch, calls } = mockFetch(() => json(LB_RESOURCE, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.loadBalancersCreateOrUpdate(SCOPE, LB_RESOURCE);
    expect(result.name).toBe("lb");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(LB_RESOURCE);
  });

  test("loadBalancersUpdateTags issues PATCH with the tags object", async () => {
    const { fetch, calls } = mockFetch(() => json({ ...LB_RESOURCE, tags: { tag1: "value1" } }));
    const client = new OrchidClient({ fetch });
    const result = await client.loadBalancersUpdateTags(SCOPE, { tags: { tag1: "value1" } });
    expect(result.tags).toEqual({ tag1: "value1" });
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ tags: { tag1: "value1" } });
  });

  test("loadBalancersDelete tolerates an empty 204 response", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    const result = await client.loadBalancersDelete(SCOPE);
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("child collection and item operations build the right paths", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch });
    await client.loadBalancerProbesList(SCOPE);
    await client.loadBalancerProbesGet({ ...SCOPE, probeName: "probe1" });
    await client.loadBalancerBackendAddressPoolsGet({ ...SCOPE, backendAddressPoolName: "be1" });
    await client.loadBalancerFrontendIPConfigurationsGet({
      ...SCOPE,
      frontendIPConfigurationName: "fe1",
    });
    await client.loadBalancerLoadBalancingRulesGet({ ...SCOPE, loadBalancingRuleName: "rule1" });
    await client.loadBalancerOutboundRulesGet({ ...SCOPE, outboundRuleName: "out1" });
    await client.loadBalancerNetworkInterfacesList(SCOPE);
    await client.inboundNatRulesList(SCOPE);
    const paths = calls.map((call) => new URL(call.url).pathname);
    const prefix = "/subscriptions/sub/resourceGroups/rg1/providers/Microsoft.Network/loadBalancers/lb";
    expect(paths).toEqual([
      `${prefix}/probes`,
      `${prefix}/probes/probe1`,
      `${prefix}/backendAddressPools/be1`,
      `${prefix}/frontendIPConfigurations/fe1`,
      `${prefix}/loadBalancingRules/rule1`,
      `${prefix}/outboundRules/out1`,
      `${prefix}/networkInterfaces`,
      `${prefix}/inboundNatRules`,
    ]);
  });

  test("inbound NAT rule create/update and delete use PUT and DELETE", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ name: "natRule1.1" }, 201) : new Response(null, { status: 204 })
    );
    const client = new OrchidClient({ fetch });
    const created = await client.inboundNatRulesCreateOrUpdate(
      { ...SCOPE, inboundNatRuleName: "natRule1.1" },
      { name: "natRule1.1" }
    );
    expect(created.name).toBe("natRule1.1");
    await client.inboundNatRulesDelete({ ...SCOPE, inboundNatRuleName: "natRule1.1" });
    expect(calls.map((call) => call.method)).toEqual(["PUT", "DELETE"]);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/resourceGroups/rg1/providers/Microsoft.Network/loadBalancers/lb/inboundNatRules/natRule1.1"
    );
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(LB_RESOURCE)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.loadBalancersGet(SCOPE)).resolves.toEqual(LB_RESOURCE);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.loadBalancersListAll({ subscriptionId: "sub" }).catch((err: unknown) => err);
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
    await expect(client.loadBalancersGet(SCOPE)).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.loadBalancersGet(SCOPE)).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions/x/providers")).toThrow("Unsupported protocol");
    expect(() => client.loadBalancersGet({ ...SCOPE, subscriptionId: "" })).toThrow(
      "Missing required path parameter"
    );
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
      client.loadBalancersGet(SCOPE, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(21);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(21);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("load_balancers_get handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(LB_RESOURCE));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "load_balancers_get");
    if (!tool) {
      throw new Error("load_balancers_get tool missing");
    }
    const result = await tool.handler(SCOPE);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(LB_RESOURCE));
    expect(calls[0]?.method).toBe("GET");
  });

  test("validates tool input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: 401, message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("load_balancer_probes_get", { subscriptionId: "s" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("load_balancer_probes_get", { ...SCOPE, name: "probe1" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("lists every tool and rejects unknown tool names", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(LB_LIST)).fetch }));
    expect(server.listTools()).toHaveLength(21);
    const ok = await server.callTool("load_balancers_list", {
      subscriptionId: "sub",
      resourceGroupName: "rg1",
    });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(LB_LIST));
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
  });

  test("delete handler serializes the empty result as null", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "load_balancers_delete");
    if (!tool) {
      throw new Error("load_balancers_delete tool missing");
    }
    const result = await tool.handler(SCOPE);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
  });
});
