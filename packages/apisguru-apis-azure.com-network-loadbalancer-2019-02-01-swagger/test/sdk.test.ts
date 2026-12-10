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
  type: "Microsoft.Network/loadBalancers",
  sku: { name: "Basic" },
  properties: { provisioningState: "Succeeded" },
};

const LB_LIST: LoadBalancerListResult = { value: [LB] };

const BASE = {
  subscriptionId: "subid",
  resourceGroupName: "rg1",
  loadBalancerName: "lb",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toHaveLength(21);
    expect(keys).toContain(
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/loadBalancers"
    );
    expect(keys).toContain(
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/inboundNatRules/{inboundNatRuleName}"
    );
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
    expect(new Set(keys).size).toBe(keys.length);
  });
});

describe("OrchidClient", () => {
  test("listAll builds the subscription path with api-version and bearer auth", async () => {
    const { fetch, calls } = mockFetch(() => json(LB_LIST));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.loadBalancers.listAll({ subscriptionId: "subid" });
    expect(result).toEqual(LB_LIST);
    const call = calls[0];
    const url = new URL(call?.url ?? "");
    expect(call?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/subscriptions/subid/providers/Microsoft.Network/loadBalancers");
    expect(url.searchParams.get("api-version")).toBe("2019-02-01");
    expect(call?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(call?.headers.get("Accept")).toBe("application/json");
  });

  test("list scopes the request to a resource group", async () => {
    const { fetch, calls } = mockFetch(() => json(LB_LIST));
    const client = createClient({ fetch });
    await client.loadBalancers.list({ subscriptionId: "subid", resourceGroupName: "rg1" });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/loadBalancers"
    );
  });

  test("get forwards $expand and does not send a request body", async () => {
    const { fetch, calls } = mockFetch(() => json(LB));
    const client = new OrchidClient({ fetch });
    const result = await client.loadBalancers.get({ ...BASE, expand: "properties" });
    expect(result.name).toBe("lb");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/loadBalancers/lb"
    );
    expect(url.searchParams.get("$expand")).toBe("properties");
    expect(calls[0]?.headers.get("Content-Type")).toBeNull();
    expect(calls[0]?.body).toBeUndefined();
  });

  test("createOrUpdate issues PUT with a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(LB, 201));
    const client = new OrchidClient({ fetch });
    await client.loadBalancers.createOrUpdate({ ...BASE, body: LB });
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(LB);
  });

  test("updateTags issues PATCH with the tags payload", async () => {
    const { fetch, calls } = mockFetch(() => json({ ...LB, tags: { tag1: "value1" } }));
    const client = new OrchidClient({ fetch });
    const result = await client.loadBalancers.updateTags({
      ...BASE,
      body: { tags: { tag1: "value1" } },
    });
    expect(result.tags).toEqual({ tag1: "value1" });
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ tags: { tag1: "value1" } });
  });

  test("delete tolerates an empty 204 response", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    const result = await client.loadBalancers.delete(BASE);
    expect(result.status).toBe(204);
    expect(result.body).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("nested resources are reachable for every collection", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch });
    await client.backendAddressPools.list(BASE);
    await client.frontendIPConfigurations.list(BASE);
    await client.inboundNatRules.list(BASE);
    await client.loadBalancingRules.list(BASE);
    await client.networkInterfaces.list(BASE);
    await client.outboundRules.list(BASE);
    await client.probes.list(BASE);
    const suffixes = calls.map((call) => new URL(call.url).pathname.split("/lb")[1]);
    expect(suffixes).toEqual([
      "/backendAddressPools",
      "/frontendIPConfigurations",
      "/inboundNatRules",
      "/loadBalancingRules",
      "/networkInterfaces",
      "/outboundRules",
      "/probes",
    ]);
  });

  test("item operations target the named child resource", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "child" }));
    const client = new OrchidClient({ fetch });
    await client.backendAddressPools.get({ ...BASE, backendAddressPoolName: "be" });
    await client.frontendIPConfigurations.get({ ...BASE, frontendIPConfigurationName: "fe" });
    await client.inboundNatRules.get({ ...BASE, inboundNatRuleName: "nat" });
    await client.loadBalancingRules.get({ ...BASE, loadBalancingRuleName: "rule" });
    await client.outboundRules.get({ ...BASE, outboundRuleName: "out" });
    await client.probes.get({ ...BASE, probeName: "probe" });
    const paths = calls.map((call) => new URL(call.url).pathname);
    expect(paths[0]?.endsWith("/backendAddressPools/be")).toBe(true);
    expect(paths[1]?.endsWith("/frontendIPConfigurations/fe")).toBe(true);
    expect(paths[2]?.endsWith("/inboundNatRules/nat")).toBe(true);
    expect(paths[3]?.endsWith("/loadBalancingRules/rule")).toBe(true);
    expect(paths[4]?.endsWith("/outboundRules/out")).toBe(true);
    expect(paths[5]?.endsWith("/probes/probe")).toBe(true);
  });

  test("inbound nat rule create and delete use PUT and DELETE", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ name: "nat" }, 201) : new Response(null, { status: 200 })
    );
    const client = new OrchidClient({ fetch });
    await client.inboundNatRules.createOrUpdate({
      ...BASE,
      inboundNatRuleName: "nat",
      body: { properties: { frontendPort: 3389, protocol: "Tcp" } },
    });
    await client.inboundNatRules.delete({ ...BASE, inboundNatRuleName: "nat" });
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[1]?.method).toBe("DELETE");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      properties: { frontendPort: 3389, protocol: "Tcp" },
    });
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(LB_LIST)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.loadBalancers.listAll({ subscriptionId: "subid" })).resolves.toEqual(
      LB_LIST
    );
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError once 503 retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.probes.list(BASE).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry a non-retryable 4xx", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "missing" }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.probes.get({ ...BASE, probeName: "probe" })).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.loadBalancers.listAll({ subscriptionId: "subid" })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("rejects missing path parameters, traversal and unsupported protocols", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/probes")).toThrow("Unsupported protocol");
    expect(() => client.probes.get({ ...BASE, probeName: "" })).toThrow(
      "Missing required path parameter"
    );
    expect(() => client.probes.get({ ...BASE, probeName: "../secrets" })).toThrow(
      "Unsafe path parameter"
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
      client.loadBalancers.listAll({ subscriptionId: "subid", signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one strict-Zod tool per OpenAPI operation", () => {
    expect(MCP_TOOLS).toHaveLength(21);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(21);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("load_balancers_list_all handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(LB_LIST));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "load_balancers_list_all");
    if (!tool) {
      throw new Error("load_balancers_list_all tool missing");
    }
    const result = await tool.handler({ subscriptionId: "subid" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(LB_LIST));
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/subid/providers/Microsoft.Network/loadBalancers"
    );
  });

  test("validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("load_balancers_get", { subscriptionId: "subid" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("load_balancers_get", BASE);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("delete tool serialises the status envelope, unknown tools error", async () => {
    const { fetch, calls } = mockFetch(
      () => new Response(null, { status: 202, headers: { Location: "https://poll" } })
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("load_balancers_delete", BASE);
    expect(result.isError).toBeUndefined();
    const parsed = JSON.parse(result.content[0]?.text ?? "{}") as {
      status: number;
      headers: Record<string, string>;
    };
    expect(parsed.status).toBe(202);
    expect(parsed.headers.location).toBe("https://poll");
    expect(calls[0]?.method).toBe("DELETE");
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(21);
  });
});
