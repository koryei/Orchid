import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OPERATIONS,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
} from "../src/client";
import { json, mockFetch } from "./helpers";

describe("SDK endpoint manifest", () => {
  test("covers all 127 OpenAPI operations exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(127);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(127);
    expect(keys).toContain("GET /companies/{companyId}/data/bills");
    expect(keys).toContain("POST /companies/{companyId}/connections/{connectionId}/push/bills");
    expect(keys).toContain(
      "DELETE /companies/{companyId}/connections/{connectionId}/push/invoices/{invoiceId}"
    );
    expect(keys).toContain("GET /companies/{companyId}/reports/agedDebtor/available");
    expect(SDK_ENDPOINTS.filter((entry) => entry.method === "GET")).toHaveLength(92);
    expect(SDK_ENDPOINTS.filter((entry) => entry.method === "POST")).toHaveLength(23);
    expect(SDK_ENDPOINTS.filter((entry) => entry.method === "PUT")).toHaveLength(8);
    expect(SDK_ENDPOINTS.filter((entry) => entry.method === "DELETE")).toHaveLength(4);
    expect(Object.keys(OPERATIONS)).toHaveLength(127);
  });

  test("derives path parameters and query shapes from the OpenAPI document", () => {
    const spec = OPERATIONS["get-direct-income-attachment"];
    expect(spec.pathParams).toEqual([
      "companyId",
      "connectionId",
      "directIncomeId",
      "attachmentId",
    ]);
    expect(spec.queryParams.map((param) => param[0])).toEqual(["timeoutInMinutes"]);
    expect(spec.binary).toBe(false);
    expect(OPERATIONS["download-bill-attachment"].binary).toBe(true);
    expect(OPERATIONS["Download-invoice-pdf"].binary).toBe(true);
    expect(OPERATIONS["create-bill"].body).toBe("J");
    expect(OPERATIONS["upload-invoice-attachment"].body).toBe("M");
    expect(OPERATIONS["list-bills"].queryParams.map((param) => param[0])).toEqual([
      "page",
      "pageSize",
      "query",
      "orderBy",
    ]);
  });
});

describe("OrchidClient", () => {
  test("list_bills sends paging query parameters and the auth header", async () => {
    const { fetch, calls } = mockFetch(() => json({ results: [] }));
    const client = new OrchidClient({ fetch, apiKey: "secret-key" });
    const result = await client.ops.list_bills.call<{ results: unknown[] }>({
      path: { companyId: "company-1" },
      query: { page: 2, pageSize: 25, query: "status=Open", orderBy: "-modifiedDate" },
    });
    expect(result.results).toEqual([]);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://api.codat.io");
    expect(url.pathname).toBe("/companies/company-1/data/bills");
    expect(url.searchParams.get("page")).toBe("2");
    expect(url.searchParams.get("pageSize")).toBe("25");
    expect(url.searchParams.get("query")).toBe("status=Open");
    expect(url.searchParams.get("orderBy")).toBe("-modifiedDate");
    expect(calls[0]?.headers.get("Authorization")).toBe("Basic secret-key");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("path parameters are interpolated and encoded", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "inv" }));
    const client = createClient({ fetch, baseUrl: "https://example.test/" });
    const invoice = await client.ops.get_invoice.call<{ id: string }>({
      path: { companyId: "c 1", invoiceId: "inv/2024" },
    });
    expect(invoice.id).toBe("inv");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/companies/c%201/data/invoices/inv%2F2024"
    );
  });

  test("push operations send JSON bodies with the documented verbs", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "b1" }));
    const client = new OrchidClient({ fetch });
    await client.ops.create_bill.call({
      path: { companyId: "c1", connectionId: "cn1" },
      query: { timeoutInMinutes: 30 },
      body: { totalAmount: 100 },
    });
    await client.ops.update_bill.call({
      path: { companyId: "c1", connectionId: "cn1", billId: "b1" },
      query: { forceUpdate: true },
      body: { totalAmount: 120 },
    });
    await client.ops.delete_bill.call({
      path: { companyId: "c1", connectionId: "cn1", billId: "b1" },
    });
    expect(calls.map((call) => call.method)).toEqual(["POST", "PUT", "DELETE"]);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("timeoutInMinutes")).toBe("30");
    expect(calls[0]?.body).toBe(JSON.stringify({ totalAmount: 100 }));
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(new URL(calls[1]?.url ?? "").searchParams.get("forceUpdate")).toBe("true");
    expect(calls[2]?.body).toBeNull();
  });

  test("multipart uploads send FormData without a JSON content type", async () => {
    const { fetch, calls } = mockFetch(() => new Response("", { status: 200 }));
    const client = new OrchidClient({ fetch });
    await client.ops.upload_invoice_attachment.call({
      path: { companyId: "c1", connectionId: "cn1", invoiceId: "i1" },
      file: { content: "invoice-bytes", fileName: "invoice.txt", contentType: "text/plain" },
    });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBeNull();
  });

  test("binary operations request and return the raw payload", async () => {
    const { fetch, calls } = mockFetch(
      () =>
        new Response("%PDF-1.4", { status: 200, headers: { "Content-Type": "application/pdf" } })
    );
    const client = new OrchidClient({ fetch });
    const pdf = await client.ops.download_invoice_pdf.call<string>({
      path: { companyId: "c1", invoiceId: "i1" },
    });
    expect(pdf).toBe("%PDF-1.4");
    expect(calls[0]?.headers.get("Accept")).toBe("application/octet-stream");
  });

  test("report operations forward period parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ reportName: "BalanceSheet" }));
    const client = new OrchidClient({ fetch });
    await client.ops.get_balance_sheet.call({
      path: { companyId: "c1" },
      query: { periodLength: 1, periodsToCompare: 2, startMonth: "2022-01" },
    });
    await client.ops.get_aged_creditors_report.call({
      path: { companyId: "c1" },
      query: { reportDate: "2022-01-01", numberOfPeriods: 3, periodLengthDays: 30 },
    });
    const first = new URL(calls[0]?.url ?? "");
    expect(first.pathname).toBe("/companies/c1/data/financials/balanceSheet");
    expect(first.searchParams.get("periodLength")).toBe("1");
    expect(first.searchParams.get("periodsToCompare")).toBe("2");
    expect(first.searchParams.get("startMonth")).toBe("2022-01");
    const second = new URL(calls[1]?.url ?? "");
    expect(second.pathname).toBe("/companies/c1/reports/agedCreditor");
    expect(second.searchParams.get("numberOfPeriods")).toBe("3");
  });

  test("retries 429 honouring Retry-After, then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ message: "slow down" }, 429, { "Retry-After": "0" })
        : json({ results: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.ops.get_customers.call({ path: { companyId: "c1" } })).resolves.toEqual({
      results: [],
    });
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError once 503 retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.ops.get_bill
      .call({ path: { companyId: "c1", billId: "b1" } })
      .catch((err: unknown) => err);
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
    await expect(client.ops.list_tax_rates.call({ path: { companyId: "c1" } })).rejects.toThrow(
      "HTTP 401"
    );
    expect(unauthorized.calls).toHaveLength(1);

    const malformed = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client2 = new OrchidClient({ fetch: malformed.fetch, maxRetries: 0 });
    await expect(client2.ops.list_journals.call({ path: { companyId: "c1" } })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("rejects missing path params, foreign origins and header injection", async () => {
    const client = new OrchidClient();
    expect(() => client.buildUrl("/companies/{companyId}/data/bills")).toThrow(
      "Missing path parameter: companyId"
    );
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/x")).toThrow(
      "Unsupported protocol"
    );
    const { fetch } = mockFetch(() => json({}));
    const injected = new OrchidClient({ fetch, apiKey: "key\r\nX-Evil: 1" });
    await expect(injected.ops.list_bills.call({ path: { companyId: "c1" } })).rejects.toThrow(
      "Invalid CRLF sequence"
    );
  });

  test("every operation handle is bound to a unique method/path pair", () => {
    const client = new OrchidClient();
    const handles = Object.values(client.ops);
    expect(handles).toHaveLength(127);
    const pairs = handles.map((handle) => `${handle.spec.method} ${handle.spec.path}`);
    expect(new Set(pairs).size).toBe(127);
  });
});
