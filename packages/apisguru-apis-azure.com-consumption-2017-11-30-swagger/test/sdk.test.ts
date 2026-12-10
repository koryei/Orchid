import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type ReservationDetailsListResult,
  type UsageDetailsListResult,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers });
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

const OPERATIONS: unknown = {
  value: [
    {
      name: "Microsoft.Consumption/usageDetails/read",
      display: { provider: "Microsoft Consumption", resource: "usageDetails", operation: "read" },
    },
  ],
};

const RESERVATION_DETAILS: ReservationDetailsListResult = {
  value: [
    {
      id: "providers/Microsoft.Capacity/reservationOrders/order/reservations/res/providers/Microsoft.Consumption/reservationDetails/20171129",
      name: "order_res_20171129",
      properties: { reservedHours: 24, skuName: "Standard_D2_v2", usedHours: 24 },
      type: "Microsoft.Consumption/reservationDetails",
    },
  ],
};

const RESERVATION_SUMMARIES: unknown = {
  value: [
    {
      id: "providers/Microsoft.Capacity/reservationOrders/order/reservations/res/providers/Microsoft.Consumption/reservationSummaries/20171001",
      name: "order_res_20171001",
      properties: { avgUtilizationPercentage: 0, reservedHours: 0, usedHours: 0 },
      type: "Microsoft.Consumption/reservationsummaries",
    },
  ],
};

const USAGE_DETAILS: UsageDetailsListResult = {
  nextLink: "https://management.azure.com/next?$skiptoken=abc",
  value: [
    {
      id: "/subscriptions/subid/providers/Microsoft.Consumption/usageDetails/usageDetailsId1",
      name: "usageDetailsId1",
      properties: { billableQuantity: 0.00328, currency: "USD", pretaxCost: 0.67 },
      type: "Microsoft.Consumption/usageDetails",
    },
  ],
};

const ORDER_SCOPE = "providers/Microsoft.Capacity/reservationorders/87f3c981";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([
      "GET /providers/Microsoft.Consumption/operations",
      "GET /{scope}/providers/Microsoft.Consumption/reservationDetails",
      "GET /{scope}/providers/Microsoft.Consumption/reservationSummaries",
      "GET /{scope}/providers/Microsoft.Consumption/usageDetails",
    ]);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("operationsList hits the operations path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(OPERATIONS));
    const client = new OrchidClient({ fetch });
    const result = await client.operationsList();
    expect(result).toEqual(OPERATIONS as never);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.Consumption/operations");
    expect(url.searchParams.get("api-version")).toBe("2017-11-30");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("reservationsDetailsList interpolates the scope and sends $filter", async () => {
    const { fetch, calls } = mockFetch(() => json(RESERVATION_DETAILS));
    const client = createClient({ fetch });
    const filter = "properties/UsageDate ge 2017-10-01 AND properties/UsageDate le 2017-12-05";
    const result = await client.reservationsDetailsList({ scope: ORDER_SCOPE, filter });
    expect(result).toEqual(RESERVATION_DETAILS);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/${ORDER_SCOPE}/providers/Microsoft.Consumption/reservationDetails`
    );
    expect(url.searchParams.get("$filter")).toBe(filter);
    expect(url.searchParams.get("api-version")).toBe("2017-11-30");
  });

  test("scope segments are encoded while separators are preserved", async () => {
    const { fetch, calls } = mockFetch(() => json(RESERVATION_DETAILS));
    const client = new OrchidClient({ fetch });
    await client.reservationsDetailsList({ scope: "/subscriptions/sub id/", filter: "x" });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub%20id/providers/Microsoft.Consumption/reservationDetails"
    );
  });

  test("reservationsSummariesList sends grain and optional filter", async () => {
    const { fetch, calls } = mockFetch(() => json(RESERVATION_SUMMARIES));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    await client.reservationsSummariesList({ scope: ORDER_SCOPE, grain: "monthly" });
    const monthly = new URL(calls[0]?.url ?? "");
    expect(monthly.pathname).toBe(`/${ORDER_SCOPE}/providers/Microsoft.Consumption/reservationSummaries`);
    expect(monthly.searchParams.get("grain")).toBe("monthly");
    expect(monthly.searchParams.has("$filter")).toBe(false);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");

    await client.reservationsSummariesList({
      scope: ORDER_SCOPE,
      grain: "daily",
      filter: "properties/UsageDate ge 2017-10-01",
    });
    const daily = new URL(calls[1]?.url ?? "");
    expect(daily.searchParams.get("grain")).toBe("daily");
    expect(daily.searchParams.get("$filter")).toBe("properties/UsageDate ge 2017-10-01");
  });

  test("usageDetailsList forwards $expand, $filter, $skiptoken and $top", async () => {
    const { fetch, calls } = mockFetch(() => json(USAGE_DETAILS));
    const client = new OrchidClient({ fetch });
    const result = await client.usageDetailsList({
      scope: "subscriptions/subid/providers/Microsoft.Billing/billingPeriods/201702",
      expand: "meterDetails,additionalProperties",
      filter: "usageEnd le 2017-02-14T00:00:00Z",
      skiptoken: "abc",
      top: 5,
    });
    expect(result.nextLink).toBe("https://management.azure.com/next?$skiptoken=abc");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/subid/providers/Microsoft.Billing/billingPeriods/201702/providers/Microsoft.Consumption/usageDetails"
    );
    expect(url.searchParams.get("$expand")).toBe("meterDetails,additionalProperties");
    expect(url.searchParams.get("$filter")).toBe("usageEnd le 2017-02-14T00:00:00Z");
    expect(url.searchParams.get("$skiptoken")).toBe("abc");
    expect(url.searchParams.get("$top")).toBe("5");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(RESERVATION_DETAILS)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.reservationsDetailsList({ scope: ORDER_SCOPE, filter: "x" })
    ).resolves.toEqual(RESERVATION_DETAILS);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "503", message: "down" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "503", message: "down" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "bad request" } }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.operationsList()).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.operationsList()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing scope and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/providers/Microsoft.Consumption/operations")).toThrow(
      "Unsupported protocol"
    );
    expect(() => client.reservationsDetailsList({ scope: "", filter: "x" })).toThrow(
      "Missing required path parameter"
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
    await expect(client.operationsList({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(4);
    expect(keys).toContain("GET /providers/Microsoft.Consumption/operations");
    expect(keys).toContain("GET /{scope}/providers/Microsoft.Consumption/usageDetails");
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("operations_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(OPERATIONS));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "operations_list");
    if (!tool) {
      throw new Error("operations_list tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(OPERATIONS));
  });

  test("usage_details_list validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ error: { message: "unauthorized" } }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("usage_details_list", { scope: "subscriptions/subid", top: 0 });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("usage_details_list", { scope: "subscriptions/subid" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("reservations_summaries_list returns serialized data and unknown tools error", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(RESERVATION_SUMMARIES)).fetch }));
    const ok = await server.callTool("reservations_summaries_list", { scope: ORDER_SCOPE, grain: "daily" });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(RESERVATION_SUMMARIES));
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(4);
  });

  test("reservations_details_list handler serializes an empty result", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "reservations_details_list");
    if (!tool) {
      throw new Error("reservations_details_list tool missing");
    }
    const result = await tool.handler({ scope: ORDER_SCOPE, filter: "x" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("GET");
  });
});
