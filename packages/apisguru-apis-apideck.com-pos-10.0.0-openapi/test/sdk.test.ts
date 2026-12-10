import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS).toHaveLength(46);
    expect(SDK_ENDPOINTS).toContainEqual({
      method: "GET",
      path: "/pos/items",
      operationId: "itemsAll",
    });
    expect(SDK_ENDPOINTS).toContainEqual({
      method: "DELETE",
      path: "/pos/modifiers/{id}",
      operationId: "modifiersDelete",
    });
    expect(SDK_ENDPOINTS).toContainEqual({
      method: "POST",
      path: "/pos/orders/{id}/pay",
      operationId: "ordersPay",
    });
    expect(new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).size).toBe(46);
  });
});

describe("OrchidClient", () => {
  test("items.all sends paging, projection and auth headers", async () => {
    const { fetch, calls } = mockFetch(() => json({ status_code: 200, data: [] }));
    const client = new OrchidClient({
      fetch,
      apiKey: "key-123",
      appId: "app-1",
      consumerId: "consumer-1",
      serviceId: "clover",
    });
    const result = await client.items.all({ limit: 5, cursor: "abc", fields: "id,name", raw: true });
    expect(result.status_code).toBe(200);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://unify.apideck.com");
    expect(url.pathname).toBe("/pos/items");
    expect(url.searchParams.get("limit")).toBe("5");
    expect(url.searchParams.get("cursor")).toBe("abc");
    expect(url.searchParams.get("fields")).toBe("id,name");
    expect(url.searchParams.get("raw")).toBe("true");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer key-123");
    expect(calls[0]?.headers.get("x-apideck-app-id")).toBe("app-1");
    expect(calls[0]?.headers.get("x-apideck-consumer-id")).toBe("consumer-1");
    expect(calls[0]?.headers.get("x-apideck-service-id")).toBe("clover");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("orders.all forwards the location filter", async () => {
    const { fetch, calls } = mockFetch(() => json({ data: [] }));
    const client = new OrchidClient({ fetch });
    await client.orders.all({ locationId: "12345" });
    expect(new URL(calls[0]?.url ?? "").searchParams.get("location_id")).toBe("12345");
  });

  test("one interpolates and encodes path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ data: { id: "x" } }));
    const client = createClient({ fetch, baseUrl: "https://example.test/" });
    const found = await client.locations.one({ id: "loc/1" });
    expect(found.data).toEqual({ id: "x" });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/pos/locations/loc%2F1");
  });

  test("modifiers one and delete forward the modifier group filter", async () => {
    const { fetch, calls } = mockFetch(() => json({ data: {} }));
    const client = new OrchidClient({ fetch });
    await client.modifiers.one({ id: "m1", modifierGroupId: "g1" });
    await client.modifiers.delete({ id: "m1", modifierGroupId: "g1" });
    expect(new URL(calls[0]?.url ?? "").searchParams.get("filter[modifier_group_id]")).toBe("g1");
    expect(calls[1]?.method).toBe("DELETE");
    expect(new URL(calls[1]?.url ?? "").searchParams.get("filter[modifier_group_id]")).toBe("g1");
  });

  test("add / update / delete use the right verbs and JSON bodies", async () => {
    const { fetch, calls } = mockFetch(() => json({ status_code: 201, data: { id: "1" } }));
    const client = new OrchidClient({ fetch });
    await client.tenders.add({ body: { label: "Cash" } });
    await client.tenders.update({ id: "t1", body: { label: "Card" } });
    await client.tenders.delete({ id: "t1" });
    expect(calls.map((c) => `${c.method} ${new URL(c.url).pathname}`)).toEqual([
      "POST /pos/tenders",
      "PATCH /pos/tenders/t1",
      "DELETE /pos/tenders/t1",
    ]);
    expect(calls[0]?.body).toBe(JSON.stringify({ label: "Cash" }));
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[1]?.body).toBe(JSON.stringify({ label: "Card" }));
    expect(calls[2]?.body).toBeUndefined();
  });

  test("payOrder posts to the nested pay path", async () => {
    const { fetch, calls } = mockFetch(() => json({ status_code: 201, data: { id: "o1" } }));
    const client = new OrchidClient({ fetch });
    await client.payOrder({ id: "o1", body: { tenders: [] }, raw: false });
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/pos/orders/o1/pay");
    expect(calls[0]?.body).toBe(JSON.stringify({ tenders: [] }));
  });

  test("retries 429 honouring Retry-After, then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ data: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.merchants.all()).resolves.toEqual({ data: [] });
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError once retries on 503 are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.payments.one({ id: "p1" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx errors and rejects malformed JSON", async () => {
    const unauthorized = mockFetch(() => json({ message: "bad key" }, 401));
    const client = new OrchidClient({ fetch: unauthorized.fetch, maxRetries: 3 });
    await expect(client.orderTypes.all()).rejects.toThrow("HTTP 401");
    expect(unauthorized.calls).toHaveLength(1);

    const malformed = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client2 = new OrchidClient({ fetch: malformed.fetch, maxRetries: 0 });
    await expect(client2.modifierGroups.all()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects non-HTTP base URLs, keeps same-origin and blocks CRLF headers", async () => {
    const client = new OrchidClient();
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/x")).toThrow(
      "Unsupported protocol"
    );
    expect(client.buildUrl("//evil.test/x").origin).toBe("https://unify.apideck.com");
    expect(client.buildUrl("/pos/items").toString()).toBe("https://unify.apideck.com/pos/items");
    const { fetch } = mockFetch(() => json({}));
    const injected = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nb" } });
    await expect(injected.items.all()).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one strict-Zod tool per OpenAPI operation", () => {
    expect(MCP_TOOLS).toHaveLength(46);
    const keys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    expect(keys.size).toBe(46);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
    const ids = new Set(MCP_TOOLS.map((tool) => tool.operationId));
    for (const endpoint of SDK_ENDPOINTS) {
      expect(ids.has(endpoint.operationId)).toBe(true);
    }
  });

  test("orders_one handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ data: { id: "o1" } }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "orders_one");
    if (!tool) {
      throw new Error("orders_one tool missing");
    }
    const result = await tool.handler({ id: "o1" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ data: { id: "o1" } }));
  });

  test("handlers validate input and report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad key" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("orders_all", { limit: 0 });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("payments_one", { id: "p1" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result while listTools covers all tools", async () => {
    const { fetch } = mockFetch(() => json({ data: [] }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(46);
    expect(server.name).toBe("apisguru-apis-apideck.com-pos-10.0.0-openapi");
    expect(server.version).toBe("10.0.0");
  });
});
