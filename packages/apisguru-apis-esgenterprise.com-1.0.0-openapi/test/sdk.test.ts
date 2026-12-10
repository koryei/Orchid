import { describe, expect, test } from "bun:test";
import { ApiError, EsgRatingClient, SDK_ENDPOINTS, createClient } from "../src/client.js";
import { MCP_TOOLS, SearchInput, createSearchTool, findTool } from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
}

const SAMPLE = {
  company_name: "Example Corp",
  environment_score: 61.4,
  governance_score: 72.1,
  last_processing_date: "2023-05-14",
  social_score: 55.8,
  total: 63.1,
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
  test("SDK_ENDPOINTS and MCP_TOOLS both cover GET /search", () => {
    expect(SDK_ENDPOINTS.length).toBe(1);
    const endpoint = SDK_ENDPOINTS[0];
    expect(endpoint?.method).toBe("GET");
    expect(endpoint?.path).toBe("/search");
    expect(typeof endpoint?.operationId).toBe("string");

    const tool = MCP_TOOLS.find((entry) => entry.method === "GET" && entry.path === "/search");
    expect(tool).toBeDefined();
    expect(typeof tool?.handler).toBe("function");
    expect(typeof tool?.inputSchema.safeParse).toBe("function");
    expect(findTool("search_esg_ratings")?.path).toBe("/search");
  });
});

describe("EsgRatingClient", () => {
  test("sends q and token query parameters to the authorization base path", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const client = createClient({ fetch: mock.fetch });
    const page = await client.search({ apiKey: "secret-token", q: "Example Corp" });

    expect(page.rating.company_name).toBe("Example Corp");
    const call = mock.calls[0];
    expect(call).toBeDefined();
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://tf689y3hbj.execute-api.us-east-1.amazonaws.com");
    expect(url.pathname).toBe("/prod/authorization/search");
    expect(url.searchParams.get("q")).toBe("Example Corp");
    expect(url.searchParams.get("token")).toBe("secret-token");
  });

  test("parses the full ESG rating payload", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const client = new EsgRatingClient({ fetch: mock.fetch, baseUrl: "https://example.test" });
    const page = await client.search({ apiKey: "k", q: "EXMPL" });

    expect(page.rating.total).toBe(63.1);
    expect(page.rating.environment_score).toBe(61.4);
    expect(page.rating.social_score).toBe(55.8);
    expect(page.rating.governance_score).toBe(72.1);
    expect(page.rating.last_processing_date).toBe("2023-05-14");
    expect(mock.calls[0]?.url).toStartWith("https://example.test/search?");
  });

  test("exposes the x-next pagination header", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE, 200, { "x-next": "/search?page=2" })]);
    const client = createClient({ fetch: mock.fetch });
    const page = await client.search({ apiKey: "k", q: "Example Corp" });

    expect(page.next).toBe("/search?page=2");
  });

  test("retries a 429 response and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse(SAMPLE),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const page = await client.search({ apiKey: "k", q: "Example Corp" });

    expect(page.rating.company_name).toBe("Example Corp");
    expect(mock.calls.length).toBe(2);
  });

  test("retries a 503 response before giving up", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse(SAMPLE),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    const page = await client.search({ apiKey: "k", q: "Example Corp" });

    expect(page.rating.total).toBe(63.1);
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 404 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: "not found" }, 404)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.search({ apiKey: "k", q: "Example Corp" })).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.search({ apiKey: "k", q: "Example Corp" })).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects a missing token or query before issuing a request", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.search({ apiKey: "", q: "Example Corp" })).rejects.toThrow("apiKey is required");
    await expect(client.search({ apiKey: "k", q: "" })).rejects.toThrow("q is required");
    expect(mock.calls.length).toBe(0);
  });
});

describe("MCP tool handlers", () => {
  test("search_esg_ratings handler validates input and calls the SDK client", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const tool = createSearchTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({ apiKey: "k", q: "EXMPL" });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const page = await tool.handler(parsed.data);
    expect(page.rating.governance_score).toBe(72.1);
    expect(mock.calls.length).toBe(1);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.searchParams.get("q")).toBe("EXMPL");
  });

  test("SearchInput schema rejects an empty query", () => {
    expect(SearchInput.safeParse({ apiKey: "k", q: "" }).success).toBe(false);
  });

  test("SearchInput schema rejects unknown properties", () => {
    expect(SearchInput.safeParse({ apiKey: "k", q: "X", unexpected: true }).success).toBe(false);
  });
});
