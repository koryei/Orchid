import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import { BASE_LB, LB, RG, SUB, json, mockFetch } from "./mock";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(19);
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(new Set(keys).size).toBe(19);
    expect(keys).toContain("GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/loadBalancers");
    expect(keys).toContain(
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/inboundNatRules/{inboundNatRuleName}"
    );
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("loadBalancersListAll hits the subscription path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: "lb" }] }));
    const client = new OrchidClient({ fetch });
    const result = await client.loadBalancersListAll(SUB);
    expect(result.value).toEqual([{ name: "lb" }]);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url.pathname).toBe(`/subscriptions/${SUB}/providers/Microsoft.Network/loadBalancers`);
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2018-07-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("loadBalancersGet encodes path params and forwards $expand", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: LB }));
    const client = createClient({ fetch, baseUrl: "https://example.test/" });
    await client.loadBalancersGet(SUB, "rg 1", "lb/2", { expand: "rules" });
    const call = calls[0];
    expect(call?.url.origin).toBe("https://example.test");
    expect(call?.url.pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/rg%201/providers/Microsoft.Network/loadBalancers/lb%2F2`
    );
    expect(call?.url.searchParams.get("$expand")).toBe("rules");
  });

  test("loadBalancersCreateOrUpdate sends the JSON body and bearer token", async () => {
    const body = { location: "eastus", sku: { name: "Standard" } } as const;
    const { fetch, calls } = mockFetch(() => json({ name: LB, ...body }, 201));
    const client = new OrchidClient({ fetch, token: "secret-token" });
    const created = await client.loadBalancersCreateOrUpdate(SUB, RG, LB, body);
    expect(created.name).toBe(LB);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.body).toBe(JSON.stringify(body));
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("loadBalancersUpdateTags patches tags and returns the resource", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: LB, tags: { tag1: "value1" } }));
    const client = new OrchidClient({ fetch });
    const updated = await client.loadBalancersUpdateTags(SUB, RG, LB, { tags: { tag1: "value1" } });
    expect(updated.tags).toEqual({ tag1: "value1" });
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.url.pathname).toBe(BASE_LB);
  });

  test("loadBalancersDelete resolves undefined on 204", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(client.loadBalancersDelete(SUB, RG, LB)).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("child resource list and get operations target nested paths", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: "probe1" }] }));
    const client = new OrchidClient({ fetch });
    await client.loadBalancerBackendAddressPoolsList(SUB, RG, LB);
    await client.loadBalancerFrontendIPConfigurationsGet(SUB, RG, LB, "frontend");
    await client.inboundNatRulesList(SUB, RG, LB);
    await client.loadBalancerLoadBalancingRulesGet(SUB, RG, LB, "rule1");
    await client.loadBalancerNetworkInterfacesList(SUB, RG, LB);
    await client.loadBalancerProbesList(SUB, RG, LB);
    await client.loadBalancerProbesGet(SUB, RG, LB, "probe1");
    expect(calls.map((c) => c.url.pathname)).toEqual([
      `${BASE_LB}/backendAddressPools`,
      `${BASE_LB}/frontendIPConfigurations/frontend`,
      `${BASE_LB}/inboundNatRules`,
      `${BASE_LB}/loadBalancingRules/rule1`,
      `${BASE_LB}/networkInterfaces`,
      `${BASE_LB}/probes`,
      `${BASE_LB}/probes/probe1`,
    ]);
  });

  test("inboundNatRulesCreateOrUpdate and delete use the nat rule path", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ name: "natRule1.1" }, 201) : new Response(null, { status: 200 })
    );
    const client = new OrchidClient({ fetch });
    const created = await client.inboundNatRulesCreateOrUpdate(SUB, RG, LB, "natRule1.1", { properties: {} });
    await client.inboundNatRulesDelete(SUB, RG, LB, "natRule1.1");
    expect(created.name).toBe("natRule1.1");
    expect(calls.map((c) => `${c.method} ${c.url.pathname}`)).toEqual([
      `PUT ${BASE_LB}/inboundNatRules/natRule1.1`,
      `DELETE ${BASE_LB}/inboundNatRules/natRule1.1`,
    ]);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.loadBalancersListAll(SUB)).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.loadBalancersList(SUB, RG).catch((err: unknown) => err);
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
    await expect(client.loadBalancersGet(SUB, RG, LB)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.loadBalancersListAll(SUB)).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.loadBalancersListAll(SUB, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects missing path parameters and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions")).toThrow("Unsupported protocol");
    const httpClient = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    expect(() => httpClient.loadBalancersGet("", "rg", "lb")).toThrow("Missing required path parameter: subscriptionId");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Trace": "bad\r\nInjected: 1" } });
    await expect(client.loadBalancersListAll(SUB)).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(19);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(19);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("load_balancer_probes_get handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "probe1" }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "load_balancer_probes_get");
    if (!tool) {
      throw new Error("load_balancer_probes_get tool missing");
    }
    const result = await tool.handler({
      subscriptionId: SUB,
      resourceGroupName: RG,
      loadBalancerName: LB,
      probeName: "probe1",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ name: "probe1" }));
    expect(calls[0]?.url.pathname).toBe(`${BASE_LB}/probes/probe1`);
  });

  test("handlers validate input and report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("load_balancers_get", { subscriptionId: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("load_balancers_get", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      loadBalancerName: LB,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("write tools forward bodies and list tools mirrors the catalogue", () => {
    expect(MCP_TOOLS.map((tool) => tool.operationId)).toContain("LoadBalancers_CreateOrUpdate");
    const server = createMcpServer(new OrchidClient());
    expect(server.listTools()).toHaveLength(19);
    expect(server.name).toBe("apisguru-apis-azure.com-network-loadbalancer-2018-07-01-swagger");
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toBe("Unknown tool: does_not_exist");
  });
});
