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
const TAP = "test-vtap";
const TAP_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkTaps/{tapName}";
const TAP_BASE = `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Network/virtualNetworkTaps`;

describe("SDK endpoint manifest", () => {
  test("covers all 6 OpenAPI operations", () => {
    expect(SDK_ENDPOINTS).toHaveLength(6);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.operationId.length).toBeGreaterThan(0);
      expect(["GET", "PUT", "PATCH", "DELETE"]).toContain(endpoint.method);
    }
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toContain(`PATCH ${TAP_TEMPLATE}`);
    expect(keys).toContain(`PUT ${TAP_TEMPLATE}`);
    expect(keys).toContain(
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/virtualNetworkTaps"
    );
  });
});

describe("OrchidClient", () => {
  test("listAll sends api-version and decodes the payload", async () => {
    const payload = { value: [{ id: "/subscriptions/subid/providers/Microsoft.Network/virtualNetworkTaps/t1" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    await expect(client.listAll()).resolves.toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`/subscriptions/${SUB}/providers/Microsoft.Network/virtualNetworkTaps`);
    expect(url.searchParams.get("api-version")).toBe("2019-04-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listByResourceGroup addresses the resource-group scope", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch, subscriptionId: SUB, resourceGroupName: RG });
    await expect(client.listByResourceGroup()).resolves.toEqual({ value: [] });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(TAP_BASE);
  });

  test("get and delete address the tap-scoped path", async () => {
    const tap = { name: TAP, properties: { destinationPort: 4789 } };
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json(tap) : new Response(null, { status: 204 })
    );
    const client = new OrchidClient({ fetch });
    await expect(client.get(TAP, { subscriptionId: SUB, resourceGroupName: RG })).resolves.toEqual(tap);
    await expect(client.delete(TAP, { subscriptionId: SUB, resourceGroupName: RG })).resolves.toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${TAP_BASE}/${TAP}`);
    expect(calls[1]?.method).toBe("DELETE");
  });

  test("createOrUpdate PUTs the JSON body and accepts 201", async () => {
    const body = { location: "centraluseuap", properties: { destinationPort: 4789 } };
    const { fetch, calls } = mockFetch(() => json({ ...body, name: TAP }, 201));
    const client = new OrchidClient({ fetch, subscriptionId: SUB, resourceGroupName: RG });
    const result = await client.createOrUpdate(TAP, body);
    expect(result.name).toBe(TAP);
    expect(calls[0]?.method).toBe("PUT");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${TAP_BASE}/${TAP}`);
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
  });

  test("updateTags PATCHes the tags object", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: TAP, tags: { tag1: "value1" } }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB, resourceGroupName: RG });
    const result = await client.updateTags(TAP, { tags: { tag1: "value1" } });
    expect(result.tags).toEqual({ tag1: "value1" });
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ tags: { tag1: "value1" } });
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ error: { code: "TooManyRequests" } }, 429, { "Retry-After": "0" })
        : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2, subscriptionId: SUB });
    await expect(client.listAll()).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unavailable" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1, subscriptionId: SUB });
    const error = await client.listAll().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "Unavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx and rejects malformed JSON", async () => {
    const unauthorized = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const client = new OrchidClient({ fetch: unauthorized.fetch, maxRetries: 3, subscriptionId: SUB });
    await expect(client.listAll()).rejects.toThrow("HTTP 401");
    expect(unauthorized.calls).toHaveLength(1);

    const malformed = mockFetch(() => new Response("{not-json", { status: 200 }));
    const broken = new OrchidClient({ fetch: malformed.fetch, maxRetries: 0, subscriptionId: SUB });
    await expect(broken.listAll()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects unsafe base urls, CRLF path params and missing subscription ids", () => {
    expect(() =>
      new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl(
        "/subscriptions/subid/providers/Microsoft.Network/virtualNetworkTaps"
      )
    ).toThrow("Unsupported protocol");
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    expect(() => client.listAll()).toThrow("subscriptionId");
    expect(() => client.get(TAP, { subscriptionId: SUB })).toThrow("resourceGroupName");
    expect(() => client.get("bad\r\nname", { subscriptionId: SUB, resourceGroupName: RG })).toThrow("CRLF");
    expect(() => client.get("../../secrets", { subscriptionId: SUB, resourceGroupName: RG })).toThrow("Unsafe path");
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

  test("get handler executes the SDK call", async () => {
    const tap = { name: TAP, properties: { destinationPort: 4789 } };
    const { fetch, calls } = mockFetch(() => json(tap));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "virtual_network_taps_get");
    if (!tool) {
      throw new Error("virtual_network_taps_get tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUB, resourceGroupName: RG, tapName: TAP });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(tap));
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${TAP_BASE}/${TAP}`);
  });

  test("create_or_update handler validates input and reports HTTP failures", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "BadRequest" } }, 400));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("virtual_network_taps_create_or_update", { tapName: TAP });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const failure = await server.callTool("virtual_network_taps_create_or_update", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      tapName: TAP,
      body: { location: "eastus" },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("delete handler returns ok for an empty 204 response", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("virtual_network_taps_delete", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      tapName: TAP,
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("ok");
  });

  test("unknown tools return an error result and listTools is complete", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
