import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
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
      body: typeof init?.body === "string" ? init.body : null,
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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS).toHaveLength(18);
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toContain(
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/loadBalancers"
    );
    expect(SDK_ENDPOINTS.map((e) => e.operationId)).toContain("LoadBalancers_CreateOrUpdate");
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0 && e.method.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listAllLoadBalancers hits the subscription path with api-version and auth", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: "lb" }] }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB, token: "tok" });
    const result = await client.listAllLoadBalancers();
    expect(result.value?.[0]?.name).toBe("lb");
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`/subscriptions/${SUB}/providers/Microsoft.Network/loadBalancers`);
    expect(url.searchParams.get("api-version")).toBe("2017-06-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer tok");
  });

  test("listLoadBalancers scopes to the resource group", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch, subscriptionId: SUB });
    await client.listLoadBalancers(RG);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Network/loadBalancers`
    );
  });

  test("getLoadBalancer forwards $expand and encodes path segments", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: LB }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    const lb = await client.getLoadBalancer(RG, LB, { expand: "child" });
    expect(lb.name).toBe(LB);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Network/loadBalancers/${LB}`
    );
    expect(url.searchParams.get("$expand")).toBe("child");
  });

  test("createOrUpdateLoadBalancer sends a JSON PUT body", async () => {
    const payload = { location: "eastus", properties: {} };
    const { fetch, calls } = mockFetch(() => json({ name: LB, location: "eastus" }, 201));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    const result = await client.createOrUpdateLoadBalancer(RG, LB, payload);
    expect(result.location).toBe("eastus");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.body).toBe(JSON.stringify(payload));
  });

  test("deleteLoadBalancer resolves on 200 and 204", async () => {
    const ok = mockFetch(() => new Response(null, { status: 200 }));
    await expect(
      new OrchidClient({ fetch: ok.fetch, subscriptionId: SUB }).deleteLoadBalancer(RG, LB)
    ).resolves.toBeUndefined();
    expect(ok.calls[0]?.method).toBe("DELETE");
    const noContent = mockFetch(() => new Response(null, { status: 204 }));
    await expect(
      new OrchidClient({ fetch: noContent.fetch, subscriptionId: SUB }).deleteInboundNatRule(RG, LB, "nat1")
    ).resolves.toBeUndefined();
  });

  test("child resource paths are built correctly", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    await client.listBackendAddressPools(RG, LB);
    await client.getProbe(RG, LB, "probe1");
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/backendAddressPools")).toBe(true);
    expect(new URL(calls[1]?.url ?? "").pathname.endsWith("/probes/probe1")).toBe(true);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listProbes(RG, LB)).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, subscriptionId: SUB, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listProbes(RG, LB).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, subscriptionId: SUB, maxRetries: 3 });
    await expect(client.listLoadBalancers(RG)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB, maxRetries: 0 });
    await expect(client.listAllLoadBalancers()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, subscriptionId: SUB, maxRetries: 0 });
    await expect(client.listAllLoadBalancers({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("requires a subscription id and rejects unsafe path segments", async () => {
    const { fetch } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch });
    await expect(client.listAllLoadBalancers()).rejects.toThrow("subscriptionId is required");
    const scoped = new OrchidClient({ fetch, subscriptionId: SUB });
    await expect(scoped.listLoadBalancers("../escape")).rejects.toThrow("Unsafe path segment");
  });

  test("rejects cross-origin base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/x")).toThrow("Unsupported protocol");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("load_balancers_list handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: "lb1" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: SUB }));
    const tool = tools.find((entry) => entry.name === "load_balancers_list");
    if (!tool) {
      throw new Error("load_balancers_list tool missing");
    }
    const result = await tool.handler({ resourceGroupName: RG });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"value\":[{\"name\":\"lb1\"}]}");
    expect(calls).toHaveLength(1);
  });

  test("load_balancers_get passes $expand through to the query string", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: LB }));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB }));
    const result = await server.callTool("load_balancers_get", {
      resourceGroupName: RG,
      loadBalancerName: LB,
      $expand: "rules",
    });
    expect(result.isError).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").searchParams.get("$expand")).toBe("rules");
  });

  test("handlers validate input and report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB }));
    const invalid = await server.callTool("load_balancers_get", { resourceGroupName: RG });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("load_balancers_get", {
      resourceGroupName: RG,
      loadBalancerName: LB,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("write tools forward the payload body", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "nat1" }, 201));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB }));
    const result = await server.callTool("inbound_nat_rules_create_or_update", {
      resourceGroupName: RG,
      loadBalancerName: LB,
      inboundNatRuleName: "nat1",
      body: { properties: { protocol: "Tcp", frontendPort: 80 } },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.body).toBe("{\"properties\":{\"protocol\":\"Tcp\",\"frontendPort\":80}}");
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch, subscriptionId: SUB }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
