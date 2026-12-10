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
      "GET /v2/Trunking/Countries",
      "GET /v2/Trunking/Countries/{IsoCountry}",
      "GET /v2/Trunking/Numbers/{DestinationNumber}",
      "GET /v2/Voice/Countries",
      "GET /v2/Voice/Countries/{IsoCountry}",
      "GET /v2/Voice/Numbers/{DestinationNumber}",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listTrunkingCountries forwards pagination and decodes the envelope", async () => {
    const payload = {
      countries: [{ country: "United States", iso_country: "US", url: "https://pricing.twilio.com/v2/Trunking/Countries/US" }],
      meta: { page: 0, page_size: 10, key: "countries" },
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.listTrunkingCountries({ pageSize: 10, page: 0, pageToken: "tok" });
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://pricing.twilio.com");
    expect(url.pathname).toBe("/v2/Trunking/Countries");
    expect(url.searchParams.get("PageSize")).toBe("10");
    expect(url.searchParams.get("Page")).toBe("0");
    expect(url.searchParams.get("PageToken")).toBe("tok");
  });

  test("fetchTrunkingCountry encodes the ISO country path segment", async () => {
    const instance = { country: "Germany", iso_country: "DE", price_unit: "usd" };
    const { fetch, calls } = mockFetch(() => json(instance));
    const client = createClient({ fetch });
    const result = await client.fetchTrunkingCountry("DE");
    expect(result).toEqual(instance);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v2/Trunking/Countries/DE");
  });

  test("fetchTrunkingNumber sends OriginationNumber as a query parameter", async () => {
    const number = { country: "United States", destination_number: "+15108675310", price_unit: "usd" };
    const { fetch, calls } = mockFetch(() => json(number));
    const client = new OrchidClient({ fetch });
    const result = await client.fetchTrunkingNumber("+15108675310", { originationNumber: "+15105550000" });
    expect(result).toEqual(number);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v2/Trunking/Numbers/%2B15108675310");
    expect(url.searchParams.get("OriginationNumber")).toBe("+15105550000");
  });

  test("listVoiceCountries and fetchVoiceCountry hit the voice routes", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/Countries") ? json({ countries: [], meta: {} }) : json({ country: "Japan", iso_country: "JP" })
    );
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/api/" });
    await client.listVoiceCountries({ pageSize: 5 });
    await client.fetchVoiceCountry("JP");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/api/v2/Voice/Countries");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("PageSize")).toBe("5");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe("/api/v2/Voice/Countries/JP");
  });

  test("fetchVoiceNumber returns outbound call prices", async () => {
    const number = {
      country: "United States",
      destination_number: "+15108675310",
      outbound_call_prices: [{ base_price: 0.01, current_price: 0.012, origination_prefixes: ["US"] }],
    };
    const { fetch, calls } = mockFetch(() => json(number));
    const client = new OrchidClient({ fetch });
    const result = await client.fetchVoiceNumber("+15108675310");
    expect(result.outbound_call_prices?.[0]?.current_price).toBe(0.012);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v2/Voice/Numbers/%2B15108675310");
  });

  test("sends HTTP Basic authorization when credentials are configured", async () => {
    const { fetch, calls } = mockFetch(() => json({ countries: [] }));
    const client = new OrchidClient({ fetch, accountSid: "AC123", authToken: "secret" });
    await client.listVoiceCountries();
    expect(calls[0]?.headers.get("Authorization")).toBe(`Basic ${btoa("AC123:secret")}`);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ countries: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listTrunkingCountries()).resolves.toEqual({ countries: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.fetchVoiceCountry("US").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad credentials" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.listVoiceCountries()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listTrunkingCountries()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.fetchVoiceNumber("+15108675310", {}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/v2/Voice/Countries")).toThrow("Unsupported protocol");
  });

  test("rejects header values containing CRLF", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Trace": "a\r\nInjected: 1" }, maxRetries: 0 });
    await expect(client.listVoiceCountries()).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list_voice_countries handler executes the SDK call", async () => {
    const payload = { countries: [{ country: "United States", iso_country: "US" }], meta: { page: 0 } };
    const { fetch } = mockFetch(() => json(payload));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_voice_countries");
    if (!tool) {
      throw new Error("list_voice_countries tool missing");
    }
    const result = await tool.handler({ pageSize: 10 });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(payload);
  });

  test("fetch_trunking_number validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "not found" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("fetch_trunking_number", { destinationNumber: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("fetch_trunking_number", { destinationNumber: "+15108675310" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("unknown tools return an error result and every tool is listed", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-twilio.com-twilio_pricing_v2-1.55.0-openapi");
    expect(server.version).toBe("1.55.0");
  });
});
