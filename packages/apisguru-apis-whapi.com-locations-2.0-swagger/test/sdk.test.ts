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
      "GET /address/lookup/",
      "GET /countries/",
      "GET /countries/{countryCode}",
      "GET /currencies/",
      "GET /currencies/{currencyCode}",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("addressLookup sends houseNum and postCode as query params", async () => {
    const payload = { addresses: [{ fullAddress: "4 Bywater Place, LONDON, SE16 5ND", postCode: "SE16 5ND" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.addressLookup({ houseNum: "4", postCode: "SE165ND" });
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v2/locations/address/lookup/");
    expect(url.searchParams.get("houseNum")).toBe("4");
    expect(url.searchParams.get("postCode")).toBe("SE165ND");
  });

  test("getCountries decodes the countries envelope", async () => {
    const payload = { countries: [{ code: "GB", name: "United Kingdom", currencyCode: "GBP", dialCode: "+44" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = createClient({ fetch });
    const result = await client.getCountries();
    expect(result.countries?.[0]?.code).toBe("GB");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v2/locations/countries/");
  });

  test("getCountry interpolates and encodes the path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "gb", name: "Great Britain" }));
    const client = new OrchidClient({ fetch });
    const country = await client.getCountry("GB");
    expect(country.name).toBe("Great Britain");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v2/locations/countries/GB");
  });

  test("getCountry rejects path traversal attempts", () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    expect(() => client.getCountry("../../admin")).toThrow("Invalid path parameter countryCode");
    expect(() => client.getCountry("")).toThrow("Invalid path parameter countryCode");
  });

  test("getCurrencies and getCurrency hit their endpoints", async () => {
    const list = { currencies: [{ code: "GBP", name: "Pound", exchangeRate: 1 }] };
    const { fetch, calls } = mockFetch((url) =>
      url.pathname === "/v2/locations/currencies/" ? json(list) : json(list.currencies[0])
    );
    const client = new OrchidClient({ fetch });
    const all = await client.getCurrencies();
    expect(all.currencies?.[0]?.code).toBe("GBP");
    const one = await client.getCurrency("GBP");
    expect(one.name).toBe("Pound");
    expect(calls.map((c) => new URL(c.url).pathname)).toEqual([
      "/v2/locations/currencies/",
      "/v2/locations/currencies/GBP",
    ]);
  });

  test("sends the apiKey header when configured", async () => {
    const { fetch, calls } = mockFetch(() => json({ countries: [] }));
    const client = new OrchidClient({ fetch, apiKey: "app-key", headers: { "X-Trace": "abc" } });
    await client.getCountries();
    expect(calls[0]?.headers.get("apiKey")).toBe("app-key");
    expect(calls[0]?.headers.get("X-Trace")).toBe("abc");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ errors: [] }, 429, { "Retry-After": "0" }) : json({ countries: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getCountries()).resolves.toEqual({ countries: [] });
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError with the parsed error body", async () => {
    const body = { errors: [{ code: "20303", message: "Country not Found" }] };
    const { fetch, calls } = mockFetch(() => json(body, 404));
    const client = new OrchidClient({ fetch, maxRetries: 2 });
    const error = await client.getCountry("ZZ").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(404);
      expect(error.body).toEqual(body);
    }
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getCountries()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getCurrencies({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and honours a custom base URL", () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/countries/")).toThrow(
      "Unsupported protocol"
    );
    const url = new OrchidClient({ baseUrl: "https://example.test/api/" }).buildUrl("/countries/", { a: 1 });
    expect(url.toString()).toBe("https://example.test/api/countries/?a=1");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      "GET /address/lookup/",
      "GET /countries/",
      "GET /countries/{countryCode}",
      "GET /currencies/",
      "GET /currencies/{currencyCode}",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("address_lookup handler validates input and executes the SDK call", async () => {
    const payload = { addresses: [{ street: "4 Bywater Place", postCode: "SE16 5ND" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "address_lookup");
    if (!tool) {
      throw new Error("address_lookup tool missing");
    }
    const invalid = await tool.handler({ houseNum: "4" });
    expect(invalid.isError).toBe(true);
    const result = await tool.handler({ houseNum: "4", postCode: "SE165ND" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(payload));
    expect(new URL(calls[0]?.url ?? "").searchParams.get("postCode")).toBe("SE165ND");
  });

  test("get_country reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ errors: [{ code: "20303" }] }, 404));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const failure = await server.callTool("get_country", { countryCode: "ZZ" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("unknown tools return an error result and listTools is complete", async () => {
    const { fetch } = mockFetch(() => json({}));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(5);
    expect(server.version).toBe("2.0.0");
  });
});
