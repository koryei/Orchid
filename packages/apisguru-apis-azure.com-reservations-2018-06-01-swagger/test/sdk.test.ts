import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import {
  APPLIED_RESERVATIONS,
  CATALOG,
  LOCATION,
  OPERATION_LIST,
  ORDER,
  ORDER_ID,
  ORDER_LIST,
  ORDER_PATH,
  RESERVATION,
  RESERVATION_ID,
  RESERVATION_LIST,
  RESERVATION_PATH,
  RESOURCE_TYPE,
  SUB_ID,
} from "./fixtures";

interface Recorded {
  url: URL;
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
      url,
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

const ORDER_PARAMS = { reservationOrderId: ORDER_ID } as const;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toEqual([
      "GET /providers/Microsoft.Capacity/operations",
      "GET /providers/Microsoft.Capacity/reservationOrders",
      "GET /providers/Microsoft.Capacity/reservationOrders/{reservationOrderId}",
      "POST /providers/Microsoft.Capacity/reservationOrders/{reservationOrderId}/merge",
      "GET /providers/Microsoft.Capacity/reservationOrders/{reservationOrderId}/reservations",
      "GET /providers/Microsoft.Capacity/reservationOrders/{reservationOrderId}/reservations/{reservationId}",
      "PATCH /providers/Microsoft.Capacity/reservationOrders/{reservationOrderId}/reservations/{reservationId}",
      "GET /providers/Microsoft.Capacity/reservationOrders/{reservationOrderId}/reservations/{reservationId}/revisions",
      "POST /providers/Microsoft.Capacity/reservationOrders/{reservationOrderId}/split",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Capacity/appliedReservations",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Capacity/catalogs",
    ]);
    expect(new Set(SDK_ENDPOINTS.map((entry) => entry.operationId)).size).toBe(11);
  });
});

describe("OrchidClient", () => {
  test("listOperations sends api-version and bearer auth to the provider path", async () => {
    const { fetch, calls } = mockFetch(() => json(OPERATION_LIST));
    const client = new OrchidClient({ fetch, accessToken: "token-123" });
    const result = await client.listOperations();
    expect(result).toEqual(OPERATION_LIST);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.pathname).toBe("/providers/Microsoft.Capacity/operations");
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2018-06-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("listReservationOrders and getReservationOrder hit the order paths", async () => {
    const { fetch, calls } = mockFetch((url) => json(url.pathname === ORDER_PATH ? ORDER : ORDER_LIST));
    const client = new OrchidClient({ fetch });
    const orders = await client.listReservationOrders();
    expect(orders.value?.[0]?.name).toBe(ORDER_ID);
    const order = await client.getReservationOrder(ORDER_PARAMS);
    expect(order.properties?.term).toBe("P1Y");
    expect(calls.map((call) => call.url.pathname)).toEqual([
      "/providers/Microsoft.Capacity/reservationOrders",
      ORDER_PATH,
    ]);
  });

  test("getReservation interpolates order and reservation ids", async () => {
    const { fetch, calls } = mockFetch(() => json(RESERVATION));
    const client = new OrchidClient({ fetch });
    const result = await client.getReservation({ reservationOrderId: ORDER_ID, reservationId: RESERVATION_ID });
    expect(result.sku).toEqual({ name: "Standard_DS1_v2" });
    expect(calls[0]?.url.pathname).toBe(RESERVATION_PATH);
    expect(calls[0]?.method).toBe("GET");
  });

  test("listReservations and listReservationRevisions read the nested collections", async () => {
    const { fetch, calls } = mockFetch(() => json(RESERVATION_LIST));
    const client = new OrchidClient({ fetch });
    await client.listReservations(ORDER_PARAMS);
    await client.listReservationRevisions({ reservationOrderId: ORDER_ID, reservationId: RESERVATION_ID });
    expect(calls.map((call) => call.url.pathname)).toEqual([
      `${ORDER_PATH}/reservations`,
      `${RESERVATION_PATH}/revisions`,
    ]);
  });

  test("mergeReservations and splitReservation POST JSON bodies", async () => {
    const { fetch, calls } = mockFetch(() => json([RESERVATION]));
    const client = new OrchidClient({ fetch });
    const merged = await client.mergeReservations(ORDER_PARAMS, {
      properties: { sources: [RESERVATION_PATH] },
    });
    expect(merged).toHaveLength(1);
    const split = await client.splitReservation(ORDER_PARAMS, {
      properties: { quantities: [1, 2], reservationId: RESERVATION_PATH },
    });
    expect(split[0]?.etag).toBe(2);
    expect(calls.map((call) => `${call.method} ${call.url.pathname}`)).toEqual([
      `POST ${ORDER_PATH}/merge`,
      `POST ${ORDER_PATH}/split`,
    ]);
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({
      properties: { quantities: [1, 2], reservationId: RESERVATION_PATH },
    });
  });

  test("updateReservation patches applied scopes and tolerates 202", async () => {
    const { fetch, calls } = mockFetch(() => json(RESERVATION, 202));
    const client = new OrchidClient({ fetch });
    const updated = await client.updateReservation(
      { reservationOrderId: ORDER_ID, reservationId: RESERVATION_ID },
      { properties: { appliedScopeType: "Shared" } }
    );
    expect(updated.properties?.appliedScopeType).toBe("Single");
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ properties: { appliedScopeType: "Shared" } });
  });

  test("subscription-scoped calls substitute the subscription id", async () => {
    const { fetch, calls } = mockFetch((url) =>
      json(url.pathname.endsWith("/catalogs") ? CATALOG : APPLIED_RESERVATIONS)
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const applied = await client.getAppliedReservationList();
    expect(applied.properties?.reservationOrderIds?.value).toHaveLength(1);
    const catalog = await client.getCatalog({ reservedResourceType: RESOURCE_TYPE, location: LOCATION });
    expect(catalog[0]?.terms).toEqual(["P1Y", "P3Y"]);
    expect(calls[0]?.url.pathname).toBe(`/subscriptions/${SUB_ID}/providers/Microsoft.Capacity/appliedReservations`);
    expect(calls[1]?.url.pathname).toBe(`/subscriptions/${SUB_ID}/providers/Microsoft.Capacity/catalogs`);
    expect(calls[1]?.url.searchParams.get("reservedResourceType")).toBe(RESOURCE_TYPE);
    expect(calls[1]?.url.searchParams.get("location")).toBe(LOCATION);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "429" }, 429, { "Retry-After": "0" }) : json(ORDER)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getReservationOrder(ORDER_PARAMS)).resolves.toEqual(ORDER);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "busy" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listReservationOrders().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { message: "busy" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 404 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "NotFound" } }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getReservationOrder(ORDER_PARAMS)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listOperations()).rejects.toThrow("Malformed JSON response");
  });

  test("blocks path traversal, missing parameters and non-http base URLs", () => {
    const client = new OrchidClient({ subscriptionId: SUB_ID });
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "../other" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "a/b" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "" })).toThrow(
      "Missing required path parameter"
    );
    const ftpClient = new OrchidClient({ baseUrl: "ftp://example.test", subscriptionId: SUB_ID });
    expect(() => ftpClient.buildUrl("/operations")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json(OPERATION_LIST));
    const client = new OrchidClient({ fetch, headers: { "X-Trace": "a\r\nInjected: 1" } });
    await expect(client.listOperations()).rejects.toThrow("Invalid CRLF sequence");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listOperations({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("resolves a lazily refreshed token once per request", async () => {
    const { fetch, calls } = mockFetch(() => json(ORDER));
    let refreshes = 0;
    const client = createClient({
      fetch,
      accessToken: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    await client.getReservationOrder(ORDER_PARAMS);
    expect(refreshes).toBe(1);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
    expect(new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).size).toBe(SDK_ENDPOINTS.length);
  });

  test("operation_list handler executes the SDK call and returns JSON text", async () => {
    const { fetch } = mockFetch(() => json(OPERATION_LIST));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "operation_list");
    if (!tool) {
      throw new Error("operation_list tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(OPERATION_LIST));
  });

  test("reservation_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "NotFound" } }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("reservation_get", { reservationOrderId: ORDER_ID, reservationId: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("reservation_get", {
      reservationOrderId: ORDER_ID,
      reservationId: RESERVATION_ID,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("merge, split, update and revisions tools dispatch to the right endpoints", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/revisions") ? json(RESERVATION_LIST) : json(RESERVATION)
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const base = { reservationOrderId: ORDER_ID, reservationId: RESERVATION_ID };
    const merged = await server.callTool("reservation_merge", {
      reservationOrderId: ORDER_ID,
      properties: { sources: [RESERVATION_PATH] },
    });
    expect(merged.isError).toBeUndefined();
    await server.callTool("reservation_split", {
      reservationOrderId: ORDER_ID,
      properties: { quantities: [1, 2], reservationId: RESERVATION_PATH },
    });
    await server.callTool("reservation_update", { ...base, properties: { appliedScopeType: "Shared" } });
    await server.callTool("reservation_list_revisions", base);
    expect(calls.map((call) => `${call.method} ${call.url.pathname}`)).toEqual([
      `POST ${ORDER_PATH}/merge`,
      `POST ${ORDER_PATH}/split`,
      `PATCH ${RESERVATION_PATH}`,
      `GET ${RESERVATION_PATH}/revisions`,
    ]);
  });

  test("reservation_order_list and reservation_list handlers round-trip the SDK", async () => {
    const { fetch, calls } = mockFetch((url) => json(url.pathname.endsWith("/reservations") ? RESERVATION_LIST : ORDER_LIST));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const orders = await server.callTool("reservation_order_list", {});
    expect(orders.isError).toBeUndefined();
    const reservations = await server.callTool("reservation_list", { reservationOrderId: ORDER_ID });
    expect(reservations.isError).toBeUndefined();
    expect(calls.map((call) => call.url.pathname)).toEqual([
      "/providers/Microsoft.Capacity/reservationOrders",
      `${ORDER_PATH}/reservations`,
    ]);
  });

  test("applied reservations and catalog tools use the subscription id from input", async () => {
    const { fetch, calls } = mockFetch((url) =>
      json(url.pathname.endsWith("/catalogs") ? CATALOG : APPLIED_RESERVATIONS)
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const applied = await server.callTool("get_applied_reservation_list", { subscriptionId: SUB_ID });
    expect(applied.isError).toBeUndefined();
    const catalog = await server.callTool("get_catalog", {
      subscriptionId: SUB_ID,
      reservedResourceType: RESOURCE_TYPE,
    });
    expect(catalog.isError).toBeUndefined();
    expect(calls.map((call) => call.url.pathname)).toEqual([
      `/subscriptions/${SUB_ID}/providers/Microsoft.Capacity/appliedReservations`,
      `/subscriptions/${SUB_ID}/providers/Microsoft.Capacity/catalogs`,
    ]);
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
