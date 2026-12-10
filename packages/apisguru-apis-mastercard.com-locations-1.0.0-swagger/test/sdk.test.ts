import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /atms/v1/atm",
      "GET /atms/v1/country",
      "GET /atms/v1/countrysubdivision",
      "GET /merchants/v1/category",
      "GET /merchants/v1/country",
      "GET /merchants/v1/countrysubdivision",
      "GET /merchants/v1/merchant",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getAtmCountries hits /atms/v1/country and decodes the payload", async () => {
    const payload = {
      Countries: { Country: [{ Name: "THAILAND", Code: "THA", Geocoding: false }] },
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.getAtmCountries();
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://api.mastercard.com/atms/v1/country");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getAtmLocations forwards every search filter as a query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ Atms: { PageOffset: "0", TotalCount: 0 } }));
    const client = createClient({ fetch });
    await client.getAtmLocations({
      PageOffset: 0,
      PageLength: 5,
      PostalCode: "11101",
      Country: "USA",
      Latitude: 38.76,
      Longitude: -90.74,
      Radius: 25,
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/atms/v1/atm");
    expect(url.searchParams.get("PageOffset")).toBe("0");
    expect(url.searchParams.get("PageLength")).toBe("5");
    expect(url.searchParams.get("PostalCode")).toBe("11101");
    expect(url.searchParams.get("Country")).toBe("USA");
    expect(url.searchParams.get("Latitude")).toBe("38.76");
    expect(url.searchParams.get("Longitude")).toBe("-90.74");
    expect(url.searchParams.get("Radius")).toBe("25");
  });

  test("getAtmCountrySubdivisions passes the required Country parameter", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ CountrySubdivisions: { CountrySubdivision: [{ Name: "ALASKA", Code: "AK" }] } })
    );
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/api/" });
    const result = await client.getAtmCountrySubdivisions("USA");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/atms/v1/countrysubdivision");
    expect(url.searchParams.get("Country")).toBe("USA");
    expect(result.CountrySubdivisions?.CountrySubdivision?.[0]?.Code).toBe("AK");
  });

  test("getMerchantCategories and getMerchantCountries use their own paths", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/category") ? json({ Categories: { Category: ["Airline"] } }) : json({ Countries: {} })
    );
    const client = new OrchidClient({ fetch });
    const categories = await client.getMerchantCategories();
    await client.getMerchantCountries("acceptance.paypass");
    expect(categories.Categories?.Category).toEqual(["Airline"]);
    expect(calls[0]?.url).toBe("https://api.mastercard.com/merchants/v1/category");
    const url = new URL(calls[1]?.url ?? "");
    expect(url.pathname).toBe("/merchants/v1/country");
    expect(url.searchParams.get("details")).toBe("acceptance.paypass");
  });

  test("getMerchantCountrySubdivisions and getMerchantLocations send their parameters", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/merchant")
        ? json({ Merchants: { PageOffset: "0", TotalCount: 1 } })
        : json({ CountrySubdivisions: {} })
    );
    const client = new OrchidClient({ fetch });
    await client.getMerchantCountrySubdivisions("topup.repower", "USA");
    await client.getMerchantLocations({ Details: "acceptance.paypass", PageOffset: 0, PageLength: 5 });
    const sub = new URL(calls[0]?.url ?? "");
    expect(sub.pathname).toBe("/merchants/v1/countrysubdivision");
    expect(sub.searchParams.get("details")).toBe("topup.repower");
    expect(sub.searchParams.get("country")).toBe("USA");
    const merchant = new URL(calls[1]?.url ?? "");
    expect(merchant.pathname).toBe("/merchants/v1/merchant");
    expect(merchant.searchParams.get("Details")).toBe("acceptance.paypass");
    expect(merchant.searchParams.get("PageLength")).toBe("5");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ Errors: {} }, 429, { "Retry-After": "0" }) : json({ Countries: {} })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getAtmCountries()).resolves.toEqual({ Countries: {} });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ Errors: { Error: [] } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getMerchantCategories().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ Errors: { Error: [] } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ Errors: {} }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getAtmCountries()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getMerchantCategories()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getAtmCountries({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects non-http base URLs and pins every request to the configured origin", () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/atms/v1/country")).toThrow(
      "Unsupported protocol"
    );
    const url = new OrchidClient({ baseUrl: "https://api.mastercard.com" }).buildUrl(
      "//evil.test/atms/v1/country"
    );
    expect(url.origin).toBe("https://api.mastercard.com");
    expect(url.host).toBe("api.mastercard.com");
  });

  test("rejects CRLF injection in configured headers", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Trace": "ok\r\nX-Evil: 1" }, maxRetries: 0 });
    await expect(client.getAtmCountries()).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      "GET /atms/v1/atm",
      "GET /atms/v1/country",
      "GET /atms/v1/countrysubdivision",
      "GET /merchants/v1/category",
      "GET /merchants/v1/country",
      "GET /merchants/v1/countrysubdivision",
      "GET /merchants/v1/merchant",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_atm_countries handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ Countries: { Country: [] } }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_atm_countries");
    if (!tool) {
      throw new Error("get_atm_countries tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"Countries\":{\"Country\":[]}}");
  });

  test("get_atm_locations validates its input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ Errors: {} }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_atm_locations", { PageOffset: 0 });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_atm_locations", { PageOffset: 0, PageLength: 5 });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("merchant tools forward their parameters to the SDK", async () => {
    const { fetch, calls } = mockFetch(() => json({ Merchants: {} }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("get_merchant_locations", {
      Details: "features.cashback",
      PageOffset: 0,
      PageLength: 10,
      Country: "USA",
    });
    expect(result.isError).toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/merchants/v1/merchant");
    expect(url.searchParams.get("Details")).toBe("features.cashback");
    expect(url.searchParams.get("Country")).toBe("USA");
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(7);
  });
});
