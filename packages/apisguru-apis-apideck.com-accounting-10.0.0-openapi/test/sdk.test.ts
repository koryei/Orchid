import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  RESOURCE_PATHS,
  SDK_ENDPOINTS,
  createClient,
} from "../src/client";
import { json, mockFetch } from "./helpers";

describe("SDK endpoint manifest", () => {
  test("covers all 58 OpenAPI operations exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(58);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(58);
    expect(keys).toContain("GET /accounting/balance-sheet");
    expect(keys).toContain("GET /accounting/company-info");
    expect(keys).toContain("GET /accounting/profit-and-loss");
    expect(keys).toContain("POST /accounting/bills");
    expect(keys).toContain("PATCH /accounting/tax-rates/{id}");
    expect(keys).toContain("DELETE /accounting/journal-entries/{id}");
    expect(SDK_ENDPOINTS.filter((entry) => entry.method === "GET")).toHaveLength(25);
    expect(SDK_ENDPOINTS.filter((entry) => entry.method === "POST")).toHaveLength(11);
    expect(SDK_ENDPOINTS.filter((entry) => entry.method === "PATCH")).toHaveLength(11);
    expect(SDK_ENDPOINTS.filter((entry) => entry.method === "DELETE")).toHaveLength(11);
    expect(Object.keys(RESOURCE_PATHS)).toHaveLength(11);
  });
});

describe("OrchidClient", () => {
  test("bills.all sends paging, filters, sorting and auth headers", async () => {
    const { fetch, calls } = mockFetch(() => json({ status_code: 200, data: [] }));
    const client = new OrchidClient({
      fetch,
      apiKey: "key-123",
      appId: "app-1",
      consumerId: "consumer-1",
    });
    const result = await client.resources.bills.all({
      limit: 5,
      cursor: "abc",
      filter: { status: "draft" },
      sort: { by: "updated_at", direction: "desc" },
    });
    expect(result.status_code).toBe(200);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://unify.apideck.com");
    expect(url.pathname).toBe("/accounting/bills");
    expect(url.searchParams.get("limit")).toBe("5");
    expect(url.searchParams.get("cursor")).toBe("abc");
    expect(url.searchParams.get("filter[status]")).toBe("draft");
    expect(url.searchParams.get("sort[by]")).toBe("updated_at");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer key-123");
    expect(calls[0]?.headers.get("x-apideck-app-id")).toBe("app-1");
    expect(calls[0]?.headers.get("x-apideck-consumer-id")).toBe("consumer-1");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("invoices.one interpolates and encodes path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ data: { id: "inv" } }));
    const client = createClient({ fetch, baseUrl: "https://example.test/" });
    const invoice = await client.resources.invoices.one("inv/2024", { fields: "id,total" });
    expect(invoice.data).toEqual({ id: "inv" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/accounting/invoices/inv%2F2024");
    expect(url.searchParams.get("fields")).toBe("id,total");
  });

  test("add, update and delete send JSON bodies with the right verbs", async () => {
    const { fetch, calls } = mockFetch(() => json({ status_code: 201, data: { id: "b1" } }));
    const client = new OrchidClient({ fetch });
    await client.resources.bills.add({ bill_number: "10001" });
    await client.resources.bills.update("b1", { bill_number: "10002" });
    await client.resources.bills.remove("b1");
    expect(calls.map((call) => call.method)).toEqual(["POST", "PATCH", "DELETE"]);
    expect(calls.map((call) => new URL(call.url).pathname)).toEqual([
      "/accounting/bills",
      "/accounting/bills/b1",
      "/accounting/bills/b1",
    ]);
    expect(calls[0]?.body).toBe(JSON.stringify({ bill_number: "10001" }));
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[1]?.body).toBe(JSON.stringify({ bill_number: "10002" }));
    expect(calls[2]?.body).toBeNull();
    expect(calls[2]?.headers.get("Content-Type")).toBeNull();
  });

  test("header overrides are forwarded per call and fall back to client defaults", async () => {
    const { fetch, calls } = mockFetch(() => json({ data: [] }));
    const client = new OrchidClient({ fetch, consumerId: "default-consumer" });
    await client.resources.customers.all({ consumerId: "other-consumer", serviceId: "xero" });
    expect(calls[0]?.headers.get("x-apideck-consumer-id")).toBe("other-consumer");
    expect(calls[0]?.headers.get("x-apideck-service-id")).toBe("xero");
    await client.resources.customers.all();
    expect(calls[1]?.headers.get("x-apideck-consumer-id")).toBe("default-consumer");
    expect(calls[1]?.headers.get("x-apideck-service-id")).toBeNull();
  });

  test("report endpoints map camelCase filters onto deepObject query params", async () => {
    const { fetch, calls } = mockFetch(() => json({ data: { report_name: "BalanceSheet" } }));
    const client = new OrchidClient({ fetch });
    await client.balanceSheet({ startDate: "2021-01-01", endDate: "2021-12-31" });
    await client.profitAndLoss({ startDate: "2021-01-01", customerId: "c1" }, { raw: true });
    await client.companyInfo({ fields: "id,status" });
    const first = new URL(calls[0]?.url ?? "");
    expect(first.pathname).toBe("/accounting/balance-sheet");
    expect(first.searchParams.get("filter[start_date]")).toBe("2021-01-01");
    expect(first.searchParams.get("filter[end_date]")).toBe("2021-12-31");
    const second = new URL(calls[1]?.url ?? "");
    expect(second.pathname).toBe("/accounting/profit-and-loss");
    expect(second.searchParams.get("filter[customer_id]")).toBe("c1");
    expect(second.searchParams.get("raw")).toBe("true");
    const third = new URL(calls[2]?.url ?? "");
    expect(third.pathname).toBe("/accounting/company-info");
    expect(third.searchParams.get("fields")).toBe("id,status");
  });

  test("retries 429 honouring Retry-After, then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ data: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.resources.payments.all()).resolves.toEqual({ data: [] });
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError once 503 retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.resources.suppliers.one("s1").catch((err: unknown) => err);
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
    await expect(client.resources.taxRates.one("t1")).rejects.toThrow("HTTP 401");
    expect(unauthorized.calls).toHaveLength(1);

    const malformed = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client2 = new OrchidClient({ fetch: malformed.fetch, maxRetries: 0 });
    await expect(client2.resources.ledgerAccounts.all()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path params, non-HTTP protocols and header injection", async () => {
    const client = new OrchidClient();
    expect(() => client.buildUrl("/accounting/bills/{id}")).toThrow("Missing path parameter: id");
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/x")).toThrow(
      "Unsupported protocol"
    );
    const { fetch } = mockFetch(() => json({}));
    const injected = new OrchidClient({ fetch, apiKey: "key\r\nX-Evil: 1" });
    await expect(injected.resources.bills.all()).rejects.toThrow("Invalid CRLF sequence");
  });
});
