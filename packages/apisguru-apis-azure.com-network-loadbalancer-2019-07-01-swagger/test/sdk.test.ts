import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type ListResult,
  type LoadBalancer,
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

const LB_PREFIX =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers";

const LOAD_BALANCER: LoadBalancer = {
  id: "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/loadBalancers/lb",
  location: "westus",
  name: "lb",
  properties: { provisioningState: "Succeeded", resourceGuid: "00000000-0000-0000-0000-00000000" },
  sku: { name: "Basic" },
  tags: { env: "test" },
  type: "Microsoft.Network/loadBalancers",
};

const LOAD_BALANCER_LIST: ListResult<LoadBalancer> = {
  nextLink: "https://management.azure.com/subscriptions/subid/providers/Microsoft.Network/loadBalancers?page=2",
  value: [LOAD_BALANCER],
};

const BASE = {
  subscriptionId: "subid",
  resourceGroupName: "rg1",
  loadBalancerName: "lb",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toContain(`GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/loadBalancers`);
    expect(keys).toContain(`GET ${LB_PREFIX}`);
    expect(keys).toContain(`DELETE ${LB_PREFIX}/{loadBalancerName}`);
    expect(keys).toContain(`GET ${LB_PREFIX}/{loadBalancerName}`);
    expect(keys).toContain(`PATCH ${LB_PREFIX}/{loadBalancerName}`);
    expect(keys).toContain(`PUT ${LB_PREFIX}/{loadBalancerName}`);
    expect(keys).toContain(`GET ${LB_PREFIX}/{loadBalancerName}/probes/{probeName}`);
    expect(keys).toHaveLength(21);
    expect(SDK_ENDPOINTS[0]?.operationId).toBe("LoadBalancers_ListAll");
  });
});

describe("OrchidClient", () => {
  test("loadBalancersListAll hits the subscription-scoped collection", async () => {
    const { fetch, calls } = mockFetch(() => json(LOAD_BALANCER_LIST));
    const client = new OrchidClient({ fetch });
    const result = await client.loadBalancersListAll({ subscriptionId: "subid" });
    expect(result).toEqual(LOAD_BALANCER_LIST);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/subscriptions/subid/providers/Microsoft.Network/loadBalancers");
    expect(url.searchParams.get("api-version")).toBe("2019-07-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("loadBalancersList encodes the resource group and forwards apiVersion", async () => {
    const { fetch, calls } = mockFetch(() => json(LOAD_BALANCER_LIST));
    const client = createClient({ fetch });
    await client.loadBalancersList({ subscriptionId: "sub 1", resourceGroupName: "rg 1", apiVersion: "2020-01-01" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/subscriptions/sub%201/resourceGroups/rg%201/providers/Microsoft.Network/loadBalancers");
    expect(url.searchParams.get("api-version")).toBe("2020-01-01");
  });

  test("loadBalancersGet forwards $expand and sends the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(LOAD_BALANCER));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.loadBalancersGet({ ...BASE, expand: "subnet" });
    expect(result).toEqual(LOAD_BALANCER);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/loadBalancers/lb"
    );
    expect(url.searchParams.get("$expand")).toBe("subnet");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("loadBalancersCreateOrUpdate PUTs the JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(LOAD_BALANCER, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.loadBalancersCreateOrUpdate(BASE, LOAD_BALANCER);
    expect(result).toEqual(LOAD_BALANCER);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.body).toBe(JSON.stringify(LOAD_BALANCER));
  });

  test("loadBalancersUpdateTags PATCHes the tags object", async () => {
    const { fetch, calls } = mockFetch(() => json(LOAD_BALANCER));
    const client = new OrchidClient({ fetch });
    await client.loadBalancersUpdateTags(BASE, { tags: { tag1: "value1" } });
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.body).toBe(JSON.stringify({ tags: { tag1: "value1" } }));
  });

  test("loadBalancersDelete resolves without a response body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(client.loadBalancersDelete(BASE)).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("sub-resource operations hit their nested paths", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch });
    await client.loadBalancerBackendAddressPoolsGet({ ...BASE, backendAddressPoolName: "backend" });
    await client.loadBalancerFrontendIPConfigurationsGet({ ...BASE, frontendIPConfigurationName: "frontend" });
    await client.inboundNatRulesGet({ ...BASE, inboundNatRuleName: "natRule1.1" });
    await client.loadBalancerLoadBalancingRulesGet({ ...BASE, loadBalancingRuleName: "rule1" });
    await client.loadBalancerOutboundRulesGet({ ...BASE, outboundRuleName: "rule1" });
    await client.loadBalancerProbesGet({ ...BASE, probeName: "probe1" });
    const paths = calls.map((call) => new URL(call.url).pathname);
    expect(paths).toEqual([
      "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/loadBalancers/lb/backendAddressPools/backend",
      "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/loadBalancers/lb/frontendIPConfigurations/frontend",
      "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/loadBalancers/lb/inboundNatRules/natRule1.1",
      "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/loadBalancers/lb/loadBalancingRules/rule1",
      "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/loadBalancers/lb/outboundRules/rule1",
      "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/loadBalancers/lb/probes/probe1",
    ]);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(LOAD_BALANCER_LIST)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.loadBalancersList({ subscriptionId: "subid", resourceGroupName: "rg1" })).resolves.toEqual(
      LOAD_BALANCER_LIST
    );
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.loadBalancersList({ subscriptionId: "subid", resourceGroupName: "rg1" }).catch(
      (err: unknown) => err
    );
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: 503, message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry a 404 and rejects malformed JSON", async () => {
    const notFound = mockFetch(() => json({ message: "missing" }, 404));
    const client = new OrchidClient({ fetch: notFound.fetch, maxRetries: 3 });
    const error = await client.loadBalancersGet(BASE).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(404);
    }
    expect(notFound.calls).toHaveLength(1);

    const broken = mockFetch(() => new Response("{not-json", { status: 200 }));
    await expect(new OrchidClient({ fetch: broken.fetch, maxRetries: 0 }).loadBalancersGet(BASE)).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("rejects missing path parameters and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions/x/loadBalancers")).toThrow("Unsupported protocol");
    expect(() => client.loadBalancersGet({ subscriptionId: "", resourceGroupName: "rg1", loadBalancerName: "lb" })).toThrow(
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
    await expect(client.loadBalancersGet(BASE, { signal: controller.signal })).rejects.toThrow("aborted");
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
    const { fetch, calls } = mockFetch(() => json(LOAD_BALANCER));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "load_balancers_get");
    if (!tool) {
      throw new Error("load_balancers_get tool missing");
    }
    const result = await tool.handler({ ...BASE, expand: "subnet" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(LOAD_BALANCER));
    expect(new URL(calls[0]?.url ?? "").searchParams.get("$expand")).toBe("subnet");
  });

  test("load_balancers_create_or_update forwards the body", async () => {
    const { fetch, calls } = mockFetch(() => json(LOAD_BALANCER, 201));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("load_balancers_create_or_update", {
      ...BASE,
      body: { location: "eastus", sku: { name: "Standard" } },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.body).toBe(JSON.stringify({ location: "eastus", sku: { name: "Standard" } }));
  });

  test("delete handler returns a confirmation envelope", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "inbound_nat_rules_delete");
    if (!tool) {
      throw new Error("inbound_nat_rules_delete tool missing");
    }
    const result = await tool.handler({ ...BASE, inboundNatRuleName: "natRule1.1" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({
      deleted: true,
      inboundNatRuleName: "natRule1.1",
    });
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("load_balancers_list", {});
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("load_balancers_list", {
      subscriptionId: "subid",
      resourceGroupName: "rg1",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("lists tools and rejects unknown names", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(LOAD_BALANCER_LIST)).fetch }));
    expect(server.listTools()).toHaveLength(21);
    expect(server.listTools()[0]?.name).toBe("load_balancers_list_all");
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(unknown.content[0]?.text).toContain("Unknown tool");
  });
});
