import { describe, expect, test } from "bun:test";
import {
  ApiError,
  CountriesClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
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

const summaries = [
  { countryKey: "US", label: "United States", callingCode: "1" },
  { countryKey: "IN", label: "India", callingCode: "91" },
];

const country = {
  countryKey: "US",
  label: "United States",
  callingCode: "1",
  states: [
    { stateKey: "AZ", label: "Arizona" },
    { stateKey: "CA", label: "California" },
  ],
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /v1/countries",
      "GET /v1/countries/{countryKey}",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("CountriesClient", () => {
  test("getCountries hits /v1/countries with market, sort and order defaults", async () => {
    const { fetch, calls } = mockFetch(() => json(summaries));
    const client = new CountriesClient({ fetch });
    const result = await client.getCountries({ marketId: "en-US" });
    expect(result).toHaveLength(2);
    expect(result[0]?.countryKey).toBe("US");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://api.ote-godaddy.com");
    expect(url.pathname).toBe("/v1/countries");
    expect(url.searchParams.get("marketId")).toBe("en-US");
    expect(url.searchParams.get("sort")).toBe("key");
    expect(url.searchParams.get("order")).toBe("ascending");
    expect(url.searchParams.has("regionTypeId")).toBe(false);
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getCountries forwards region filters and explicit sorting", async () => {
    const { fetch, calls } = mockFetch(() => json(summaries));
    const client = createClient({ fetch });
    await client.getCountries({
      marketId: "es-ES",
      regionTypeId: 2,
      regionName: "Europe",
      sort: "label",
      order: "descending",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("marketId")).toBe("es-ES");
    expect(url.searchParams.get("regionTypeId")).toBe("2");
    expect(url.searchParams.get("regionName")).toBe("Europe");
    expect(url.searchParams.get("sort")).toBe("label");
    expect(url.searchParams.get("order")).toBe("descending");
  });

  test("getCountries validates marketId and region pairing before any request", async () => {
    const { fetch, calls } = mockFetch(() => json(summaries));
    const client = new CountriesClient({ fetch });
    await expect(client.getCountries({ marketId: "  " })).rejects.toThrow("marketId is required");
    await expect(client.getCountries({ marketId: "en US" })).rejects.toThrow("Invalid marketId");
    await expect(client.getCountries({ marketId: "en-US", regionName: "Europe" })).rejects.toThrow(
      "must be provided together"
    );
    await expect(client.getCountries({ marketId: "en-US", regionTypeId: 1 })).rejects.toThrow(
      "must be provided together"
    );
    await expect(
      client.getCountries({ marketId: "en-US", regionTypeId: 1.5, regionName: "Europe" })
    ).rejects.toThrow("must be an integer");
    expect(calls).toHaveLength(0);
  });

  test("getCountry addresses the countryKey path and forwards the market", async () => {
    const { fetch, calls } = mockFetch(() => json([country]));
    const client = new CountriesClient({ fetch });
    const result = await client.getCountry("US", { marketId: "en-US", order: "descending" });
    expect(result[0]?.states?.[1]?.stateKey).toBe("CA");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/countries/US");
    expect(url.searchParams.get("marketId")).toBe("en-US");
    expect(url.searchParams.get("sort")).toBe("key");
    expect(url.searchParams.get("order")).toBe("descending");
  });

  test("rejects invalid country keys and unsafe path parameters", async () => {
    const client = new CountriesClient({ fetch: mockFetch(() => json([])).fetch });
    await expect(client.getCountry("USA1", { marketId: "en-US" })).rejects.toThrow(
      "Invalid countryKey"
    );
    await expect(client.getCountry("", { marketId: "en-US" })).rejects.toThrow(
      "Invalid countryKey"
    );
    expect(() => client.buildUrl("/v1/countries/{countryKey}", { countryKey: "../admin" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl("/v1/countries/{countryKey}", {})).toThrow(
      "Missing required path parameter"
    );
  });

  test("normalizes the base path and blocks non-http protocols", () => {
    expect(() => new CountriesClient({ baseUrl: "ftp://example.test" }).buildUrl("/v1/countries")).toThrow(
      "Unsupported protocol"
    );
    const client = new CountriesClient({ baseUrl: "https://example.test/api/" });
    expect(client.buildUrl("/v1/countries").toString()).toBe("https://example.test/api/v1/countries");
    expect(client.buildUrl("/v1/countries", {}, { marketId: "en-US", empty: "" }).toString()).toBe(
      "https://example.test/api/v1/countries?marketId=en-US"
    );
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "LIMIT", retryAfterSec: 0 }, 429, { "Retry-After": "0" }) : json(summaries)
    );
    const client = new CountriesClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getCountries({ marketId: "en-US" })).resolves.toHaveLength(2);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "SERVER_ERROR", message: "down" }, 503));
    const client = new CountriesClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getCountries({ marketId: "en-US" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "SERVER_ERROR", message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 404 or 422 client errors", async () => {
    const notFound = mockFetch(() => json({ code: "NOT_FOUND", message: "missing" }, 404));
    await expect(
      new CountriesClient({ fetch: notFound.fetch, maxRetries: 3 }).getCountry("ZZ", {
        marketId: "en-US",
      })
    ).rejects.toThrow("HTTP 404");
    expect(notFound.calls).toHaveLength(1);

    const unprocessable = mockFetch(() => json({ code: "INVALID", message: "bad market" }, 422));
    await expect(
      new CountriesClient({ fetch: unprocessable.fetch, maxRetries: 3 }).getCountries({
        marketId: "en-US",
      })
    ).rejects.toThrow("HTTP 422");
    expect(unprocessable.calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    await expect(
      new CountriesClient({ fetch, maxRetries: 0 }).getCountries({ marketId: "en-US" })
    ).rejects.toThrow("Malformed JSON response");
  });

  test("forwards custom headers, rejects CRLF injection and aborts via caller signal", async () => {
    const controller = new AbortController();
    const seen: Headers[] = [];
    const fetchImpl: FetchLike = (_input, init) => {
      seen.push(new Headers(init?.headers));
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    };
    const client = new CountriesClient({
      fetch: fetchImpl,
      headers: { "X-Trace": "abc" },
      maxRetries: 0,
    });
    await expect(client.getCountries({ marketId: "en-US" }, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
    expect(seen[0]?.get("X-Trace")).toBe("abc");

    const injected = new CountriesClient({
      fetch: mockFetch(() => json([])).fetch,
      headers: { "X-Bad": "a\r\nInjected: 1" },
      maxRetries: 0,
    });
    await expect(injected.getCountries({ marketId: "en-US" })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });

  test("aborts a hanging request when the per-attempt timeout elapses", async () => {
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("timeout-aborted")));
      });
    const client = new CountriesClient({ fetch: fetchImpl, timeoutMs: 5, maxRetries: 0 });
    await expect(client.getCountries({ marketId: "en-US" })).rejects.toThrow("timeout-aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    expect(MCP_TOOLS.map((tool) => tool.operationId)).toEqual(
      SDK_ENDPOINTS.map((entry) => entry.operationId)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_countries handler validates input and executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(summaries));
    const tools = createMcpTools(new CountriesClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_countries");
    if (!tool) {
      throw new Error("get_countries tool missing");
    }
    const invalid = await tool.handler({ marketId: "en-US", regionName: "Europe" });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);

    const result = await tool.handler({ marketId: "en-US", sort: "label" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "[]")).toHaveLength(2);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("sort")).toBe("label");
  });

  test("get_country handler runs end to end and reports HTTP failures as tool errors", async () => {
    const ok = createMcpServer(new CountriesClient({ fetch: mockFetch(() => json([country])).fetch }));
    const success = await ok.callTool("get_country", { countryKey: "US", marketId: "en-US" });
    expect(success.isError).toBeUndefined();
    expect(JSON.parse(success.content[0]?.text ?? "[]")[0].states).toHaveLength(2);

    const failing = createMcpServer(
      new CountriesClient({ fetch: mockFetch(() => json({ code: "NOT_FOUND" }, 404)).fetch, maxRetries: 0 })
    );
    const failure = await failing.callTool("get_country", { countryKey: "ZZ", marketId: "en-US" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);

    const invalidKey = await failing.callTool("get_country", { countryKey: "ZZZ9", marketId: "en-US" });
    expect(invalidKey.isError).toBe(true);
  });

  test("unknown tools return an error result and listTools covers all endpoints", async () => {
    const server = createMcpServer(new CountriesClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toBe("Unknown tool: does_not_exist");
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-ote-godaddy.com-countries-1.0.0-openapi");
    expect(server.version).toBe("1.0.0");
  });
});
