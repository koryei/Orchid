import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type BackendAddressPoolListResult,
  type FetchLike,
  type LoadBalancer,
  type ProbeListResult,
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

const SUB = "sub-1";
const RG = "rg1";
const LB = "lb1";
const BASE = "https://management.azure.com";

const LOAD_BALANCER: LoadBalancer = {
  id: `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Network/loadBalancers/${LB}`,
  location: "westus",
  name: LB,
  properties: { provisioningState: "Succeeded" },
  sku: { name: "Basic" },
  type: "Microsoft.Network/loadBalancers",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys).toHaveLength(21);
    expect(keys).toContain("GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/loadBalancers");
    expect(keys).toContain(
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}"
    );
    expect(keys).toContain(
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/probes/{probeName}"
    );
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("loadBalancersListAll hits the subscription path with api-version", async () => {
    const payload = { value: [LOAD_BALANCER] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.loadBalancersListAll({ subscriptionId: SUB });
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe(BASE);
    expect(url.pathname).toBe(`/subscriptions/${SUB}/providers/Microsoft.Network/loadBalancers`);
    expect(url.searchParams.get("api-version")).toBe("2018-11-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("loadBalancersList encodes resource group segments", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch });
    await client.loadBalancersList({ subscriptionId: SUB, resourceGroupName: "rg one" });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/rg%20one/providers/Microsoft.Network/loadBalancers`
    );
  });

  test("loadBalancersGet sends $expand and the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(LOAD_BALANCER));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.loadBalancersGet({
      subscriptionId: SUB,
      resourceGroupName: RG,
      loadBalancerName: LB,
      expand: "frontendIPConfigurations",
    });
    expect(result).toEqual(LOAD_BALANCER);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Network/loadBalancers/${LB}`
    );
    expect(url.searchParams.get("$expand")).toBe("frontendIPConfigurations");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("loadBalancersUpdateTags issues PATCH with a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json({ ...LOAD_BALANCER, tags: { env: "test" } }));
    const client = new OrchidClient({ fetch });
    const result = await client.loadBalancersUpdateTags(
      { subscriptionId: SUB, resourceGroupName: RG, loadBalancerName: LB },
      { tags: { env: "test" } }
    );
    expect(result.tags).toEqual({ env: "test" });
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ tags: { env: "test" } });
  });

  test("loadBalancersCreateOrUpdate issues PUT and returns the created resource", async () => {
    const { fetch, calls } = mockFetch(() => json(LOAD_BALANCER, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.loadBalancersCreateOrUpdate(
      { subscriptionId: SUB, resourceGroupName: RG, loadBalancerName: LB },
      LOAD_BALANCER
    );
    expect(result.name).toBe(LB);
    expect(calls[0]?.method).toBe("PUT");
  });

  test("loadBalancersDelete tolerates an empty 204 body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(
      client.loadBalancersDelete({ subscriptionId: SUB, resourceGroupName: RG, loadBalancerName: LB })
    ).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("sub-resource list and get operations target their own paths", async () => {
    const pools: BackendAddressPoolListResult = { value: [{ name: "be1" }] };
    const probes: ProbeListResult = { value: [{ name: "probe1", properties: { port: 80, protocol: "Http" } }] };
    const { fetch, calls } = mockFetch((url) => (url.pathname.endsWith("/probes") ? json(probes) : json(pools)));
    const client = new OrchidClient({ fetch });
    const scope = { subscriptionId: SUB, resourceGroupName: RG, loadBalancerName: LB };
    expect(await client.backendAddressPoolsList(scope)).toEqual(pools);
    expect(await client.probesList(scope)).toEqual(probes);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Network/loadBalancers/${LB}/backendAddressPools`
    );
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Network/loadBalancers/${LB}/probes`
    );
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(LOAD_BALANCER)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.loadBalancersGet({ subscriptionId: SUB, resourceGroupName: RG, loadBalancerName: LB })
    ).resolves.toEqual(LOAD_BALANCER);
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

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 404, message: "missing" }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.loadBalancersListAll({ subscriptionId: SUB })).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.loadBalancersListAll({ subscriptionId: SUB })).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions/s/providers/Microsoft.Network/loadBalancers")).toThrow(
      "Unsupported protocol"
    );
    expect(() =>
      client.loadBalancersList({ subscriptionId: SUB, resourceGroupName: "" })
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
      client.loadBalancersListAll({ subscriptionId: SUB }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(21);
    expect(new Set(keys).size).toBe(21);
    const specKeys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect([...keys].sort()).toEqual([...specKeys].sort());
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
    const result = await tool.handler({
      subscriptionId: SUB,
      resourceGroupName: RG,
      loadBalancerName: LB,
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(LOAD_BALANCER));
    expect(calls[0]?.method).toBe("GET");
  });

  test("load_balancer_probes_get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: 401, message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("load_balancer_probes_get", { subscriptionId: SUB });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("load_balancer_probes_get", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      loadBalancerName: LB,
      probeName: "probe1",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("load_balancers_update_tags forwards params and body", async () => {
    const { fetch, calls } = mockFetch(() => json({ ...LOAD_BALANCER, tags: { team: "net" } }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const ok = await server.callTool("load_balancers_update_tags", {
      params: { subscriptionId: SUB, resourceGroupName: RG, loadBalancerName: LB },
      body: { tags: { team: "net" } },
    });
    expect(ok.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PATCH");
    const rejected = await server.callTool("load_balancers_update_tags", {
      params: { subscriptionId: SUB, resourceGroupName: RG, loadBalancerName: LB },
      body: { tags: { team: 5 } },
    });
    expect(rejected.isError).toBe(true);
  });

  test("inbound_nat_rules_delete serializes the empty result and unknown tools error", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("inbound_nat_rules_delete", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      loadBalancerName: LB,
      inboundNatRuleName: "natRule1.1",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/inboundNatRules/natRule1.1")).toBe(true);
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(21);
  });
});
