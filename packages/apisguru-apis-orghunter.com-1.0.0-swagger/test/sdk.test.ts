import { describe, expect, test } from "bun:test";
import { ApiError, OrgHunterClient, SDK_ENDPOINTS, createClient } from "../src/client.js";
import {
  CategoriesInput,
  CharitySearchInput,
  MCP_TOOLS,
  createCharityBasicTool,
  createCharitySearchTool,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
}

const CATEGORIES_SAMPLE = {
  code: 200,
  msg: { results: [{ category: "Animal Related", id: 1 }] },
};

const BASIC_SAMPLE = {
  code: 200,
  data: {
    ein: "123456789",
    charityName: "Example Humane Society",
    city: "Miami",
    state: "FL",
    zipCode: "33101",
  },
};

const SEARCH_SAMPLE = {
  code: 200,
  data: [
    { ein: "123456789", charityName: "Example Humane Society" },
    { ein: "987654321", charityName: "Second Example Charity" },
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
  test("SDK_ENDPOINTS covers all six OpenAPI operations", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`).sort();
    expect(keys).toEqual([
      "POST /v1/categories",
      "POST /v1/charitybasic",
      "POST /v1/charityfinancial",
      "POST /v1/charitygeolocation",
      "POST /v1/charitypremium",
      "POST /v1/charitysearch",
    ]);
    for (const entry of SDK_ENDPOINTS) {
      expect(typeof entry.operationId).toBe("string");
      expect(entry.operationId.length).toBeGreaterThan(0);
    }
  });

  test("MCP_TOOLS mirrors every SDK endpoint with a schema and handler", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    for (const endpoint of SDK_ENDPOINTS) {
      const tool = MCP_TOOLS.find((entry) => entry.method === endpoint.method && entry.path === endpoint.path);
      expect(tool).toBeDefined();
      expect(typeof tool?.handler).toBe("function");
      expect(typeof tool?.inputSchema.safeParse).toBe("function");
      expect(tool?.operationId).toBe(endpoint.operationId);
    }
    expect(findTool("get_charity_search")?.path).toBe("/v1/charitysearch");
  });
});

describe("OrgHunterClient", () => {
  test("getCategories posts to /v1/categories with the user_key query parameter", async () => {
    const mock = makeFetch([jsonResponse(CATEGORIES_SAMPLE)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getCategories({ apiKey: "secret-key" });

    expect(result).toEqual(CATEGORIES_SAMPLE);
    const call = mock.calls[0];
    expect(call?.method).toBe("POST");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("http://data.orghunter.com");
    expect(url.pathname).toBe("/v1/categories");
    expect(url.searchParams.get("user_key")).toBe("secret-key");
  });

  test("getCharityBasic forwards the ein and parses the payload", async () => {
    const mock = makeFetch([jsonResponse(BASIC_SAMPLE)]);
    const client = new OrgHunterClient({ fetch: mock.fetch, baseUrl: "https://example.test" });
    const result = await client.getCharityBasic({ apiKey: "k", ein: "123456789" });

    expect(result).toEqual(BASIC_SAMPLE);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.searchParams.get("ein")).toBe("123456789");
  });

  test("getCharitySearch forwards every documented search filter", async () => {
    const mock = makeFetch([jsonResponse(SEARCH_SAMPLE)]);
    const client = createClient({ fetch: mock.fetch });
    await client.getCharitySearch({
      apiKey: "k",
      ein: "123456789",
      searchTerm: "humane society",
      city: "Miami",
      state: "FL",
      zipCode: "33101",
      category: "1",
      eligible: "1",
      start: "0",
      rows: "20",
    });

    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/charitysearch");
    expect(url.searchParams.get("searchTerm")).toBe("humane society");
    expect(url.searchParams.get("city")).toBe("Miami");
    expect(url.searchParams.get("state")).toBe("FL");
    expect(url.searchParams.get("zipCode")).toBe("33101");
    expect(url.searchParams.get("category")).toBe("1");
    expect(url.searchParams.get("eligible")).toBe("1");
    expect(url.searchParams.get("start")).toBe("0");
    expect(url.searchParams.get("rows")).toBe("20");
  });

  test("retries a 429 response and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse(BASIC_SAMPLE),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.getCharityPremium({ apiKey: "k", ein: "123456789" });

    expect(result).toEqual(BASIC_SAMPLE);
    expect(mock.calls.length).toBe(2);
  });

  test("retries a 503 response before giving up", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse(BASIC_SAMPLE),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.getCharityFinancial({ apiKey: "k", ein: "123456789" });

    expect(result).toEqual(BASIC_SAMPLE);
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 404 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: "not found" }, 404)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.getCharityGeoLocation({ apiKey: "k", ein: "1" })).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.getCategories({ apiKey: "k" })).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects a missing api key before issuing a request", async () => {
    const mock = makeFetch([jsonResponse(CATEGORIES_SAMPLE)]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.getCategories({ apiKey: "" })).rejects.toThrow("apiKey is required");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects header values containing CRLF sequences", async () => {
    const mock = makeFetch([jsonResponse(CATEGORIES_SAMPLE)]);
    const client = createClient({
      fetch: mock.fetch,
      headers: { "X-Trace": "value\r\nInjected: 1" },
    });

    await expect(client.getCategories({ apiKey: "k" })).rejects.toThrow("Invalid CRLF sequence in header value");
    expect(mock.calls.length).toBe(0);
  });
});

describe("MCP tool handlers", () => {
  test("get_charity_search handler validates input and calls the SDK client", async () => {
    const mock = makeFetch([jsonResponse(SEARCH_SAMPLE)]);
    const tool = createCharitySearchTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({ apiKey: "k", searchTerm: "humane", rows: "5" });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result).toEqual(SEARCH_SAMPLE);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.searchParams.get("searchTerm")).toBe("humane");
    expect(url.searchParams.get("rows")).toBe("5");
  });

  test("get_charity_basic handler reaches the charitybasic endpoint", async () => {
    const mock = makeFetch([jsonResponse(BASIC_SAMPLE)]);
    const tool = createCharityBasicTool({ fetch: mock.fetch });
    const result = await tool.handler({ apiKey: "k", ein: "123456789" });

    expect(result).toEqual(BASIC_SAMPLE);
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe("/v1/charitybasic");
  });

  test("schemas reject an empty api key", () => {
    expect(CategoriesInput.safeParse({ apiKey: "" }).success).toBe(false);
    expect(CharitySearchInput.safeParse({ apiKey: "" }).success).toBe(false);
  });

  test("schemas reject unknown properties", () => {
    expect(CategoriesInput.safeParse({ apiKey: "k", unexpected: true }).success).toBe(false);
    expect(CharitySearchInput.safeParse({ apiKey: "k", unknownFilter: "x" }).success).toBe(false);
  });
});
