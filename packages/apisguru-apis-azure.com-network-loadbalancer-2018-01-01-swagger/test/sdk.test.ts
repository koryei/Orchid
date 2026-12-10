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

const SUB = "subid";
const RG = "rg1";
const LB = "lb";

const LIST_ALL_TEMPLATE = "/subscriptions/{subscriptionId}/providers/Microsoft.Network/loadBalancers";
const LIST_TEMPLATE = `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers`;
const ITEM_TEMPLATE = `${LIST_TEMPLATE}/{loadBalancerName}`;
const GROUP_BASE = `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Network/loadBalancers`;
const ITEM_BASE = `${GROUP_BASE}/${LB}`;

const LOAD_BALANCER: LoadBalancer = {
  id: `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Network/loadBalancers/${LB}`,
  location: "westus",
  name: LB,
  properties: { provisioningState: "Succeeded" },
  sku: { name: "Basic" },
  type: "Microsoft.Network/loadBalancers",
};

const LIST_RESULT: LoadBalancerListResult = {
  nextLink: "https://management.azure.com/subscriptions/subid/providers/Microsoft.Network/loadBalancers?page=2",
  value: [LOAD_BALANCER],
};

const PARAMS = { subscriptionId: SUB, resourceGroupName: RG };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys).toHaveLength(19);
    expect(keys).toContain(`GET ${LIST_ALL_TEMPLATE}`);
    expect(keys).toContain(`GET ${LIST_TEMPLATE}`);
    expect(keys).toContain(`DELETE ${ITEM_TEMPLATE}`);
    expect(keys).toContain(`GET ${ITEM_TEMPLATE}`);
    expect(keys).toContain(`PATCH ${ITEM_TEMPLATE}`);
    expect(keys).toContain(`PUT ${ITEM_TEMPLATE}`);
    expect(keys).toContain(`GET ${ITEM_TEMPLATE}/backendAddressPools`);
    expect(keys).toContain(`GET ${ITEM_TEMPLATE}/backendAddressPools/{backendAddressPoolName}`);
    expect(keys).toContain(`GET ${ITEM_TEMPLATE}/frontendIPConfigurations`);
    expect(keys).toContain(`GET ${ITEM_TEMPLATE}/frontendIPConfigurations/{frontendIPConfigurationName}`);
    expect(keys).toContain(`GET ${ITEM_TEMPLATE}/inboundNatRules`);
    expect(keys).toContain(`DELETE ${ITEM_TEMPLATE}/inboundNatRules/{inboundNatRuleName}`);
    expect(keys).toContain(`GET ${ITEM_TEMPLATE}/inboundNatRules/{inboundNatRuleName}`);
    expect(keys).toContain(`PUT ${ITEM_TEMPLATE}/inboundNatRules/{inboundNatRuleName}`);
    expect(keys).toContain(`GET ${ITEM_TEMPLATE}/loadBalancingRules`);
    expect(keys).toContain(`GET ${ITEM_TEMPLATE}/loadBalancingRules/{loadBalancingRuleName}`);
    expect(keys).toContain(`GET ${ITEM_TEMPLATE}/networkInterfaces`);
    expect(keys).toContain(`GET ${ITEM_TEMPLATE}/probes`);
    expect(keys).toContain(`GET ${ITEM_TEMPLATE}/probes/{probeName}`);
    expect(SDK_ENDPOINTS.find((e) => e.operationId === "LoadBalancers_Get")?.method).toBe("GET");
  });
});

describe("OrchidClient", () => {
  test("loadBalancersListAll hits the subscription-wide path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(LIST_RESULT));
    const client = new OrchidClient({ fetch });
    const result = await client.loadBalancersListAll({ subscriptionId: SUB });
    expect(result).toEqual(LIST_RESULT);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`/subscriptions/${SUB}/providers/Microsoft.Network/loadBalancers`);
    expect(url.searchParams.get("api-version")).toBe("2018-01-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("loadBalancersGet encodes segments and forwards $expand", async () => {
    const { fetch, calls } = mockFetch(() => json(LOAD_BALANCER));
    const client = createClient({ fetch, accessToken: "token-value" });
    const result = await client.loadBalancersGet({
      subscriptionId: "sub 1",
      resourceGroupName: "rg 1",
      loadBalancerName: "lb/1",
      expand: "properties",
      apiVersion: "2017-06-01",
    });
    expect(result).toEqual(LOAD_BALANCER);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub%201/resourceGroups/rg%201/providers/Microsoft.Network/loadBalancers/lb%2F1"
    );
    expect(url.searchParams.get("$expand")).toBe("properties");
    expect(url.searchParams.get("api-version")).toBe("2017-06-01");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("loadBalancersCreateOrUpdate sends PUT with a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(LOAD_BALANCER, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.loadBalancersCreateOrUpdate({
      ...PARAMS,
      loadBalancerName: LB,
      body: LOAD_BALANCER,
    });
    expect(result).toEqual(LOAD_BALANCER);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(LOAD_BALANCER);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(ITEM_BASE);
  });

  test("loadBalancersUpdateTags sends PATCH wrapping tags", async () => {
    const { fetch, calls } = mockFetch(() => json({ ...LOAD_BALANCER, tags: { tag1: "value1" } }));
    const client = new OrchidClient({ fetch });
    const result = await client.loadBalancersUpdateTags({
      ...PARAMS,
      loadBalancerName: LB,
      tags: { tag1: "value1" },
    });
    expect(result.tags).toEqual({ tag1: "value1" });
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ tags: { tag1: "value1" } });
  });

  test("loadBalancersDelete resolves without a body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(client.loadBalancersDelete({ ...PARAMS, loadBalancerName: LB })).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(ITEM_BASE);
  });

  test("sub-resource list and get operations address the right paths", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch });
    await client.loadBalancerBackendAddressPoolsList({ ...PARAMS, loadBalancerName: LB });
    await client.loadBalancerBackendAddressPoolsGet({
      ...PARAMS,
      loadBalancerName: LB,
      name: "backend",
    });
    await client.loadBalancerFrontendIPConfigurationsList({ ...PARAMS, loadBalancerName: LB });
    await client.loadBalancerFrontendIPConfigurationsGet({
      ...PARAMS,
      loadBalancerName: LB,
      name: "frontend",
    });
    await client.inboundNatRulesList({ ...PARAMS, loadBalancerName: LB });
    await client.inboundNatRulesGet({ ...PARAMS, loadBalancerName: LB, name: "natRule1.1" });
    await client.loadBalancerLoadBalancingRulesList({ ...PARAMS, loadBalancerName: LB });
    await client.loadBalancerLoadBalancingRulesGet({
      ...PARAMS,
      loadBalancerName: LB,
      name: "rule1",
    });
    await client.loadBalancerNetworkInterfacesList({ ...PARAMS, loadBalancerName: LB });
    await client.loadBalancerProbesList({ ...PARAMS, loadBalancerName: LB });
    await client.loadBalancerProbesGet({ ...PARAMS, loadBalancerName: LB, name: "probe1" });
    expect(calls.map((call) => new URL(call.url).pathname)).toEqual([
      `${ITEM_BASE}/backendAddressPools`,
      `${ITEM_BASE}/backendAddressPools/backend`,
      `${ITEM_BASE}/frontendIPConfigurations`,
      `${ITEM_BASE}/frontendIPConfigurations/frontend`,
      `${ITEM_BASE}/inboundNatRules`,
      `${ITEM_BASE}/inboundNatRules/natRule1.1`,
      `${ITEM_BASE}/loadBalancingRules`,
      `${ITEM_BASE}/loadBalancingRules/rule1`,
      `${ITEM_BASE}/networkInterfaces`,
      `${ITEM_BASE}/probes`,
      `${ITEM_BASE}/probes/probe1`,
    ]);
  });

  test("inboundNatRulesCreateOrUpdate sends PUT, inboundNatRulesDelete sends DELETE", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ name: "natRule1.1" }, 201) : new Response(null, { status: 200 })
    );
    const client = new OrchidClient({ fetch });
    const created = await client.inboundNatRulesCreateOrUpdate({
      ...PARAMS,
      loadBalancerName: LB,
      name: "natRule1.1",
      body: { name: "natRule1.1", properties: { protocol: "Tcp" } },
    });
    expect(created.name).toBe("natRule1.1");
    await client.inboundNatRulesDelete({ ...PARAMS, loadBalancerName: LB, name: "natRule1.1" });
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[1]?.method).toBe("DELETE");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      name: "natRule1.1",
      properties: { protocol: "Tcp" },
    });
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(LIST_RESULT)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.loadBalancersListAll({ subscriptionId: SUB })).resolves.toEqual(LIST_RESULT);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.loadBalancersListAll({ subscriptionId: SUB }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: 503, message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry a 404 and reports the response body", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "not found" }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    const error = await client.loadBalancersGet({
      ...PARAMS,
      loadBalancerName: LB,
    }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(404);
      expect(error.body).toEqual({ message: "not found" });
    }
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.loadBalancersListAll({ subscriptionId: SUB })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("rejects missing path parameters and unsupported protocols", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions/x/providers/Microsoft.Network/loadBalancers")).toThrow(
      "Unsupported protocol"
    );
    await expect(client.loadBalancersListAll({ subscriptionId: "" })).rejects.toThrow(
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
      client.loadBalancersListAll({ subscriptionId: SUB }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys).toHaveLength(19);
    expect(new Set(keys)).toEqual(new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)));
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
    const result = await tool.handler({ ...PARAMS, loadBalancerName: LB, expand: "properties" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(LOAD_BALANCER));
    expect(new URL(calls[0]?.url ?? "").searchParams.get("$expand")).toBe("properties");
  });

  test("validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("load_balancers_list", { subscriptionId: SUB });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("load_balancers_list", PARAMS);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("callTool serializes data, lists tools and rejects unknown names", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(LIST_RESULT)).fetch }));
    const ok = await server.callTool("load_balancers_list_all", { subscriptionId: SUB });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(LIST_RESULT));
    expect(server.listTools()).toHaveLength(19);
    expect(server.listTools()[0]?.name).toBe("load_balancers_list_all");
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(unknown.content[0]?.text).toContain("Unknown tool");
  });
});
