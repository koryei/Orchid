import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type Catalog,
  type FetchLike,
  type ReservationOrderResponse,
  type ReservationResponse,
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
    const body = typeof init?.body === "string" ? init.body : undefined;
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers, body });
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

const ORDER: ReservationOrderResponse = {
  etag: 7,
  id: "/providers/microsoft.capacity/reservationOrders/1f14354c-dc12-4c8d-8090-6f295a3a34aa",
  name: "1f14354c-dc12-4c8d-8090-6f295a3a34aa",
  properties: {
    billingPlan: "Monthly",
    displayName: "cabri",
    originalQuantity: 7,
    provisioningState: "Succeeded",
    term: "P1Y",
  },
  type: "Microsoft.Capacity/reservationOrders",
};

const RESERVATION: ReservationResponse = {
  etag: 2,
  id: "/providers/microsoft.capacity/reservationOrders/276e7ae4-84d0-4da6-ab4b-d6b94f3557da/reservations/6ef59113-3482-40da-8d79-787f823e34bc",
  location: "eastus",
  name: "276e7ae4-84d0-4da6-ab4b-d6b94f3557da/6ef59113-3482-40da-8d79-787f823e34bc",
  properties: { appliedScopeType: "Single", quantity: 3, reservedResourceType: "VirtualMachines" },
  sku: { name: "Standard_DS1_v2" },
  type: "Microsoft.Capacity/reservationOrders/reservations",
};

const CATALOG: readonly Catalog[] = [
  {
    billingPlans: { P1Y: ["Upfront", "Monthly"] },
    locations: ["eastus"],
    name: "Standard_D1",
    resourceType: "VirtualMachines",
    restrictions: [{ reasonCode: "NotAvailableForSubscription", type: "Term", values: ["P1Y"] }],
    skuProperties: [{ name: "Cores", value: "1" }],
    terms: ["P1Y", "P3Y"],
  },
];

const ORDER_ID = "276e7ae4-84d0-4da6-ab4b-d6b94f3557da";
const RESERVATION_ID = "6ef59113-3482-40da-8d79-787f823e34bc";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([
      "POST /providers/Microsoft.Capacity/calculatePrice",
      "GET /providers/Microsoft.Capacity/operations",
      "GET /providers/Microsoft.Capacity/reservationOrders",
      "GET /providers/Microsoft.Capacity/reservationOrders/{reservationOrderId}",
      "PUT /providers/Microsoft.Capacity/reservationOrders/{reservationOrderId}",
      "POST /providers/Microsoft.Capacity/reservationOrders/{reservationOrderId}/merge",
      "GET /providers/Microsoft.Capacity/reservationOrders/{reservationOrderId}/reservations",
      "GET /providers/Microsoft.Capacity/reservationOrders/{reservationOrderId}/reservations/{reservationId}",
      "PATCH /providers/Microsoft.Capacity/reservationOrders/{reservationOrderId}/reservations/{reservationId}",
      "POST /providers/Microsoft.Capacity/reservationOrders/{reservationOrderId}/reservations/{reservationId}/availableScopes",
      "GET /providers/Microsoft.Capacity/reservationOrders/{reservationOrderId}/reservations/{reservationId}/revisions",
      "POST /providers/Microsoft.Capacity/reservationOrders/{reservationOrderId}/split",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Capacity/appliedReservations",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Capacity/catalogs",
    ]);
    expect(SDK_ENDPOINTS).toHaveLength(14);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("operationList hits the operations path with api-version", async () => {
    const payload = { value: [{ name: "Microsoft.Capacity/register/action" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.operationList();
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.Capacity/operations");
    expect(url.searchParams.get("api-version")).toBe("2019-04-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("reservationOrderGet interpolates and encodes path params plus $expand", async () => {
    const { fetch, calls } = mockFetch(() => json(ORDER));
    const client = createClient({ fetch });
    const result = await client.reservationOrderGet({ reservationOrderId: "order id", expand: "schedule" });
    expect(result).toEqual(ORDER);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/providers/Microsoft.Capacity/reservationOrders/order%20id");
    expect(url.searchParams.get("$expand")).toBe("schedule");
    expect(url.searchParams.get("api-version")).toBe("2019-04-01");
  });

  test("reservationOrderPurchase issues PUT with a JSON body and bearer token", async () => {
    const body = {
      location: "westus",
      properties: {
        billingScopeId: "/subscriptions/sub",
        quantity: 2,
        reservedResourceType: "VirtualMachines" as const,
        term: "P1Y" as const,
      },
      sku: { name: "Standard_D1" },
    };
    const { fetch, calls } = mockFetch(() => json(ORDER, 201));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.reservationOrderPurchase(body, { reservationOrderId: ORDER_ID });
    expect(result).toEqual(ORDER);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
  });

  test("reservationMerge posts the merge request and returns an array", async () => {
    const { fetch, calls } = mockFetch(() => json([RESERVATION]));
    const client = new OrchidClient({ fetch });
    const result = await client.reservationMerge(
      { properties: { sources: ["/providers/Microsoft.Capacity/reservationOrders/o/reservations/a"] } },
      { reservationOrderId: ORDER_ID }
    );
    expect(result).toHaveLength(1);
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/providers/Microsoft.Capacity/reservationOrders/${ORDER_ID}/merge`
    );
  });

  test("reservationUpdate patches the reservation path", async () => {
    const { fetch, calls } = mockFetch(() => json(RESERVATION));
    const client = new OrchidClient({ fetch });
    const result = await client.reservationUpdate(
      { properties: { appliedScopeType: "Shared" } },
      { reservationOrderId: ORDER_ID, reservationId: RESERVATION_ID }
    );
    expect(result).toEqual(RESERVATION);
    expect(calls[0]?.method).toBe("PATCH");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/providers/Microsoft.Capacity/reservationOrders/${ORDER_ID}/reservations/${RESERVATION_ID}`
    );
  });

  test("reservationAvailableScopes posts a string array body", async () => {
    const payload = { properties: { scopes: [{ scope: "/subscriptions/s", valid: true }] } };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.reservationAvailableScopes(["/subscriptions/s"], {
      reservationOrderId: ORDER_ID,
      reservationId: RESERVATION_ID,
    });
    expect(result).toEqual(payload);
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/availableScopes")).toBe(true);
    expect(JSON.parse(calls[0]?.body ?? "[]")).toEqual(["/subscriptions/s"]);
  });

  test("getCatalog forwards reservedResourceType and location", async () => {
    const { fetch, calls } = mockFetch(() => json(CATALOG));
    const client = new OrchidClient({ fetch });
    const result = await client.getCatalog({
      subscriptionId: "sub",
      reservedResourceType: "VirtualMachines",
      location: "eastus",
    });
    expect(result).toEqual(CATALOG);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/subscriptions/sub/providers/Microsoft.Capacity/catalogs");
    expect(url.searchParams.get("reservedResourceType")).toBe("VirtualMachines");
    expect(url.searchParams.get("location")).toBe("eastus");
  });

  test("getAppliedReservationList tolerates an empty 204 body", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(client.getAppliedReservationList({ subscriptionId: "sub" })).resolves.toBeUndefined();
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ error: { code: "UnauthenticatedRequestsThrottled" } }, 429, { "Retry-After": "0" })
        : json(ORDER)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.reservationOrderGet({ reservationOrderId: ORDER_ID })).resolves.toEqual(ORDER);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "ServerTimeout", message: "down" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.operationList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "ServerTimeout", message: "down" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "BadRequest" } }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.operationList()).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.operationList()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters", async () => {
    const client = new OrchidClient();
    await expect(client.reservationList({ reservationOrderId: "" })).rejects.toThrow(
      "Missing required path parameter"
    );
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nb" } });
    await expect(client.operationList()).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("buildUrl keeps the configured origin and drops empty query values", () => {
    const client = new OrchidClient({ baseUrl: "https://management.azure.com" });
    const url = client.buildUrl("/subscriptions/sub/providers/Microsoft.Capacity/catalogs", {
      "api-version": "2019-04-01",
      location: "",
      reservedResourceType: undefined,
    });
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.searchParams.has("location")).toBe(false);
    expect(url.searchParams.has("reservedResourceType")).toBe(false);
    expect(url.searchParams.get("api-version")).toBe("2019-04-01");
    const insecure = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => insecure.buildUrl("/providers/Microsoft.Capacity/operations")).toThrow("Unsupported protocol");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.operationList({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(14);
    expect(new Set(keys).size).toBe(14);
    expect(keys).toContain("POST /providers/Microsoft.Capacity/calculatePrice");
    expect(keys).toContain(
      "GET /providers/Microsoft.Capacity/reservationOrders/{reservationOrderId}/reservations/{reservationId}"
    );
    expect(keys).toContain("GET /subscriptions/{subscriptionId}/providers/Microsoft.Capacity/catalogs");
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("operation_list handler executes the SDK call", async () => {
    const payload = { value: [{ name: "Microsoft.Capacity/reservationorders/read" }] };
    const { fetch } = mockFetch(() => json(payload));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "operation_list");
    if (!tool) {
      throw new Error("operation_list tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(payload));
  });

  test("reservation_get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "InvalidAccessToken" } }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("reservation_get", { reservationOrderId: ORDER_ID });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("reservation_get", {
      reservationOrderId: ORDER_ID,
      reservationId: RESERVATION_ID,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("reservation_order_purchase serializes the SDK response and unknown tools error", async () => {
    const { fetch, calls } = mockFetch(() => json(ORDER));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const ok = await server.callTool("reservation_order_purchase", {
      purchaseRequest: { location: "westus", properties: { quantity: 1 } },
      reservationOrderId: ORDER_ID,
    });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(ORDER));
    expect(calls[0]?.method).toBe("PUT");
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(14);
  });

  test("reservation_available_scopes handler rejects a non-array body", async () => {
    const { fetch, calls } = mockFetch(() => json({ properties: { scopes: [] } }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "reservation_available_scopes");
    if (!tool) {
      throw new Error("reservation_available_scopes tool missing");
    }
    const invalid = await tool.handler({
      appliedScopes: "not-an-array",
      reservationOrderId: ORDER_ID,
      reservationId: RESERVATION_ID,
    });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const ok = await tool.handler({
      appliedScopes: ["/subscriptions/s"],
      reservationOrderId: ORDER_ID,
      reservationId: RESERVATION_ID,
    });
    expect(ok.isError).toBeUndefined();
    expect(calls).toHaveLength(1);
  });
});
