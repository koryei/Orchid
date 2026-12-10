import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  fillPath,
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

const ORDER_ID = "276e7ae4-84d0-4da6-ab4b-d6b94f3557da";
const RES_ID = "6ef59113-3482-40da-8d79-787f823e34bc";
const SUB_ID = "23bc208b-083f-4901-ae85-4f98c0c3b4b6";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with unique keys", () => {
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(keys).toHaveLength(11);
    expect(new Set(keys).size).toBe(11);
    expect(keys).toContain("GET /providers/Microsoft.Capacity/operations");
    expect(keys).toContain(
      "PATCH /providers/Microsoft.Capacity/reservationOrders/{reservationOrderId}/reservations/{reservationId}"
    );
    expect(keys).toContain("POST /providers/Microsoft.Capacity/reservationOrders/{reservationOrderId}/split");
    expect(keys).toContain("GET /subscriptions/{subscriptionId}/providers/Microsoft.Capacity/catalogs");
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });

  test("fillPath substitutes and encodes placeholders, rejecting misses", () => {
    expect(fillPath("/a/{x}/b/{y}", { x: "1", y: "a b/c" })).toBe("/a/1/b/a%20b%2Fc");
    expect(() => fillPath("/a/{x}", {})).toThrow("Missing path parameter: x");
  });
});

describe("OrchidClient", () => {
  test("operationList hits the operations path with api-version and bearer auth", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: "op", origin: "user" }] }));
    const client = new OrchidClient({ fetch, token: "secret-token" });
    const result = await client.operationList();
    expect(result.value?.[0]?.name).toBe("op");
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/providers/Microsoft.Capacity/operations");
    expect(url.searchParams.get("api-version")).toBe("2017-11-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer secret-token");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("reservationOrderGet encodes the path id", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: ORDER_ID, name: ORDER_ID }));
    const client = createClient({ fetch });
    const order = await client.reservationOrderGet(ORDER_ID);
    expect(order.id).toBe(ORDER_ID);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`/providers/Microsoft.Capacity/reservationOrders/${ORDER_ID}`);
  });

  test("reservationMerge posts a JSON body and returns the merged array", async () => {
    const merged = [{ id: RES_ID, properties: { quantity: 3 } }];
    const { fetch, calls } = mockFetch(() => json(merged));
    const client = new OrchidClient({ fetch });
    const result = await client.reservationMerge(ORDER_ID, { properties: { sources: ["/a", "/b"] } });
    expect(result).toEqual(merged);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ properties: { sources: ["/a", "/b"] } });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`/providers/Microsoft.Capacity/reservationOrders/${ORDER_ID}/merge`);
  });

  test("reservationUpdate sends a PATCH with applied scopes", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: RES_ID }));
    const client = new OrchidClient({ fetch });
    await client.reservationUpdate(ORDER_ID, RES_ID, { properties: { appliedScopeType: "Shared" } });
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ properties: { appliedScopeType: "Shared" } });
  });

  test("reservationSplit and reservationListRevisions reach their nested paths", async () => {
    const { fetch, calls } = mockFetch(() => json([{ id: RES_ID }]));
    const client = new OrchidClient({ fetch });
    await client.reservationSplit(ORDER_ID, { properties: { quantities: [1, 2], reservationId: RES_ID } });
    await client.reservationListRevisions(ORDER_ID, RES_ID);
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/split")).toBe(true);
    expect(new URL(calls[1]?.url ?? "").pathname.endsWith(`/reservations/${RES_ID}/revisions`)).toBe(true);
  });

  test("per-call apiVersion override wins over the client default", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const client = new OrchidClient({ fetch, apiVersion: "2017-11-01" });
    await client.catalog(SUB_ID, { apiVersion: "2020-01-01", query: { reserved: true } });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("api-version")).toBe("2020-01-01");
    expect(url.searchParams.get("reserved")).toBe("true");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.reservationOrderList()).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "down" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.appliedReservationList(SUB_ID).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { message: "down" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "AuthorizationFailed" } }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.reservationGet(ORDER_ID, RES_ID)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.reservationList(ORDER_ID)).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.operationList({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and CRLF header injection", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/providers/Microsoft.Capacity/operations")).toThrow("Unsupported protocol");
    const { fetch } = mockFetch(() => json({}));
    const injected = new OrchidClient({ fetch, headers: { "X-Trace": "a\r\nX-Evil: 1" } });
    await expect(injected.operationList()).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(11);
    expect(new Set(keys).size).toBe(11);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("operation_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [{ name: "Microsoft.Capacity/read" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "operation_list");
    if (!tool) {
      throw new Error("operation_list tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"value":[{"name":"Microsoft.Capacity/read"}]}');
  });

  test("reservation_split handler validates input and posts quantities", async () => {
    const { fetch, calls } = mockFetch(() => json([{ id: RES_ID }]));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("reservation_split", {
      reservationOrderId: ORDER_ID,
      reservationId: RES_ID,
      quantities: [1],
    });
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool("reservation_split", {
      reservationOrderId: ORDER_ID,
      reservationId: RES_ID,
      quantities: [1, 2],
    });
    expect(ok.isError).toBeUndefined();
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      properties: { quantities: [1, 2], reservationId: RES_ID },
    });
  });

  test("reservation_update handler reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "Forbidden" } }, 403));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const failure = await server.callTool("reservation_update", {
      reservationOrderId: ORDER_ID,
      reservationId: RES_ID,
      appliedScopeType: "Shared",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("merge handler forwards sources and unknown tools return an error result", async () => {
    const { fetch, calls } = mockFetch(() => json([{ id: RES_ID }]));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const merged = await server.callTool("reservation_merge", {
      reservationOrderId: ORDER_ID,
      sources: ["/a", "/b"],
    });
    expect(merged.isError).toBeUndefined();
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ properties: { sources: ["/a", "/b"] } });
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(11);
  });
});
