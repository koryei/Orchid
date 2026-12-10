import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  TaxratesClient,
  createClient,
} from "../src/client.js";
import {
  AllTaxRatesInput,
  MCP_TOOLS,
  TaxRatesByCountryCodeInput,
  TaxRatesByIpAddressInput,
  createAllTaxRatesTool,
  createTaxRatesByCountryCodeTool,
  createTaxRatesByIpAddressTool,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  authorization: string | null;
}

const COUNTRY_PAYLOAD = {
  country_name: "Ireland",
  taxes: [
    { Country: "Ireland", Type: "standard", data_name: "VAT", data_value: "23" },
    { Country: "Ireland", Type: "reduced", data_name: "VAT", data_value: "13.5" },
  ],
};

const IP_PAYLOAD = [
  { country_name: "Ireland", taxes: [{ Country: "Ireland", Type: "standard", data_name: "VAT", data_value: "23" }] },
  { country_name: "United Kingdom", taxes: [{ Country: "United Kingdom", Type: "standard", data_name: "VAT", data_value: "20" }] },
];

const RATES_PAYLOAD = [
  {
    id: "1",
    name: "Dublin",
    state: "Leinster",
    zip: "D01",
    rates: [{ data_name: "VAT", data_value: "23", product_code: "C010", type: "standard" }],
  },
];

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function rawResponse(body: string, status = 200): Response {
  return new Response(body, { status, headers: { "Content-Type": "application/json" } });
}

function makeFetch(responses: Response[]): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const queue = [...responses];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const headers = new Headers(init?.headers);
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      authorization: headers.get("Authorization"),
    });
    return queue.shift() ?? jsonResponse({ error: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS covers every OpenAPI path and MCP_TOOLS mirrors them", () => {
    const expected = ["GET /v1/tax/countrycode", "GET /v1/tax/ip", "GET /v3/tax/rates"];
    const sdkKeys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(sdkKeys).toEqual(expected);
    const mcpKeys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(mcpKeys).toEqual(expected);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.operationId.length).toBeGreaterThan(0);
    }
    expect(findTool("all_tax_rates")?.path).toBe("/v3/tax/rates");
  });
});

describe("TaxratesClient", () => {
  test("taxRatesByCountryCode sends every query parameter and the Apikey header", async () => {
    const mock = makeFetch([jsonResponse(COUNTRY_PAYLOAD)]);
    const client = createClient({ fetch: mock.fetch, apiKey: "secret-key" });
    const result = await client.taxRatesByCountryCode({
      countryCode: "IE",
      productCodes: ["C010", "C018"],
      zip: "D01",
      date: "2020-09-02",
    });

    expect(result.country_name).toBe("Ireland");
    expect(result.taxes?.length).toBe(2);
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    expect(call?.authorization).toBe("Apikey secret-key");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://api.taxrates.io");
    expect(url.pathname).toBe("/api/v1/tax/countrycode");
    expect(url.searchParams.get("country_code")).toBe("IE");
    expect(url.searchParams.get("product_codes[]")).toBe("C010,C018");
    expect(url.searchParams.get("zip")).toBe("D01");
    expect(url.searchParams.get("date")).toBe("2020-09-02");
    expect(url.searchParams.has("filter")).toBe(false);
  });

  test("taxRatesByCountryCode rejects a missing country code without calling fetch", async () => {
    const mock = makeFetch([jsonResponse(COUNTRY_PAYLOAD)]);
    const client = new TaxratesClient({ fetch: mock.fetch });

    await expect(client.taxRatesByCountryCode({ countryCode: "" })).rejects.toThrow("countryCode is required");
    expect(mock.calls.length).toBe(0);
  });

  test("taxRatesByIpAddress returns the array of country rates", async () => {
    const mock = makeFetch([jsonResponse(IP_PAYLOAD)]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "https://example.test/api" });
    const result = await client.taxRatesByIpAddress({ ip: "86.139.70.49", productCode: "C010" });

    expect(result.length).toBe(2);
    expect(result[1]?.country_name).toBe("United Kingdom");
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/v1/tax/ip");
    expect(url.searchParams.get("ip")).toBe("86.139.70.49");
    expect(url.searchParams.get("product_code")).toBe("C010");
  });

  test("allTaxRates exposes the X-Cursor-Next pagination cursor", async () => {
    const mock = makeFetch([jsonResponse(RATES_PAYLOAD, 200, { "X-Cursor-Next": "2" })]);
    const client = createClient({ fetch: mock.fetch });
    const page = await client.allTaxRatesPage({ cursor: "1", productCode: "C012" });

    expect(page.nextCursor).toBe("2");
    expect(page.data[0]?.rates?.[0]?.product_code).toBe("C010");
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/v3/tax/rates");
    expect(url.searchParams.get("cursor")).toBe("1");
    expect(url.searchParams.get("Product_code")).toBe("C012");
  });

  test("allTaxRates returns only the data payload", async () => {
    const mock = makeFetch([jsonResponse(RATES_PAYLOAD)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.allTaxRates();

    expect(result.length).toBe(1);
    expect(result[0]?.name).toBe("Dublin");
    expect(new URL(mock.calls[0]?.url ?? "").searchParams.has("cursor")).toBe(false);
  });

  test("retries a 429 response honoring Retry-After and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse(COUNTRY_PAYLOAD),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.taxRatesByCountryCode({ countryCode: "IE" });

    expect(result.country_name).toBe("Ireland");
    expect(mock.calls.length).toBe(2);
  });

  test("retries a 503 response before giving up", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse(IP_PAYLOAD),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.taxRatesByIpAddress();

    expect(result.length).toBe(2);
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 404 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ message: "not found" }, 404)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.taxRatesByCountryCode({ countryCode: "ZZ" })).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.allTaxRates()).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects a CRLF header injection in custom headers", async () => {
    const mock = makeFetch([jsonResponse(COUNTRY_PAYLOAD)]);
    const client = createClient({ fetch: mock.fetch, headers: { "X-Trace": "a\r\nX-Evil: 1" } });

    await expect(client.taxRatesByCountryCode({ countryCode: "IE" })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
    expect(mock.calls.length).toBe(0);
  });

  test("rejects a path traversal segment in the base url", async () => {
    const mock = makeFetch([jsonResponse(COUNTRY_PAYLOAD)]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "https://api.taxrates.io/api/../evil" });

    await expect(client.taxRatesByCountryCode({ countryCode: "IE" })).rejects.toThrow(
      "Path traversal segment rejected"
    );
    expect(mock.calls.length).toBe(0);
  });
});

describe("MCP tool handlers", () => {
  test("tax_rates_by_country_code validates input and calls GET /v1/tax/countrycode", async () => {
    const mock = makeFetch([jsonResponse(COUNTRY_PAYLOAD)]);
    const tool = createTaxRatesByCountryCodeTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({ countryCode: "IE", productCodes: ["C010"] });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.country_name).toBe("Ireland");
    expect(mock.calls.length).toBe(1);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/v1/tax/countrycode");
    expect(url.searchParams.get("product_codes[]")).toBe("C010");
  });

  test("tax_rates_by_ip_address handler hits GET /v1/tax/ip", async () => {
    const mock = makeFetch([jsonResponse(IP_PAYLOAD)]);
    const tool = createTaxRatesByIpAddressTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({ ip: "8.8.8.8" });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.length).toBe(2);
    expect(mock.calls.length).toBe(1);
    expect(new URL(mock.calls[0]?.url ?? "").searchParams.get("ip")).toBe("8.8.8.8");
  });

  test("all_tax_rates handler returns the paginated envelope", async () => {
    const mock = makeFetch([jsonResponse(RATES_PAYLOAD, 200, { "X-Cursor-Next": "9" })]);
    const tool = createAllTaxRatesTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({ cursor: "0" });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.nextCursor).toBe("9");
    expect(result.data[0]?.name).toBe("Dublin");
    expect(mock.calls.length).toBe(1);
  });

  test("schemas reject empty and unknown properties", () => {
    expect(TaxRatesByCountryCodeInput.safeParse({ countryCode: "I" }).success).toBe(false);
    expect(TaxRatesByCountryCodeInput.safeParse({ countryCode: "IE", unexpected: true }).success).toBe(false);
    expect(TaxRatesByIpAddressInput.safeParse({ ip: "" }).success).toBe(false);
    expect(AllTaxRatesInput.safeParse({ filter: "standard" }).success).toBe(true);
  });
});
