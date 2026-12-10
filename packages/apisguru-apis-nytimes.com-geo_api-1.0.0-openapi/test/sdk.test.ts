import { describe, expect, test } from "bun:test";
import { ApiError, GeoClient, SDK_ENDPOINTS, createClient } from "../src/client.js";
import { MCP_TOOLS, QueryInput, createQueryTool, findTool } from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
}

const SAMPLE = {
  results: [
    {
      event_id: 12345,
      event_name: "Brooklyn Botanic Garden",
      city: "Brooklyn",
      state: "NY",
      web_description: "A garden in Brooklyn",
      recur_days: ["Saturday", "Sunday"],
      free: false,
      kid_friendly: true,
    },
  ],
};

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
    calls.push({ url: String(input), method: init?.method ?? "GET" });
    return queue.shift() ?? jsonResponse({ error: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS and MCP_TOOLS both cover GET /query.json", () => {
    expect(SDK_ENDPOINTS.length).toBe(1);
    const endpoint = SDK_ENDPOINTS[0];
    expect(endpoint?.method).toBe("GET");
    expect(endpoint?.path).toBe("/query.json");
    expect(typeof endpoint?.operationId).toBe("string");

    const tool = MCP_TOOLS.find((entry) => entry.method === "GET" && entry.path === "/query.json");
    expect(tool).toBeDefined();
    expect(typeof tool?.handler).toBe("function");
    expect(typeof tool?.inputSchema.safeParse).toBe("function");
    expect(findTool("query_geocodes")?.path).toBe("/query.json");
  });
});

describe("GeoClient", () => {
  test("sends supported query parameters to /query.json", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const client = createClient({ fetch: mock.fetch, apiKey: "secret-key" });
    const result = await client.query({
      name: "Brooklyn",
      latitude: "40.65",
      longitude: "-73.95",
      elevation: 12,
      sw: "40.6,-74.0",
      query: "garden",
      filter: "city:Brooklyn",
      dateRange: "2024-01-01:2024-12-31",
      facets: 1,
      sort: "event_name+asc",
      limit: 10,
      offset: 5,
    });

    expect(result.results?.[0]?.event_name).toBe("Brooklyn Botanic Garden");
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://api.nytimes.com");
    expect(url.pathname).toBe("/svc/semantic/v2/geocodes/query.json");
    expect(url.searchParams.get("api-key")).toBe("secret-key");
    expect(url.searchParams.get("name")).toBe("Brooklyn");
    expect(url.searchParams.get("latitude")).toBe("40.65");
    expect(url.searchParams.get("longitude")).toBe("-73.95");
    expect(url.searchParams.get("elevation")).toBe("12");
    expect(url.searchParams.get("sw")).toBe("40.6,-74.0");
    expect(url.searchParams.get("query")).toBe("garden");
    expect(url.searchParams.get("filter")).toBe("city:Brooklyn");
    expect(url.searchParams.get("date_range")).toBe("2024-01-01:2024-12-31");
    expect(url.searchParams.get("facets")).toBe("1");
    expect(url.searchParams.get("sort")).toBe("event_name+asc");
    expect(url.searchParams.get("limit")).toBe("10");
    expect(url.searchParams.get("offset")).toBe("5");
  });

  test("omits undefined parameters and honors a custom base url", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const client = new GeoClient({ fetch: mock.fetch, baseUrl: "https://example.test/base", apiKey: "k" });
    await client.query();

    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/base/query.json");
    expect(url.searchParams.get("api-key")).toBe("k");
    expect(url.searchParams.has("name")).toBe(false);
    expect(url.searchParams.has("offset")).toBe(false);
  });

  test("retries a 429 response and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse(SAMPLE),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.query({ query: "park" });

    expect(result.results?.length).toBe(1);
    expect(mock.calls.length).toBe(2);
  });

  test("retries a 503 response before giving up", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse(SAMPLE),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.query();

    expect(result.results?.[0]?.event_id).toBe(12345);
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 401 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: "invalid key" }, 401)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.query()).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.query()).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects header values containing CRLF sequences", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const client = createClient({ fetch: mock.fetch, headers: { "x-test": "a\r\nb" } });

    await expect(client.query()).rejects.toThrow("Invalid CRLF sequence in header value");
    expect(mock.calls.length).toBe(0);
  });
});

describe("MCP tool handlers", () => {
  test("query_geocodes handler validates input and calls the SDK client", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const tool = createQueryTool({ fetch: mock.fetch, apiKey: "k" });
    const parsed = tool.inputSchema.safeParse({ query: "garden", limit: 3 });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.results?.[0]?.city).toBe("Brooklyn");
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.searchParams.get("query")).toBe("garden");
    expect(url.searchParams.get("limit")).toBe("3");
    expect(url.searchParams.get("api-key")).toBe("k");
  });

  test("QueryInput rejects unknown properties", () => {
    const parsed = QueryInput.safeParse({ unexpected: true });
    expect(parsed.success).toBe(false);
  });

  test("QueryInput rejects an out-of-range facets value", () => {
    const parsed = QueryInput.safeParse({ facets: 2 });
    expect(parsed.success).toBe(false);
  });
});
