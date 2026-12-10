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
      "GET /countries",
      "GET /dealers",
      "GET /dealers/{dealerId}",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getCountries decodes a halified country payload", async () => {
    const payload = {
      _links: { self: { href: "https://api.mercedes-benz.com/dealer_tryout/v1/countries" } },
      countries: [{ countryId: "DE", isoCode: "DE", name: "Germany" }],
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.getCountries();
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://api.mercedes-benz.com/dealer_tryout/v1/countries");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getCountries forwards page and pageSize query params", async () => {
    const { fetch, calls } = mockFetch(() => json({ _links: {} }));
    const client = createClient({ fetch });
    await client.getCountries({ page: 2, pageSize: 50 });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("page")).toBe("2");
    expect(url.searchParams.get("pageSize")).toBe("50");
  });

  test("getDealers maps every documented filter onto the wire", async () => {
    const payload = { _links: {}, dealers: [] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.getDealers({
      dealerIds: ["GS0000857", "GS0017621"],
      latitude: 48.7,
      longitude: 9.1,
      radiusValue: 25,
      radiusUnit: "KM",
      countryIsoCode: "DE",
      city: "Stuttgart",
      legalName: "Niederlassung",
      brand: "MB",
      productGroup: "PASSENGER-CAR",
      activity: "SERVICE",
      fields: "dealers(dealerId,address(street,city))",
      page: 1,
      pageSize: 10,
    });
    expect(result).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/dealer_tryout/v1/dealers");
    expect(url.searchParams.get("dealerIds")).toBe("GS0000857,GS0017621");
    expect(url.searchParams.get("latitude")).toBe("48.7");
    expect(url.searchParams.get("longitude")).toBe("9.1");
    expect(url.searchParams.get("radiusValue")).toBe("25");
    expect(url.searchParams.get("radiusUnit")).toBe("KM");
    expect(url.searchParams.get("countryIsoCode")).toBe("DE");
    expect(url.searchParams.get("city")).toBe("Stuttgart");
    expect(url.searchParams.get("name")).toBe("Niederlassung");
    expect(url.searchParams.get("brand")).toBe("MB");
    expect(url.searchParams.get("productGroup")).toBe("PASSENGER-CAR");
    expect(url.searchParams.get("activity")).toBe("SERVICE");
    expect(url.searchParams.get("fields")).toBe("dealers(dealerId,address(street,city))");
    expect(url.searchParams.get("page")).toBe("1");
    expect(url.searchParams.get("pageSize")).toBe("10");
  });

  test("getDealers omits undefined, empty and blank values", async () => {
    const { fetch, calls } = mockFetch(() => json({ _links: {} }));
    const client = new OrchidClient({ fetch });
    await client.getDealers({ city: "", dealerIds: [], brand: undefined });
    const url = new URL(calls[0]?.url ?? "");
    expect([...url.searchParams.keys()]).toEqual([]);
  });

  test("getDealer interpolates the dealerId path parameter", async () => {
    const payload = { _links: {}, dealerId: "GS0000275", legalName: "MB Stuttgart" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.getDealer("GS0000275", { fields: "dealerId,address(city)" });
    expect(result.dealerId).toBe("GS0000275");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/dealer_tryout/v1/dealers/GS0000275");
    expect(url.searchParams.get("fields")).toBe("dealerId,address(city)");
  });

  test("getDealer rejects path traversal in dealerId", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await expect(client.getDealer("../../admin")).rejects.toThrow("Unsafe path parameter");
  });

  test("sends the apiKey query parameter when configured", async () => {
    const { fetch, calls } = mockFetch(() => json({ _links: {} }));
    const client = new OrchidClient({ fetch, apiKey: "test-key" });
    await client.getCountries();
    expect(new URL(calls[0]?.url ?? "").searchParams.get("apiKey")).toBe("test-key");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ _links: {} })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getCountries()).resolves.toEqual({ _links: {} });
    expect(calls).toHaveLength(2);
  });

  async function expectExhaustedRetries(status: number): Promise<void> {
    const { fetch, calls } = mockFetch(() => json({ message: "unavailable" }, status));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getCountries().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(status);
      expect(error.body).toEqual({ message: "unavailable" });
    }
    expect(calls).toHaveLength(2);
  }

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    await expectExhaustedRetries(503);
  });

  test("retries 502 gateway failures", async () => {
    await expectExhaustedRetries(502);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad request" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getDealers({ city: "Stuttgart" })).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("returns undefined for a 204 no-content response", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(client.getDealers({ city: "Nowhere" })).resolves.toBeUndefined();
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getCountries()).rejects.toThrow("Malformed JSON response");
  });

  test("times out a hanging request via AbortController", async () => {
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("timed out")));
      });
    const client = new OrchidClient({ fetch: fetchImpl, timeoutMs: 5, maxRetries: 0 });
    await expect(client.getCountries()).rejects.toThrow("timed out");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getCountries({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported base URL protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/countries")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({ _links: {} }));
    const client = new OrchidClient({ fetch, headers: { "X-Evil": "a\r\nb" } });
    await expect(client.getCountries()).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(["GET /countries", "GET /dealers", "GET /dealers/{dealerId}"]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_countries handler executes the SDK call", async () => {
    const payload = { _links: {}, countries: [{ countryId: "DE", isoCode: "DE", name: "Germany" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_countries");
    if (!tool) {
      throw new Error("get_countries tool missing");
    }
    const result = await tool.handler({ page: 1, pageSize: 5 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(payload));
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("page")).toBe("1");
    expect(url.searchParams.get("pageSize")).toBe("5");
  });

  test("search_dealers validates enum input and forwards filters", async () => {
    const { fetch, calls } = mockFetch(() => json({ _links: {}, dealers: [] }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("search_dealers", { brand: "AUDI" });
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool("search_dealers", {
      brand: "MB",
      activity: "SALES",
      countryIsoCode: "DE",
      dealerIds: ["GS0000857"],
    });
    expect(ok.isError).toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("brand")).toBe("MB");
    expect(url.searchParams.get("activity")).toBe("SALES");
    expect(url.searchParams.get("countryIsoCode")).toBe("DE");
    expect(url.searchParams.get("dealerIds")).toBe("GS0000857");
  });

  test("get_dealer requires a dealerId and forwards the field projection", async () => {
    const { fetch, calls } = mockFetch(() => json({ _links: {}, dealerId: "GS0000275", legalName: "MB" }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const missing = await server.callTool("get_dealer", { fields: "dealerId" });
    expect(missing.isError).toBe(true);
    const ok = await server.callTool("get_dealer", { dealerId: "GS0000275", fields: "dealerId" });
    expect(ok.isError).toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/dealer_tryout/v1/dealers/GS0000275");
    expect(url.searchParams.get("fields")).toBe("dealerId");
  });

  test("search_dealers handler reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "boom" }, 500));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const failure = await server.callTool("search_dealers", { city: "Stuttgart" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("500:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(3);
  });
});
