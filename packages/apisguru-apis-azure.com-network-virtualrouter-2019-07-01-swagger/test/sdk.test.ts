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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(keys).toHaveLength(11);
    expect(new Set(keys).size).toBe(11);
    expect(keys).toContain("GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/virtualRouters");
    expect(keys).toContain(
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualRouters/{virtualRouterName}/peerings/{peeringName}"
    );
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("virtualRoutersList expands path params and sends api-version", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: "vr1" }] }));
    const client = new OrchidClient({ fetch });
    const result = await client.virtualRoutersList({ subscriptionId: "sub id" });
    expect(result.value).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/subscriptions/sub%20id/providers/Microsoft.Network/virtualRouters");
    expect(url.searchParams.get("api-version")).toBe("2019-07-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("virtualRoutersGet forwards $expand and the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "vr1", properties: { virtualRouterAsn: 10000 } }));
    const client = createClient({ fetch, accessToken: "token-123" });
    const router = await client.virtualRoutersGet({
      subscriptionId: "sub",
      resourceGroupName: "rg1",
      virtualRouterName: "vr1",
      expand: "peerings",
    });
    expect(router.properties?.virtualRouterAsn).toBe(10000);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub/resourceGroups/rg1/providers/Microsoft.Network/virtualRouters/vr1"
    );
    expect(url.searchParams.get("$expand")).toBe("peerings");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("virtualRoutersUpdate sends a PATCH body with JSON content type", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "vr1", tags: { key2: "value2" } }));
    const client = new OrchidClient({ fetch });
    const updated = await client.virtualRoutersUpdate({
      subscriptionId: "sub",
      resourceGroupName: "rg1",
      virtualRouterName: "vr1",
      body: { tags: { key2: "value2" } },
    });
    expect(updated.tags).toEqual({ key2: "value2" });
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ tags: { key2: "value2" } });
  });

  test("virtualRoutersCreateOrUpdate performs a PUT with the router payload", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "vr1", location: "West US" }, 201));
    const client = new OrchidClient({ fetch });
    const created = await client.virtualRoutersCreateOrUpdate({
      subscriptionId: "sub",
      resourceGroupName: "rg1",
      virtualRouterName: "vr1",
      body: { location: "West US", properties: { virtualRouterAsn: 10000 } },
    });
    expect(created.location).toBe("West US");
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      location: "West US",
      properties: { virtualRouterAsn: 10000 },
    });
  });

  test("virtualRouterPeeringsList returns the peering list", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: "peering1" }] }));
    const client = new OrchidClient({ fetch });
    const result = await client.virtualRouterPeeringsList({
      subscriptionId: "sub",
      resourceGroupName: "rg1",
      virtualRouterName: "vr1",
    });
    expect(result.value?.[0]?.name).toBe("peering1");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/resourceGroups/rg1/providers/Microsoft.Network/virtualRouters/vr1/peerings"
    );
  });

  test("virtualRouterPeeringsDelete resolves for 204 without a body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(
      client.virtualRouterPeeringsDelete({
        subscriptionId: "sub",
        resourceGroupName: "rg1",
        virtualRouterName: "vr1",
        peeringName: "peering1",
      })
    ).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("virtualRouterPeeringsGet and CreateOrUpdate hit the peering path", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "peering1", properties: { peerAsn: 20000 } }));
    const client = new OrchidClient({ fetch });
    const got = await client.virtualRouterPeeringsGet({
      subscriptionId: "sub",
      resourceGroupName: "rg1",
      virtualRouterName: "vr1",
      peeringName: "peering1",
    });
    expect(got.properties?.peerAsn).toBe(20000);
    const put = await client.virtualRouterPeeringsCreateOrUpdate({
      subscriptionId: "sub",
      resourceGroupName: "rg1",
      virtualRouterName: "vr1",
      peeringName: "peering1",
      body: { properties: { peerAsn: 20000, peerIp: "192.168.1.6" } },
    });
    expect(put.name).toBe("peering1");
    expect(calls.map((c) => c.method)).toEqual(["GET", "PUT"]);
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({
      properties: { peerAsn: 20000, peerIp: "192.168.1.6" },
    });
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.virtualRoutersList({ subscriptionId: "sub" })).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.virtualRoutersList({ subscriptionId: "sub" }).catch((err: unknown) => err);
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
    await expect(client.virtualRoutersList({ subscriptionId: "sub" })).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.virtualRoutersList({ subscriptionId: "sub" })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.virtualRoutersList({ subscriptionId: "sub", signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects non-http base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/virtualRouters")).toThrow("Unsupported protocol");
  });

  test("expandPath throws for a missing path parameter", () => {
    const client = new OrchidClient();
    expect(() => client.expandPath("/subscriptions/{subscriptionId}", {})).toThrow(
      "Missing path parameter: subscriptionId"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(11);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("virtual_routers_list handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: "vr1" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "virtual_routers_list");
    if (!tool) {
      throw new Error("virtual_routers_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: "sub" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ value: [{ name: "vr1" }] });
    expect(calls).toHaveLength(1);
  });

  test("virtual_routers_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "not found" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("virtual_routers_get", { subscriptionId: "sub" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("virtual_routers_get", {
      subscriptionId: "sub",
      resourceGroupName: "rg1",
      virtualRouterName: "vr1",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("peering create_or_update handler forwards the body", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "peering1", properties: { peerAsn: 20000 } }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("virtual_router_peerings_create_or_update", {
      subscriptionId: "sub",
      resourceGroupName: "rg1",
      virtualRouterName: "vr1",
      peeringName: "peering1",
      body: { properties: { peerAsn: 20000, peerIp: "192.168.1.5" } },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      properties: { peerAsn: 20000, peerIp: "192.168.1.5" },
    });
  });

  test("every tool is reachable through callTool", async () => {
    const { fetch } = mockFetch(() => json({ value: [] }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const router = { subscriptionId: "sub", resourceGroupName: "rg1", virtualRouterName: "vr1" };
    const peering = { ...router, peeringName: "peering1" };
    const inputs: Record<string, unknown> = {
      virtual_routers_list: { subscriptionId: "sub" },
      virtual_routers_list_by_resource_group: { subscriptionId: "sub", resourceGroupName: "rg1" },
      virtual_routers_delete: router,
      virtual_routers_get: { ...router, expand: "peerings" },
      virtual_routers_update: { ...router, body: { tags: { key1: "value1" } } },
      virtual_routers_create_or_update: { ...router, body: { location: "West US" } },
      virtual_router_peerings_list: router,
      virtual_router_peerings_delete: peering,
      virtual_router_peerings_get: peering,
      virtual_router_peerings_update: { ...peering, body: { properties: { peerAsn: 20000 } } },
      virtual_router_peerings_create_or_update: {
        ...peering,
        body: { properties: { peerIp: "192.168.1.5" } },
      },
    };
    expect(Object.keys(inputs)).toHaveLength(MCP_TOOLS.length);
    for (const tool of MCP_TOOLS) {
      const result = await server.callTool(tool.name, inputs[tool.name]);
      expect(result.isError).toBeUndefined();
    }
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(11);
  });
});
