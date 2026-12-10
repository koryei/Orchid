import { describe, expect, test } from "bun:test";
import {
  ApiError,
  MarketIntelligenceClient,
  SDK_ENDPOINTS,
  createClient,
} from "../src/client.js";
import {
  ContentProSearchInput,
  ContentProSimilarTextInput,
  MCP_TOOLS,
  SearchInput,
  SimilarInput,
  createSearchTool,
  createSimilarTool,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  body?: string;
}

const CONTENT_PRO_SAMPLE = {
  calls_per_month: "0",
  count_remaining: "1000",
  renewal_date: "2024-01-01",
  data: [
    {
      article: { link: "https://example.com/a", pubdate: "2023-05-01", title: "Cloud" },
      company: { companyName: "Acme", website: "acme.com", industry: "Cloud" },
      snippets: { description: ["desc"], text: ["text"], title: ["title"] },
    },
  ],
};

const SEARCH_SAMPLE = {
  calls_per_month: "0",
  count_remaining: "999",
  renewal_date: "2024-01-01",
  companies: [
    { companyName: "Acme", website: "acme.com", snippets: [{ text: ["snippet"] }] },
  ],
};

const SIMILAR_SAMPLE = {
  calls_per_month: "0",
  count_remaining: "998",
  renewal_date: "2024-01-01",
  input_company: { companyName: "IBM", website: "ibm.com", country: "US" },
  companies: [{ companyName: "Acme", website: "acme.com", employee: "50" }],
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
    const call: RecordedCall = { url: String(input), method: init?.method ?? "GET" };
    if (typeof init?.body === "string") {
      call.body = init.body;
    }
    calls.push(call);
    return queue.shift() ?? jsonResponse({ error: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS covers all four OpenAPI operations", () => {
    expect(SDK_ENDPOINTS.length).toBe(4);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`).sort();
    expect(keys).toEqual([
      "GET /contentpro-search",
      "GET /search",
      "GET /similar",
      "POST /contentpro-similar-text",
    ]);
    for (const entry of SDK_ENDPOINTS) {
      expect(typeof entry.operationId).toBe("string");
      expect(entry.operationId.length).toBeGreaterThan(0);
    }
  });

  test("MCP_TOOLS covers all four OpenAPI operations with schema and handler", () => {
    expect(MCP_TOOLS.length).toBe(4);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
    }
    expect(findTool("search_companies")?.path).toBe("/search");
    expect(findTool("similar_companies")?.method).toBe("GET");
    expect(findTool("contentpro_similar_text")?.method).toBe("POST");
    expect(findTool("contentpro_search")?.path).toBe("/contentpro-search");
  });
});

describe("MarketIntelligenceClient", () => {
  test("search sends terms and page as query parameters", async () => {
    const mock = makeFetch([jsonResponse(SEARCH_SAMPLE)]);
    const client = createClient({ fetch: mock.fetch, apiKey: "secret" });
    const result = await client.search({ terms: "cloud,security", page: "2" });

    expect(result.companies?.[0]?.companyName).toBe("Acme");
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://api.byautomata.io");
    expect(url.pathname).toBe("/search");
    expect(url.searchParams.get("terms")).toBe("cloud,security");
    expect(url.searchParams.get("page")).toBe("2");
  });

  test("similar sends the link parameter and parses input_company", async () => {
    const mock = makeFetch([jsonResponse(SIMILAR_SAMPLE)]);
    const client = new MarketIntelligenceClient({ fetch: mock.fetch, baseUrl: "https://example.test" });
    const result = await client.similar({ link: "ibm.com" });

    expect(result.input_company?.website).toBe("ibm.com");
    expect(result.companies?.[0]?.employee).toBe("50");
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/similar");
    expect(url.searchParams.get("link")).toBe("ibm.com");
    expect(url.searchParams.has("page")).toBe(false);
  });

  test("contentProSearch forwards terms and parses articles", async () => {
    const mock = makeFetch([jsonResponse(CONTENT_PRO_SAMPLE)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.contentProSearch({ terms: "cloud computing" });

    expect(result.data?.[0]?.article?.title).toBe("Cloud");
    expect(result.data?.[0]?.snippets?.text).toEqual(["text"]);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/contentpro-search");
    expect(url.searchParams.get("terms")).toBe("cloud computing");
  });

  test("contentProSimilarText posts a JSON body", async () => {
    const mock = makeFetch([jsonResponse(CONTENT_PRO_SAMPLE)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.contentProSimilarText({ text: "some sample text" });

    expect(result.count_remaining).toBe("1000");
    const call = mock.calls[0];
    expect(call?.method).toBe("POST");
    expect(call?.body).toBe(JSON.stringify({ text: "some sample text" }));
  });

  test("retries a 429 response with Retry-After and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse(SEARCH_SAMPLE),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.search({ terms: "cloud" });

    expect(result.count_remaining).toBe("999");
    expect(mock.calls.length).toBe(2);
  });

  test("retries a 503 response before giving up", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse(SIMILAR_SAMPLE),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.similar({ link: "ibm.com" });

    expect(result.companies?.length).toBe(1);
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 403 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: "invalid key" }, 403)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.search({ terms: "cloud" })).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.similar({ link: "ibm.com" })).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects a missing required parameter before issuing a request", async () => {
    const mock = makeFetch([jsonResponse(SEARCH_SAMPLE)]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.search({ terms: "" })).rejects.toThrow("terms is required");
    await expect(client.similar({ link: "" })).rejects.toThrow("link is required");
    await expect(client.contentProSimilarText({ text: "" })).rejects.toThrow("text is required");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects header values containing CRLF", async () => {
    const mock = makeFetch([jsonResponse(SEARCH_SAMPLE)]);
    const client = createClient({ fetch: mock.fetch, headers: { "x-api-key": "bad\r\nvalue" } });

    await expect(client.search({ terms: "cloud" })).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP tool handlers", () => {
  test("search_companies handler validates input and calls the SDK client", async () => {
    const mock = makeFetch([jsonResponse(SEARCH_SAMPLE)]);
    const tool = createSearchTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({ terms: "cloud", page: "1" });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.companies?.[0]?.website).toBe("acme.com");
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.searchParams.get("page")).toBe("1");
  });

  test("similar_companies handler posts nothing and parses the response", async () => {
    const mock = makeFetch([jsonResponse(SIMILAR_SAMPLE)]);
    const tool = createSimilarTool({ fetch: mock.fetch });
    const result = await tool.handler({ link: "ibm.com" });

    expect(result.input_company?.companyName).toBe("IBM");
    expect(mock.calls[0]?.method).toBe("GET");
  });

  test("schemas reject empty strings and unknown properties", () => {
    expect(ContentProSearchInput.safeParse({ terms: "" }).success).toBe(false);
    expect(ContentProSearchInput.safeParse({ terms: "cloud", extra: true }).success).toBe(false);
    expect(ContentProSimilarTextInput.safeParse({ text: "" }).success).toBe(false);
    expect(SearchInput.safeParse({ terms: "cloud" }).success).toBe(true);
    expect(SearchInput.safeParse({}).success).toBe(false);
    expect(SimilarInput.safeParse({ link: "ibm.com", page: "0" }).success).toBe(true);
    expect(SimilarInput.safeParse({ link: "ibm.com", unexpected: 1 }).success).toBe(false);
  });
});
