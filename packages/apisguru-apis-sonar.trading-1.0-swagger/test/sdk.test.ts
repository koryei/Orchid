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
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /convert",
      "GET /country/currencies",
      "GET /digital/currencies",
      "GET /history",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("convertCurrency forwards from, to, amount and decimal_places", async () => {
    const payload = { from: "EUR", amount: 10, result: { USD: 10.84 } };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.convertCurrency({ from: "EUR", to: "USD", amount: 10, decimalPlaces: 2 });
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://sonar.trading");
    expect(url.pathname).toBe("/api/v1/convert");
    expect(url.searchParams.get("from")).toBe("EUR");
    expect(url.searchParams.get("to")).toBe("USD");
    expect(url.searchParams.get("amount")).toBe("10");
    expect(url.searchParams.get("decimal_places")).toBe("2");
  });

  test("omits undefined and empty query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ from: "EUR", result: { USD: 1 } }));
    const client = createClient({ fetch });
    await client.convertCurrency({ from: "EUR", to: "USD" });
    const url = new URL(calls[0]?.url ?? "");
    expect([...url.searchParams.keys()].sort()).toEqual(["from", "to"]);
  });

  test("listCountryCurrencies and listDigitalCurrencies hit their own paths", async () => {
    const { fetch, calls } = mockFetch(() => json([{ code: "USD", name: "Dollar" }]));
    const client = new OrchidClient({ fetch });
    const countries = await client.listCountryCurrencies({ language: "EN" });
    const digital = await client.listDigitalCurrencies();
    expect(Array.isArray(countries)).toBe(true);
    expect(Array.isArray(digital)).toBe(true);
    expect(calls).toHaveLength(2);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/api/v1/country/currencies");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("language")).toBe("EN");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe("/api/v1/digital/currencies");
    expect(new URL(calls[1]?.url ?? "").searchParams.has("language")).toBe(false);
  });

  test("getHistory sends the UTC date and honours a custom baseUrl", async () => {
    const payload = { from: "EUR", date: "2018-06-20", result: { USD: 1.16 } };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/api/" });
    const result = await client.getHistory({
      from: "EUR",
      to: "USD,GBP",
      date: "2018-06-20",
      amount: "1",
      decimalPlaces: 4,
    });
    expect(result.date).toBe("2018-06-20");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/history");
    expect(url.searchParams.get("date")).toBe("2018-06-20");
    expect(url.searchParams.get("to")).toBe("USD,GBP");
    expect(url.searchParams.get("decimal_places")).toBe("4");
  });

  test("getHistory rejects a malformed date before any request", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    const error = await client.getHistory({ from: "EUR", to: "USD", date: "20-06-2018" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(422);
    }
    expect(calls).toHaveLength(0);
  });

  test("surfaces 422 parameter errors as ApiError without retrying", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "Parameter value syntax error" }, 422));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    const error = await client.convertCurrency({ from: "EUR", to: "USD" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(422);
      expect(error.body).toEqual({ message: "Parameter value syntax error" });
    }
    expect(calls).toHaveLength(1);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ result: { USD: 1 } })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.convertCurrency({ from: "EUR", to: "USD" })).resolves.toEqual({ result: { USD: 1 } });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listDigitalCurrencies().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
    }
    expect(calls).toHaveLength(2);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listCountryCurrencies()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.convertCurrency({ from: "EUR", to: "USD" }, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects unsupported base URL protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/convert")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Evil": "a\r\nb" } });
    await expect(client.convertCurrency({ from: "EUR", to: "USD" })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      "GET /convert",
      "GET /country/currencies",
      "GET /digital/currencies",
      "GET /history",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("convert_currency handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ from: "EUR", result: { USD: 1.1 } }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "convert_currency");
    if (!tool) {
      throw new Error("convert_currency tool missing");
    }
    const result = await tool.handler({ from: "EUR", to: "USD", amount: "2" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"from\":\"EUR\",\"result\":{\"USD\":1.1}}");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("amount")).toBe("2");
  });

  test("currency_history validates input and forwards the date", async () => {
    const { fetch, calls } = mockFetch(() => json({ date: "2018-06-20", result: { USD: 1.16 } }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("currency_history", { from: "EUR", to: "USD", date: "yesterday" });
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool("currency_history", { from: "EUR", to: "USD", date: "2018-06-20" });
    expect(ok.isError).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").searchParams.get("date")).toBe("2018-06-20");
  });

  test("list_country_currencies reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "boom" }, 500));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const failure = await server.callTool("list_country_currencies", {});
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("500:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(4);
  });
});
