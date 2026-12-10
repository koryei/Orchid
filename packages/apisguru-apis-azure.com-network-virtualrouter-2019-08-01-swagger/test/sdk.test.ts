import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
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

const SUB = "00000000-0000-0000-0000-000000000000";
const RG = "rg1";
const ROUTER = "virtualRouter";
const PEERING = "peering1";
const ROUTER_BASE = `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Network/virtualRouters`;
const ROUTER_TPL =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualRouters/{virtualRouterName}";
const PEERING_TPL = `${ROUTER_TPL}/peerings/{peeringName}`;

describe("SDK endpoint manifest", () => {
  test("covers all 11 OpenAPI operations", () => {
    expect(SDK_ENDPOINTS).toHaveLength(11);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.operationId.length).toBeGreaterThan(0);
      expect(["GET", "PUT", "PATCH", "DELETE"]).toContain(endpoint.method);
    }
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toContain(`PATCH ${ROUTER_TPL}`);
    expect(keys).toContain(`DELETE ${PEERING_TPL}`);
    expect(keys).toContain("GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/virtualRouters");
  });
});

describe("OrchidClient", () => {
  test("listVirtualRouters sends api-version and decodes the payload", async () => {
    const payload = { value: [{ name: ROUTER, location: "West US" }], nextLink: "https://next" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    await expect(client.listVirtualRouters()).resolves.toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`/subscriptions/${SUB}/providers/Microsoft.Network/virtualRouters`);
    expect(url.searchParams.get("api-version")).toBe("2019-08-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listVirtualRoutersByResourceGroup scopes the path to the resource group", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch, subscriptionId: SUB });
    await client.listVirtualRoutersByResourceGroup(RG);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(ROUTER_BASE);
  });

  test("getVirtualRouter forwards $expand and encodes path segments", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: ROUTER }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    const result = await client.getVirtualRouter({
      resourceGroupName: RG,
      virtualRouterName: ROUTER,
      expand: "peerings",
    });
    expect(result.name).toBe(ROUTER);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`${ROUTER_BASE}/${ROUTER}`);
    expect(url.searchParams.get("$expand")).toBe("peerings");
  });

  test("createOrUpdateVirtualRouter PUTs the JSON body", async () => {
    const body = { location: "West US", properties: { virtualRouterAsn: 10000 } };
    const { fetch, calls } = mockFetch(() => json({ ...body, name: ROUTER }, 201));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    const result = await client.createOrUpdateVirtualRouter(RG, ROUTER, body);
    expect(result.name).toBe(ROUTER);
    expect(calls[0]?.method).toBe("PUT");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${ROUTER_BASE}/${ROUTER}`);
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
  });

  test("updateVirtualRouter PATCHes tags", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: ROUTER, tags: { key2: "value2" } }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    const result = await client.updateVirtualRouter(RG, ROUTER, { tags: { key2: "value2" } });
    expect(result.tags).toEqual({ key2: "value2" });
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ tags: { key2: "value2" } });
  });

  test("peering helpers address the nested peering path", async () => {
    const { fetch, calls } = mockFetch((url, _init, call) =>
      url.pathname.endsWith(`/peerings/${PEERING}`) && call === 1
        ? json({ name: PEERING, properties: { peerAsn: 20000, peerIp: "192.168.1.5" } })
        : new Response(null, { status: 204 })
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    const created = await client.createOrUpdatePeering(RG, ROUTER, PEERING, { properties: { peerAsn: 20000 } });
    expect(created.name).toBe(PEERING);
    await client.deletePeering(RG, ROUTER, PEERING);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${ROUTER_BASE}/${ROUTER}/peerings/${PEERING}`);
    expect(calls[1]?.method).toBe("DELETE");
  });

  test("listPeerings and getPeering hit the peering collection and item", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/peerings") ? json({ value: [{ name: PEERING }] }) : json({ name: PEERING })
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    await expect(client.listPeerings(RG, ROUTER)).resolves.toEqual({ value: [{ name: PEERING }] });
    await expect(client.getPeering(RG, ROUTER, PEERING)).resolves.toEqual({ name: PEERING });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${ROUTER_BASE}/${ROUTER}/peerings`);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(`${ROUTER_BASE}/${ROUTER}/peerings/${PEERING}`);
  });

  test("deleteVirtualRouter accepts 202 long-running responses", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    await expect(client.deleteVirtualRouter(RG, ROUTER)).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${ROUTER_BASE}/${ROUTER}`);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "TooManyRequests" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2, subscriptionId: SUB });
    await expect(client.listVirtualRouters()).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "Unavailable" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1, subscriptionId: SUB });
    const error = await client.listVirtualRouters().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "Unavailable" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx and rejects malformed JSON", async () => {
    const unauthorized = mockFetch(() => json({ code: "Unauthorized" }, 401));
    const client = new OrchidClient({ fetch: unauthorized.fetch, maxRetries: 3, subscriptionId: SUB });
    await expect(client.listVirtualRouters()).rejects.toThrow("HTTP 401");
    expect(unauthorized.calls).toHaveLength(1);

    const malformed = mockFetch(() => new Response("{not-json", { status: 200 }));
    const broken = new OrchidClient({ fetch: malformed.fetch, maxRetries: 0, subscriptionId: SUB });
    await expect(broken.listVirtualRouters()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects unsafe base urls, CRLF and missing subscription ids", () => {
    expect(() =>
      new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers/Microsoft.Network/virtualRouters")
    ).toThrow("Unsupported protocol");
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    expect(() => client.listVirtualRouters()).toThrow("subscriptionId");
    const safe = new OrchidClient({ fetch: mockFetch(() => json({})).fetch, subscriptionId: SUB });
    expect(() => safe.getVirtualRouter({ resourceGroupName: RG, virtualRouterName: "a\r\nb" })).toThrow("CRLF");
    expect(() => safe.getVirtualRouter({ resourceGroupName: RG, virtualRouterName: "../escape" })).toThrow(
      "Unsafe path parameter"
    );
  });
});

describe("MCP server", () => {
  test("exposes one strict tool per OpenAPI operation", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(keys).toContain(`${endpoint.method} ${endpoint.path}`);
    }
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("virtual_routers_get handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: ROUTER }));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: SUB }));
    const tool = tools.find((entry) => entry.name === "virtual_routers_get");
    if (!tool) {
      throw new Error("virtual_routers_get tool missing");
    }
    const result = await tool.handler({ resourceGroupName: RG, virtualRouterName: ROUTER });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ name: ROUTER }));
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${ROUTER_BASE}/${ROUTER}`);
  });

  test("virtual_router_peerings_create_or_update validates input and reports HTTP failures", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "BadRequest" }, 400));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB }));
    const invalid = await server.callTool("virtual_router_peerings_create_or_update", { resourceGroupName: RG });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const failure = await server.callTool("virtual_router_peerings_create_or_update", {
      resourceGroupName: RG,
      virtualRouterName: ROUTER,
      peeringName: PEERING,
      body: { properties: { peerAsn: 20000 } },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("delete handler tolerates empty bodies and unknown tools error", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB }));
    const deleted = await server.callTool("virtual_routers_delete", { resourceGroupName: RG, virtualRouterName: ROUTER });
    expect(deleted.isError).toBeUndefined();
    expect(deleted.content[0]?.text).toBe("ok");
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
