import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type LoadBalancer,
  type ListResult,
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

const LB_BASE =
  "/subscriptions/sub-1/resourceGroups/rg1/providers/Microsoft.Network/loadBalancers";
const LB_ONE = `${LB_BASE}/lb1`;
const PARAMS = { subscriptionId: "sub-1", resourceGroupName: "rg1" };

const LOAD_BALANCER: LoadBalancer = {
  id: LB_ONE,
  location: "eastus",
  name: "lb1",
  type: "Microsoft.Network/loadBalancers",
  sku: { name: "Standard" },
  properties: { provisioningState: "Succeeded" },
};

const LB_LIST: ListResult<LoadBalancer> = { value: [LOAD_BALANCER] };

describe("SDK endpoint manifest", () => {
  test("covers all 21 OpenAPI operations with unique keys", () => {
    expect(SDK_ENDPOINTS).toHaveLength(21);
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(new Set(keys).size).toBe(21);
    const template =
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers";
    expect(keys).toContain(`GET ${template}`);
    expect(keys).toContain(`PATCH ${template}/{loadBalancerName}`);
    expect(keys).toContain(
      `DELETE ${template}/{loadBalancerName}/inboundNatRules/{inboundNatRuleName}`
    );
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.operationId.length).toBeGreaterThan(0);
    }
  });
});

describe("OrchidClient requests", () => {
  test("loadBalancersListAll targets the subscription scope with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(LB_LIST));
    const client = new OrchidClient({ fetch });
    const result = await client.loadBalancersListAll({ subscriptionId: "sub-1" });
    expect(result).toEqual(LB_LIST);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/subscriptions/sub-1/providers/Microsoft.Network/loadBalancers");
    expect(url.searchParams.get("api-version")).toBe("2018-10-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("loadBalancersList scopes to a resource group and encodes segments", async () => {
    const { fetch, calls } = mockFetch(() => json(LB_LIST));
    const client = createClient({ fetch, apiVersion: "2019-01-01" });
    await client.loadBalancersList({ subscriptionId: "sub 1", resourceGroupName: "rg/1" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub%201/resourceGroups/rg%2F1/providers/Microsoft.Network/loadBalancers"
    );
    expect(url.searchParams.get("api-version")).toBe("2019-01-01");
  });

  test("loadBalancersGet forwards $expand and returns the resource", async () => {
    const { fetch, calls } = mockFetch(() => json(LOAD_BALANCER));
    const client = new OrchidClient({ fetch });
    const result = await client.loadBalancersGet({
      ...PARAMS,
      loadBalancerName: "lb1",
      expand: "rules",
    });
    expect(result).toEqual(LOAD_BALANCER);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(LB_ONE);
    expect(url.searchParams.get("$expand")).toBe("rules");
  });

  test("loadBalancersCreateOrUpdate sends a JSON PUT body", async () => {
    const { fetch, calls } = mockFetch(() => json(LOAD_BALANCER, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.loadBalancersCreateOrUpdate({
      ...PARAMS,
      loadBalancerName: "lb1",
      body: LOAD_BALANCER,
    });
    expect(result).toEqual(LOAD_BALANCER);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.body).toBe(JSON.stringify(LOAD_BALANCER));
  });

  test("loadBalancersUpdateTags sends a PATCH with the tags payload", async () => {
    const { fetch, calls } = mockFetch(() => json(LOAD_BALANCER));
    const client = new OrchidClient({ fetch });
    await client.loadBalancersUpdateTags({
      ...PARAMS,
      loadBalancerName: "lb1",
      body: { tags: { env: "test" } },
    });
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.body).toBe(JSON.stringify({ tags: { env: "test" } }));
  });

  test("loadBalancersDelete resolves on 204 with an empty body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(
      client.loadBalancersDelete({ ...PARAMS, loadBalancerName: "lb1" })
    ).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("child resource list and get operations hit their own paths", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch });
    const lb = { ...PARAMS, loadBalancerName: "lb1" };
    await client.backendAddressPoolsList(lb);
    await client.backendAddressPoolsGet({ ...lb, backendAddressPoolName: "be1" });
    await client.frontendIPConfigurationsList(lb);
    await client.frontendIPConfigurationsGet({ ...lb, frontendIPConfigurationName: "fe1" });
    await client.inboundNatRulesList(lb);
    await client.inboundNatRulesGet({ ...lb, inboundNatRuleName: "nat1" });
    await client.inboundNatRulesCreateOrUpdate({ ...lb, inboundNatRuleName: "nat1", body: {} });
    await client.inboundNatRulesDelete({ ...lb, inboundNatRuleName: "nat1" });
    await client.loadBalancingRulesList(lb);
    await client.loadBalancingRulesGet({ ...lb, loadBalancingRuleName: "rule1" });
    await client.networkInterfacesList(lb);
    await client.outboundRulesList(lb);
    await client.outboundRulesGet({ ...lb, outboundRuleName: "out1" });
    await client.probesList(lb);
    await client.probesGet({ ...lb, probeName: "probe1" });
    const paths = calls.map((call) => new URL(call.url).pathname);
    expect(paths).toEqual([
      `${LB_ONE}/backendAddressPools`,
      `${LB_ONE}/backendAddressPools/be1`,
      `${LB_ONE}/frontendIPConfigurations`,
      `${LB_ONE}/frontendIPConfigurations/fe1`,
      `${LB_ONE}/inboundNatRules`,
      `${LB_ONE}/inboundNatRules/nat1`,
      `${LB_ONE}/inboundNatRules/nat1`,
      `${LB_ONE}/inboundNatRules/nat1`,
      `${LB_ONE}/loadBalancingRules`,
      `${LB_ONE}/loadBalancingRules/rule1`,
      `${LB_ONE}/networkInterfaces`,
      `${LB_ONE}/outboundRules`,
      `${LB_ONE}/outboundRules/out1`,
      `${LB_ONE}/probes`,
      `${LB_ONE}/probes/probe1`,
    ]);
    expect(calls.map((call) => call.method)).toEqual([
      "GET",
      "GET",
      "GET",
      "GET",
      "GET",
      "GET",
      "PUT",
      "DELETE",
      "GET",
      "GET",
      "GET",
      "GET",
      "GET",
      "GET",
      "GET",
    ]);
  });

  test("sends the bearer token when an access token is configured", async () => {
    const { fetch, calls } = mockFetch(() => json(LB_LIST));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    await client.loadBalancersList(PARAMS);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(LB_LIST)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.loadBalancersList(PARAMS)).resolves.toEqual(LB_LIST);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.loadBalancersList(PARAMS).catch((err: unknown) => err);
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
    const error = await client.loadBalancersList(PARAMS).catch((err: unknown) => err);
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
    await expect(client.loadBalancersList(PARAMS)).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() =>
      client.buildUrl("/subscriptions/x/providers/Microsoft.Network/loadBalancers")
    ).toThrow("Unsupported protocol");
    expect(() => client.loadBalancersList({ subscriptionId: "s", resourceGroupName: "" })).toThrow(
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
      client.loadBalancersList(PARAMS, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(21);
    const keys = new Set(MCP_TOOLS.map((entry) => `${entry.method} ${entry.path}`));
    expect(keys.size).toBe(21);
    for (const entry of MCP_TOOLS) {
      expect(typeof entry.inputSchema.safeParse).toBe("function");
      expect(typeof entry.handler).toBe("function");
      expect(entry.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("every tool key matches an SDK endpoint", () => {
    const sdkKeys = new Set(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`));
    for (const entry of MCP_TOOLS) {
      expect(sdkKeys.has(`${entry.method} ${entry.path}`)).toBe(true);
    }
  });

  test("load_balancer_probes_get handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: `${LB_ONE}/probes/probe1` }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const entry = tools.find((candidate) => candidate.name === "load_balancer_probes_get");
    if (!entry) {
      throw new Error("load_balancer_probes_get tool missing");
    }
    const result = await entry.handler({ ...PARAMS, loadBalancerName: "lb1", probeName: "probe1" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ id: `${LB_ONE}/probes/probe1` }));
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${LB_ONE}/probes/probe1`);
  });

  test("load_balancers_create_or_update handler forwards the body", async () => {
    const { fetch, calls } = mockFetch(() => json(LOAD_BALANCER));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const entry = tools.find((candidate) => candidate.name === "load_balancers_create_or_update");
    if (!entry) {
      throw new Error("load_balancers_create_or_update tool missing");
    }
    const result = await entry.handler({
      ...PARAMS,
      loadBalancerName: "lb1",
      body: { location: "eastus" },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.body).toBe(JSON.stringify({ location: "eastus" }));
  });

  test("tool input validation rejects unknown keys and bad bodies", async () => {
    const { fetch } = mockFetch(() => json(LB_LIST));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const list = tools.find((candidate) => candidate.name === "load_balancers_list");
    const put = tools.find((candidate) => candidate.name === "load_balancers_create_or_update");
    if (!list || !put) {
      throw new Error("expected tools missing");
    }
    const missing = await list.handler({});
    expect(missing.isError).toBe(true);
    expect(missing.content[0]?.text).toContain("Invalid input");
    const badBody = await put.handler({
      ...PARAMS,
      loadBalancerName: "lb1",
      body: { sku: { name: "Nope" } },
    });
    expect(badBody.isError).toBe(true);
  });

  test("callTool reports HTTP failures, lists tools and rejects unknown names", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const failure = await server.callTool("load_balancers_list", PARAMS);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
    expect(server.listTools()).toHaveLength(21);
    expect(server.listTools()[0]?.name).toBe("load_balancers_list_all");
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(unknown.content[0]?.text).toContain("Unknown tool");
  });
});
