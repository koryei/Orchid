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

const LB: LoadBalancer = {
  id: "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/loadBalancers/lb",
  location: "westus",
  name: "lb",
  properties: { provisioningState: "Succeeded" },
  sku: { name: "Basic" },
  type: "Microsoft.Network/loadBalancers",
};

const LB_LIST: LoadBalancerListResult = { value: [LB] };

const LB_PARAMS = { subscriptionId: "subid", resourceGroupName: "rg1", loadBalancerName: "lb" };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with a unique key", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toHaveLength(19);
    expect(new Set(keys).size).toBe(19);
    expect(keys).toContain("GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/loadBalancers");
    expect(keys).toContain(
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/inboundNatRules/{inboundNatRuleName}"
    );
    expect(keys).toContain(
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/probes/{probeName}"
    );
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("loadBalancersListAll hits the subscription collection with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(LB_LIST));
    const client = new OrchidClient({ fetch });
    const result = await client.loadBalancersListAll({ subscriptionId: "subid" });
    expect(result).toEqual(LB_LIST);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/subscriptions/subid/providers/Microsoft.Network/loadBalancers");
    expect(url.searchParams.get("api-version")).toBe("2018-04-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("loadBalancersList encodes resource group and path segments", async () => {
    const { fetch, calls } = mockFetch(() => json(LB_LIST));
    const client = createClient({ fetch });
    const result = await client.loadBalancersList({
      subscriptionId: "sub id",
      resourceGroupName: "rg 1",
      apiVersion: "2018-04-01",
    });
    expect(result).toEqual(LB_LIST);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub%20id/resourceGroups/rg%201/providers/Microsoft.Network/loadBalancers"
    );
  });

  test("loadBalancersGet sends $expand when provided", async () => {
    const { fetch, calls } = mockFetch(() => json(LB));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.loadBalancersGet({ ...LB_PARAMS, expand: "properties" });
    expect(result).toEqual(LB);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("$expand")).toBe("properties");
    expect(url.pathname).toBe(
      "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/loadBalancers/lb"
    );
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("loadBalancersCreateOrUpdate issues PUT with a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(LB, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.loadBalancersCreateOrUpdate(LB_PARAMS, { location: "westus", tags: { a: "b" } });
    expect(result.name).toBe("lb");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ location: "westus", tags: { a: "b" } });
  });

  test("loadBalancersUpdateTags issues PATCH and loadBalancersDelete tolerates 204", async () => {
    const patch = mockFetch(() => json({ ...LB, tags: { tag1: "value1" } }));
    const client = new OrchidClient({ fetch: patch.fetch });
    const updated = await client.loadBalancersUpdateTags(LB_PARAMS, { tags: { tag1: "value1" } });
    expect(updated.tags).toEqual({ tag1: "value1" });
    expect(patch.calls[0]?.method).toBe("PATCH");

    const del = mockFetch(() => new Response(null, { status: 204 }));
    const deleting = new OrchidClient({ fetch: del.fetch });
    await expect(deleting.loadBalancersDelete(LB_PARAMS)).resolves.toBeUndefined();
    expect(del.calls[0]?.method).toBe("DELETE");
  });

  test("child resource collections and items use the right paths", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/probes") ? json({ value: [] }) : json({ id: "probe-id", name: "probe1" })
    );
    const client = new OrchidClient({ fetch });
    await client.loadBalancerProbesList(LB_PARAMS);
    await client.loadBalancerProbesGet({ ...LB_PARAMS, resourceName: "probe1" });
    await client.loadBalancerBackendAddressPoolsList(LB_PARAMS);
    await client.loadBalancerFrontendIPConfigurationsGet({ ...LB_PARAMS, resourceName: "fe" });
    await client.loadBalancerLoadBalancingRulesGet({ ...LB_PARAMS, resourceName: "rule1" });
    await client.loadBalancerNetworkInterfacesList(LB_PARAMS);
    const paths = calls.map((call) => new URL(call.url).pathname);
    const prefix = "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/loadBalancers/lb";
    expect(paths).toEqual([
      `${prefix}/probes`,
      `${prefix}/probes/probe1`,
      `${prefix}/backendAddressPools`,
      `${prefix}/frontendIPConfigurations/fe`,
      `${prefix}/loadBalancingRules/rule1`,
      `${prefix}/networkInterfaces`,
    ]);
  });

  test("inbound nat rules support list, get, create and delete", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "nat-id", name: "natRule1.1" }));
    const client = new OrchidClient({ fetch });
    const params = { ...LB_PARAMS, resourceName: "natRule1.1" };
    await client.inboundNatRulesList(LB_PARAMS);
    await client.inboundNatRulesGet({ ...params, expand: "x" });
    await client.inboundNatRulesCreateOrUpdate(params, { name: "natRule1.1" });
    await client.inboundNatRulesDelete(params);
    expect(calls.map((call) => call.method)).toEqual(["GET", "GET", "PUT", "DELETE"]);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/loadBalancers/lb/inboundNatRules"
    );
    expect(new URL(calls[1]?.url ?? "").searchParams.get("$expand")).toBe("x");
    expect(new URL(calls[2]?.url ?? "").pathname).toBe(
      "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/loadBalancers/lb/inboundNatRules/natRule1.1"
    );
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(LB)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.loadBalancersGet(LB_PARAMS)).resolves.toEqual(LB);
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
    const { fetch, calls } = mockFetch(() => json({ code: 404, message: "missing" }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.loadBalancersGet(LB_PARAMS)).rejects.toThrow("HTTP 404");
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
    expect(() => client.buildUrl("/subscriptions/x/providers/Microsoft.Network/loadBalancers")).toThrow(
      "Unsupported protocol"
    );
    expect(() => client.loadBalancersGet({ ...LB_PARAMS, loadBalancerName: "" })).toThrow(
      "Missing required path parameter"
    );
  });

  test("rejects CRLF injection in header values", async () => {
    const { fetch } = mockFetch(() => json(LB));
    const client = new OrchidClient({ fetch, accessToken: "token\r\nX-Injected: 1", maxRetries: 0 });
    await expect(client.loadBalancersGet(LB_PARAMS)).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(19);
    expect(new Set(keys).size).toBe(19);
    expect(keys).toContain("GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/loadBalancers");
    expect(keys).toContain(
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/inboundNatRules/{inboundNatRuleName}"
    );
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

  test("load_balancer_probes_get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: 401, message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("load_balancer_probes_get", { subscriptionId: "s" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("load_balancer_probes_get", { ...LB_PARAMS, resourceName: "probe1" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("load_balancers_create_or_update forwards the body and serializes data", async () => {
    const { fetch, calls } = mockFetch(() => json(LB, 201));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const ok = await server.callTool("load_balancers_create_or_update", {
      ...LB_PARAMS,
      body: { location: "westus", sku: { name: "Standard" } },
    });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(LB));
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ location: "westus", sku: { name: "Standard" } });
    expect(server.listTools()).toHaveLength(19);
  });

  test("inbound_nat_rules_delete serializes the empty result and unknown tools error", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("inbound_nat_rules_delete", { ...LB_PARAMS, resourceName: "nat1" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
  });
});
