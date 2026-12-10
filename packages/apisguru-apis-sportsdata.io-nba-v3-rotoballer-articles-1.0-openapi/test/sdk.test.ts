import { describe, expect, test } from "bun:test";
import {
  ApiError,
  RotoBallerArticlesClient,
  SDK_ENDPOINTS,
  createClient,
  type Article,
} from "../src/client.js";
import {
  ListArticlesByDateInput,
  ListArticlesByPlayerInput,
  ListArticlesInput,
  MCP_TOOLS,
  createListArticlesByDateTool,
  createListArticlesByPlayerTool,
  createListArticlesTool,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  subscriptionKey: string | null;
}

const SAMPLE: Article[] = [
  {
    ArticleID: 12345,
    Author: "RotoBaller Staff",
    Content: "Full breakdown of the matchup.",
    Players: [
      { Name: "Jayson Tatum", PlayerID: 10000507, Position: "SF", Team: "BOS", TeamID: 2 },
    ],
    Source: "RotoBaller",
    TermsOfUse: "https://www.rotoballer.com/terms",
    Title: "NBA DFS Picks",
    Updated: "2017-07-31T12:00:00",
    Url: "https://www.rotoballer.com/article/12345",
  },
];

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
    const headers = new Headers(init?.headers);
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      subscriptionKey: headers.get("Ocp-Apim-Subscription-Key"),
    });
    return queue.shift() ?? jsonResponse({ error: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.length).toBe(3);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toContain("GET /{format}/RotoBallerArticles");
    expect(keys).toContain("GET /{format}/RotoBallerArticlesByDate/{date}");
    expect(keys).toContain("GET /{format}/RotoBallerArticlesByPlayerID/{playerid}");
    for (const entry of SDK_ENDPOINTS) {
      expect(typeof entry.operationId).toBe("string");
      expect(entry.operationId.length).toBeGreaterThan(0);
    }
  });

  test("MCP_TOOLS mirrors the SDK endpoint manifest with schemas and handlers", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    for (const endpoint of SDK_ENDPOINTS) {
      const tool = MCP_TOOLS.find(
        (entry) => entry.method === endpoint.method && entry.path === endpoint.path
      );
      expect(tool).toBeDefined();
      expect(typeof tool?.handler).toBe("function");
      expect(typeof tool?.inputSchema.safeParse).toBe("function");
      expect(tool?.operationId).toBe(endpoint.operationId);
    }
    expect(findTool("rotoballer_articles_by_player")?.path).toBe(
      "/{format}/RotoBallerArticlesByPlayerID/{playerid}"
    );
  });
});

describe("RotoBallerArticlesClient", () => {
  test("lists all articles and sends the subscription key header", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const client = createClient({ fetch: mock.fetch, subscriptionKey: "sub-key" });
    const result = await client.listArticles({ format: "json" });

    expect(result.length).toBe(1);
    expect(result[0]?.Title).toBe("NBA DFS Picks");
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    expect(call?.subscriptionKey).toBe("sub-key");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://azure-api.sportsdata.io");
    expect(url.pathname).toBe("/v3/nba/articles-rotoballer/json/RotoBallerArticles");
  });

  test("defaults the format segment to json", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const client = new RotoBallerArticlesClient({ fetch: mock.fetch, baseUrl: "https://example.test" });
    await client.listArticles();

    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/json/RotoBallerArticles");
  });

  test("lists articles by date with the date path segment encoded", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listArticlesByDate({ date: "2017-JUL-31", format: "json" });

    expect(result[0]?.Players?.[0]?.PlayerID).toBe(10000507);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v3/nba/articles-rotoballer/json/RotoBallerArticlesByDate/2017-JUL-31");
  });

  test("lists articles by player id and rejects an empty player id", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listArticlesByPlayer({ playerId: "10000507" });

    expect(result[0]?.Author).toBe("RotoBaller Staff");
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v3/nba/articles-rotoballer/json/RotoBallerArticlesByPlayerID/10000507");

    await expect(client.listArticlesByPlayer({ playerId: "" })).rejects.toThrow("playerId is required");
    expect(mock.calls.length).toBe(1);
  });

  test("retries a 429 response and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse(SAMPLE),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.listArticles();

    expect(result[0]?.ArticleID).toBe(12345);
    expect(mock.calls.length).toBe(2);
  });

  test("retries a 503 response before giving up", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse(SAMPLE),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.listArticles();

    expect(result.length).toBe(1);
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 404 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: "not found" }, 404)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.listArticles()).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.listArticles()).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects an unsupported response format before issuing a request", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.listArticles({ format: "csv" as "json" })).rejects.toThrow(
      "Unsupported response format: csv"
    );
    expect(mock.calls.length).toBe(0);
  });
});

describe("MCP tool handlers", () => {
  test("rotoballer_articles handler validates input and calls the SDK client", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const tool = createListArticlesTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({ format: "json" });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result[0]?.Source).toBe("RotoBaller");
    expect(mock.calls.length).toBe(1);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toContain("/RotoBallerArticles");
  });

  test("rotoballer_articles_by_date tool resolves and executes", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const tool = createListArticlesByDateTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({ date: "2017-SEP-01" });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result[0]?.Url).toContain("rotoballer.com");
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toContain("/RotoBallerArticlesByDate/2017-SEP-01");
  });

  test("rotoballer_articles_by_player tool resolves and executes", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const tool = createListArticlesByPlayerTool({ fetch: mock.fetch, subscriptionKey: "sub-key" });
    const parsed = tool.inputSchema.safeParse({ playerId: "10000507" });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result[0]?.Players?.[0]?.Name).toBe("Jayson Tatum");
    expect(mock.calls[0]?.subscriptionKey).toBe("sub-key");
  });

  test("schemas reject unknown properties and empty identifiers", () => {
    expect(ListArticlesInput.safeParse({ unexpected: true }).success).toBe(false);
    expect(ListArticlesByDateInput.safeParse({ date: "" }).success).toBe(false);
    expect(ListArticlesByPlayerInput.safeParse({ playerId: "" }).success).toBe(false);
    expect(ListArticlesInput.safeParse({ format: "yaml" }).success).toBe(false);
  });
});
