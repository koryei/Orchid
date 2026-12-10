import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type InvoiceData,
} from "../src/client";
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

const invoiceBody: InvoiceData = {
  business_address: "1 Test Street",
  business_name: "Orchid Ltd",
  currency_code: "GBP",
  items: [{ description: "Widget", price_each: 100, quantity: 2, vat_rate: 20 }],
  type: "sale",
  vat_number: "GB123456789",
};

const usagePayload = { requests_remaining: 99, requests_used: 1, status: 200 };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toEqual([
      "GET /country-code-check",
      "GET /currency-conversion",
      "POST /invoice",
      "DELETE /invoice/{id}",
      "GET /invoice/{id}",
      "PUT /invoice/{id}",
      "GET /ip-check",
      "GET /usage-check",
      "GET /vat-number-check",
      "GET /vat-price",
      "GET /vat-rates",
    ]);
    expect(new Set(keys).size).toBe(keys.length);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("vatRates hits /vat-rates and decodes the JSON payload", async () => {
    const payload = { countries: [], status: 200 };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const rates = await client.vatRates();
    expect(rates).toEqual(payload);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://vatapi.com/v1/vat-rates");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("sends the apikey header and forwards query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ country_code: "GB" }));
    const client = createClient({ fetch, apiKey: "secret-key" });
    await client.countryCodeCheck({ code: "GB" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/country-code-check");
    expect(url.searchParams.get("code")).toBe("GB");
    expect(calls[0]?.headers.get("apikey")).toBe("secret-key");
  });

  test("currencyConversion includes optional amount and Response-Type header", async () => {
    const { fetch, calls } = mockFetch(() => json({ status: 200 }));
    const client = new OrchidClient({ fetch });
    await client.currencyConversion(
      { currency_from: "GBP", currency_to: "EUR", amount: 250 },
      { responseType: "XML" }
    );
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("currency_from")).toBe("GBP");
    expect(url.searchParams.get("currency_to")).toBe("EUR");
    expect(url.searchParams.get("amount")).toBe("250");
    expect(calls[0]?.headers.get("Response-Type")).toBe("XML");
  });

  test("createInvoice posts a JSON body to /invoice", async () => {
    const { fetch, calls } = mockFetch(() => json({ invoice: { invoice_number: 1 }, status: 200 }));
    const client = new OrchidClient({ fetch });
    const created = await client.createInvoice(invoiceBody);
    expect(created.status).toBe(200);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(invoiceBody);
  });

  test("invoice CRUD operations interpolate the path id", async () => {
    const { fetch, calls } = mockFetch(() => json({ invoice: { id: 42 }, status: "200" }));
    const client = new OrchidClient({ fetch });
    await client.getInvoice({ id: 42 });
    await client.updateInvoice(
      { id: 42 },
      {
        business_address: "1 Test Street",
        business_name: "Orchid Ltd",
        currency_code: "GBP",
        customervat_number: "GB999",
        items: [{ description: "Widget", price_each: 100, quantity: 1, vat_rate: 20 }],
        type: "sale",
      }
    );
    await client.deleteInvoice({ id: 42 });
    expect(calls.map((call) => call.method)).toEqual(["GET", "PUT", "DELETE"]);
    expect(calls.every((call) => new URL(call.url).pathname === "/v1/invoice/42")).toBe(true);
  });

  test("convertPrice forwards every documented query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ status: 200 }));
    const client = new OrchidClient({ fetch });
    await client.convertPrice({ code: "GB", country_rate: "reduced", price: 1000, type: "incl" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("code")).toBe("GB");
    expect(url.searchParams.get("country_rate")).toBe("reduced");
    expect(url.searchParams.get("price")).toBe("1000");
    expect(url.searchParams.get("type")).toBe("incl");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(usagePayload)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.usageCheck()).resolves.toEqual(usagePayload);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.ipCheck({ address: "127.0.0.1" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad key" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.vatRates()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.usageCheck()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.vatRates({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("blocks unsupported protocols and CRLF header injection", async () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/vat-rates")).toThrow(
      "Unsupported protocol"
    );
    const { fetch } = mockFetch(() => json({ status: 200 }));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nb" }, maxRetries: 0 });
    await expect(client.vatRates()).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    for (const tool of MCP_TOOLS) {
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(typeof tool.handler).toBe("function");
    }
  });

  test("vat_rates handler executes the SDK call through the server", async () => {
    const payload = { countries: [], status: 200 };
    const { fetch } = mockFetch(() => json(payload));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("vat_rates", {});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(payload));
  });

  test("get_invoice handler interpolates the id and returns the invoice", async () => {
    const payload = { invoice: { id: 7 }, status: "200" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_invoice");
    if (!tool) {
      throw new Error("get_invoice tool missing");
    }
    const result = await tool.handler({ id: 7 });
    expect(result.content[0]?.text).toBe(JSON.stringify(payload));
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1/invoice/7");
  });

  test("create_invoice validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad key" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("create_invoice", { invoice: {} });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("create_invoice", { invoice: invoiceBody });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("invoice_delete reports success and unknown tools return an error result", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const deleted = await server.callTool("invoice_delete", { id: 3 });
    expect(deleted.isError).toBeUndefined();
    expect(deleted.content[0]?.text).toBe("deleted");
    expect(calls[0]?.method).toBe("DELETE");
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
