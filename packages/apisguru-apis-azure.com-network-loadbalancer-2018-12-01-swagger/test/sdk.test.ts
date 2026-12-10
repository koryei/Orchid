import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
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

const LB_PATH_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers";
const LB_ONE_TEMPLATE = `${LB_PATH_TEMPLATE}/{loadBalancerName}`;

const LB_PATH = "/subscriptions/sub-1/resourceGroups/rg1/providers/Microsoft.Network/loadBalancers";
const LB_ONE = `${LB_PATH}/lb`;

const LOAD_BALANCER_LIST: LoadBalancerListResult = {
  nextLink: "https://management.azure.com/next",
  value: [{ id: LB_ONE, location: "westus", name: "lb", type: "Microsoft.Network/loadBalancers" }],
};

const BASE = { subscriptionId: "sub-1", resourceGroupName: "rg1", loadBalancerName: "lb" };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(21);
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(new Set(keys).size).toBe(21);
    expect(keys).toContain(`GET ${LB_PATH_TEMPLATE}`);
    expect(keys).toContain(`PUT ${LB_ONE_TEMPLATE}`);
    expect(keys).toContain(`PATCH ${LB_ONE_TEMPLATE}`);
    expect(keys).toContain(`DELETE ${LB_ONE_TEMPLATE}`);
    expect(keys).toContain(`DELETE ${LB_ONE_TEMPLATE}/inboundNatRules/{inboundNatRuleName}`);
    expect(SDK_ENDPOINTS.filter((e) => e.operationId === "LoadBalancers_Get")).toHaveLength(1);
  });
});

describe("OrchidClient", () => {
  test("loadBalancersListAll hits the subscription path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(LOAD_BALANCER_LIST));
    const client = new OrchidClient({ fetch });
    const result = await client.loadBalancersListAll({ subscriptionId: "sub-1" });
    expect(result).toEqual(LOAD_BALANCER_LIST);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/subscriptions/sub-1/providers/Microsoft.Network/loadBalancers");
    expect(url.searchParams.get("api-version")).toBe("2018-12-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("loadBalancersGet forwards $expand and encodes path segments", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: LB_ONE, name: "lb" }));
    const client = createClient({ fetch });
    await client.loadBalancersGet({
      subscriptionId: "sub 1",
      resourceGroupName: "rg/1",
      loadBalancerName: "lb 1",
      apiVersion: "2019-01-01",
      expand: "backendAddressPools",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub%201/resourceGroups/rg%2F1/providers/Microsoft.Network/loadBalancers/lb%201"
    );
    expect(url.searchParams.get("api-version")).toBe("2019-01-01");
    expect(url.searchParams.get("$expand")).toBe("backendAddressPools");
  });

  test("loadBalancersCreateOrUpdate sends a JSON body and bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: LB_ONE }, 201));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const created = await client.loadBalancersCreateOrUpdate(BASE, {
      location: "eastus",
      properties: { provisioningState: "Succeeded" },
    });
    expect(created.id).toBe(LB_ONE);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      location: "eastus",
      properties: { provisioningState: "Succeeded" },
    });
  });

  test("loadBalancersUpdateTags issues PATCH with the tags payload", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: LB_ONE, tags: { tag1: "value1" } }));
    const client = new OrchidClient({ fetch });
    const updated = await client.loadBalancersUpdateTags(BASE, { tags: { tag1: "value1" } });
    expect(updated.tags).toEqual({ tag1: "value1" });
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ tags: { tag1: "value1" } });
  });

  test("loadBalancersDelete resolves without a body for 204", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(client.loadBalancersDelete(BASE)).resolves.toBeUndefined();
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("nested resource operations build the right paths", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch });
    await client.loadBalancerBackendAddressPoolsGet({ ...BASE, backendAddressPoolName: "be-lb" });
    await client.loadBalancerFrontendIPConfigurationsGet({ ...BASE, frontendIPConfigurationName: "fe-lb" });
    await client.loadBalancerLoadBalancingRulesGet({ ...BASE, loadBalancingRuleName: "rule1" });
    await client.loadBalancerOutboundRulesGet({ ...BASE, outboundRuleName: "rule1" });
    await client.loadBalancerProbesGet({ ...BASE, probeName: "probe1" });
    await client.inboundNatRulesDelete({ ...BASE, inboundNatRuleName: "natRule1.1" });
    const paths = calls.map((call) => new URL(call.url).pathname);
    expect(paths).toEqual([
      `${LB_ONE}/backendAddressPools/be-lb`,
      `${LB_ONE}/frontendIPConfigurations/fe-lb`,
      `${LB_ONE}/loadBalancingRules/rule1`,
      `${LB_ONE}/outboundRules/rule1`,
      `${LB_ONE}/probes/probe1`,
      `${LB_ONE}/inboundNatRules/natRule1.1`,
    ]);
    expect(calls[5]?.method).toBe("DELETE");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(LOAD_BALANCER_LIST)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.loadBalancersList({ ...BASE })).resolves.toEqual(LOAD_BALANCER_LIST);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.loadBalancerProbesList(BASE).catch((err: unknown) => err);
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
    const error = await client.loadBalancersList(BASE).catch((err: unknown) => err);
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
    await expect(client.loadBalancersList(BASE)).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters, unsupported protocols and CRLF headers", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions/x/loadBalancers")).toThrow("Unsupported protocol");
    const httpClient = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(httpClient.loadBalancersGet({ ...BASE, resourceGroupName: "" })).rejects.toThrow(
      "Missing required path parameter"
    );
    const crlfClient = new OrchidClient({
      fetch: mockFetch(() => json({})).fetch,
      headers: { "x-test": "value\r\nInjected: 1" },
    });
    await expect(crlfClient.loadBalancersList(BASE)).rejects.toThrow("Invalid CRLF sequence");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.loadBalancersList(BASE, { signal: controller.signal })).rejects.toThrow("aborted");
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

  test("load_balancer_probes_get handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: `${LB_ONE}/probes/probe1`, name: "probe1" }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "load_balancer_probes_get");
    if (!tool) {
      throw new Error("load_balancer_probes_get tool missing");
    }
    const result = await tool.handler({ ...BASE, probeName: "probe1" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ id: `${LB_ONE}/probes/probe1`, name: "probe1" }));
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${LB_ONE}/probes/probe1`);
  });

  test("handlers validate input and report HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("load_balancers_list", { subscriptionId: "sub-1" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("load_balancers_list", {
      subscriptionId: "sub-1",
      resourceGroupName: "rg1",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("callTool serializes data, lists tools and rejects unknown names", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(LOAD_BALANCER_LIST)).fetch }));
    const ok = await server.callTool("load_balancers_list_all", { subscriptionId: "sub-1" });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(LOAD_BALANCER_LIST));
    expect(server.listTools()).toHaveLength(21);
    expect(server.listTools().map((tool) => tool.name)).toContain("inbound_nat_rules_create_or_update");
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(unknown.content[0]?.text).toContain("Unknown tool");
  });

  test("create_or_update tools forward request bodies", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: LB_ONE }, 201));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "inbound_nat_rules_create_or_update");
    if (!tool) {
      throw new Error("inbound_nat_rules_create_or_update tool missing");
    }
    const result = await tool.handler({
      ...BASE,
      inboundNatRuleName: "natRule1.1",
      body: { properties: { protocol: "Tcp", frontendPort: 3390, backendPort: 3389 } },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      properties: { protocol: "Tcp", frontendPort: 3390, backendPort: 3389 },
    });
  });
});
