import { describe, expect, test } from "bun:test";
import { ApiError, SDK_ENDPOINTS, ShinobiClient, createClient, type FetchLike } from "../src/client.js";
import { MCP_TOOLS, createTools, findTool } from "../src/mcp.js";

interface RecordedCall {
  readonly url: string;
  readonly method: string;
  readonly headers: Headers;
  readonly body: string | undefined;
}

interface MockResponse {
  readonly status?: number;
  readonly body?: unknown;
  readonly headers?: Record<string, string>;
}

function requestUrl(input: string | URL | Request): string {
  if (typeof input === "string") return input;
  if (input instanceof URL) return input.toString();
  return input.url;
}

function createMockFetch(responses: readonly MockResponse[]): {
  fetch: FetchLike;
  calls: RecordedCall[];
} {
  const calls: RecordedCall[] = [];
  let index = 0;
  const fetchImpl: FetchLike = async (input, init) => {
    calls.push({
      url: requestUrl(input),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    const current = responses[Math.min(index, responses.length - 1)] ?? {};
    index += 1;
    const payload = current.body === undefined ? "" : JSON.stringify(current.body);
    return new Response(payload, {
      status: current.status ?? 200,
      headers: { "Content-Type": "application/json", ...(current.headers ?? {}) },
    });
  };
  return { fetch: fetchImpl, calls };
}

const EPISODE = {
  Airdate: "2024-01-05",
  EpisodeNo: "1",
  Season: "1",
  Title: "Pilot",
};

describe("SDK_ENDPOINTS manifest", () => {
  test("declares every operation of the Shinobi specification", () => {
    expect(SDK_ENDPOINTS).toHaveLength(58);
    const keys = new Set(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`));
    expect(keys.size).toBe(58);
    expect(keys.has("GET /Actors/Search/{accesstoken}/{Query}")).toBe(true);
    expect(keys.has("POST /AddActor")).toBe(true);
    expect(keys.has("POST /AddTVShow")).toBe(true);
    expect(keys.has("GET /TV/ByID/{accesstoken}/{imdbID}")).toBe(true);
    expect(keys.has("GET /Trailers/Search/{AccessToken}/{Phrase}")).toBe(true);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.operationId.length).toBeGreaterThan(0);
    }
  });
});

describe("ShinobiClient", () => {
  test("substitutes path parameters and joins the documented base URL", async () => {
    const mock = createMockFetch([{ body: [EPISODE] }]);
    const client = createClient({ fetch: mock.fetch, headers: { "X-Api-Key": "demo" } });

    const episodes = await client.episodesByID("token-123", "tt0903747");

    expect(episodes).toEqual([EPISODE]);
    expect(mock.calls).toHaveLength(1);
    expect(mock.calls[0]?.url).toBe(
      "https://api.hillbillysoftware.com/Episodes/ByID/token-123/tt0903747",
    );
    expect(mock.calls[0]?.method).toBe("GET");
    expect(mock.calls[0]?.headers.get("X-Api-Key")).toBe("demo");
    expect(mock.calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("encodes path segments and appends optional query parameters", async () => {
    const mock = createMockFetch([{ body: [{ imdbID: "tt0903747" }] }]);
    const client = new ShinobiClient({ baseUrl: "https://example.test/root/", fetch: mock.fetch });

    await client.searchImages("token", "Breaking Bad", true);

    expect(mock.calls[0]?.url).toBe(
      "https://example.test/root/Images/Search/token/Breaking%20Bad?Strictmatch=true",
    );
  });

  test("omits undefined query parameters", async () => {
    const mock = createMockFetch([{ body: [] }]);
    const client = createClient({ fetch: mock.fetch });

    await client.searchImages("token", "Dune");

    expect(mock.calls[0]?.url).toBe("https://api.hillbillysoftware.com/Images/Search/token/Dune");
  });

  test("sends JSON bodies for POST operations", async () => {
    const mock = createMockFetch([{ body: { Status: "ok" } }]);
    const client = createClient({ fetch: mock.fetch });

    const result = await client.addActor({ Name: "Ada Lovelace", Gender: "F" });

    expect(result).toEqual({ Status: "ok" });
    expect(mock.calls[0]?.method).toBe("POST");
    expect(mock.calls[0]?.url).toBe("https://api.hillbillysoftware.com/AddActor");
    expect(mock.calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(mock.calls[0]?.body).toBe(JSON.stringify({ Name: "Ada Lovelace", Gender: "F" }));
  });

  test("passes the id query parameter required by the TV by id endpoint", async () => {
    const mock = createMockFetch([{ body: { Title: "The Wire" } }]);
    const client = createClient({ fetch: mock.fetch });

    await client.tvShowByID("token", "tt0306414");

    expect(mock.calls[0]?.url).toBe(
      "https://api.hillbillysoftware.com/TV/ByID/token/tt0306414?id=tt0306414",
    );
  });

  test("rejects path traversal and control characters before any request", async () => {
    const mock = createMockFetch([{ body: [] }]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.episodesByID("token", "../../secrets")).rejects.toThrow("forbidden characters");
    await expect(client.episodesByID("token", "tt\r\n0903747")).rejects.toThrow("forbidden characters");
    await expect(client.episodesByID("token", "   ")).rejects.toThrow("must not be empty");
    expect(mock.calls).toHaveLength(0);
  });

  test("retries on 503 and then succeeds", async () => {
    const mock = createMockFetch([{ status: 503, body: { error: "unavailable" } }, { body: [EPISODE] }]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });

    const episodes = await client.episodesByID("token", "tt0903747");

    expect(episodes).toEqual([EPISODE]);
    expect(mock.calls).toHaveLength(2);
  });

  test("honours Retry-After on 429 responses", async () => {
    const mock = createMockFetch([
      { status: 429, headers: { "Retry-After": "0" }, body: { error: "rate limited" } },
      { body: { Count: 3 } },
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 1 });

    const count = await client.trailerCountByID("token", "tt0903747");

    expect(count).toEqual({ Count: 3 });
    expect(mock.calls).toHaveLength(2);
  });

  test("surfaces non-retryable failures as ApiError", async () => {
    const mock = createMockFetch([{ status: 404, body: { error: "unknown show" } }]);
    const client = createClient({ fetch: mock.fetch, maxRetries: 1 });

    const failure = client.episodesByID("token", "tt0000000");

    await expect(failure).rejects.toBeInstanceOf(ApiError);
    await expect(failure).rejects.toMatchObject({ status: 404, body: { error: "unknown show" } });
    expect(mock.calls).toHaveLength(1);
  });

  test("aborts a hanging request after the timeout", async () => {
    const hangingFetch: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      });
    const client = createClient({ fetch: hangingFetch, timeoutMs: 5, maxRetries: 0 });

    await expect(client.episodesByID("token", "tt0903747")).rejects.toThrow("aborted");
  });

  test("rejects CRLF injection in configured headers", async () => {
    const mock = createMockFetch([{ body: [] }]);
    const client = createClient({ fetch: mock.fetch, headers: { "X-Api-Key": "a\r\nb" } });

    await expect(client.episodesByID("token", "tt0903747")).rejects.toThrow("CRLF");
  });
});

describe("MCP tools", () => {
  test("exposes one tool per OpenAPI operation with a strict schema and executable handler", () => {
    expect(MCP_TOOLS).toHaveLength(58);
    const keys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    expect(keys.size).toBe(58);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(tool.operationId.length).toBeGreaterThan(0);
      expect(tool.description.length).toBeGreaterThan(0);
      expect(tool.inputSchema.safeParse({ unexpected: "value" }).success).toBe(false);
    }
  });

  test("schemas are strict and reject unknown keys", () => {
    const tool = findTool("episodes_by_id");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({ AccessToken: "t", ID: "tt1" }).success).toBe(true);
    expect(tool?.inputSchema.safeParse({ AccessToken: "t", ID: "tt1", extra: 1 }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ AccessToken: "", ID: "tt1" }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ ID: "tt1" }).success).toBe(false);
  });

  test("handler calls the SDK and returns parsed JSON", async () => {
    const mock = createMockFetch([{ body: [EPISODE] }]);
    const tools = createTools({ fetch: mock.fetch });
    const tool = tools.find((candidate) => candidate.name === "episodes_by_id");

    const result = await tool?.handler({ AccessToken: "token", ID: "tt0903747" });

    expect(result).toEqual([EPISODE]);
    expect(mock.calls[0]?.url).toBe("https://api.hillbillysoftware.com/Episodes/ByID/token/tt0903747");
  });

  test("boolean query arguments are forwarded to the SDK", async () => {
    const mock = createMockFetch([{ body: [] }]);
    const tool = createTools({ fetch: mock.fetch }).find((candidate) => candidate.name === "images_search");

    await tool?.handler({ Accesstoken: "token", Query: "Dune", Strictmatch: false });

    expect(mock.calls[0]?.url).toBe(
      "https://api.hillbillysoftware.com/Images/Search/token/Dune?Strictmatch=false",
    );
  });

  test("POST tool validates its body schema and serialises it", async () => {
    const mock = createMockFetch([{ body: { Status: "added" } }]);
    const tool = createTools({ fetch: mock.fetch }).find((candidate) => candidate.name === "add_actor");

    const result = await tool?.handler({ body: { Name: "Ada Lovelace" } });

    expect(result).toEqual({ Status: "added" });
    expect(mock.calls[0]?.method).toBe("POST");
    expect(mock.calls[0]?.body).toBe(JSON.stringify({ Name: "Ada Lovelace" }));
    await expect(tool?.handler({ body: { Unknown: 1 } })).rejects.toThrow();
  });

  test("findTool locates tools by name", () => {
    expect(findTool("tv_show_by_id")?.path).toBe("/TV/ByID/{accesstoken}/{imdbID}");
    expect(findTool("missing_tool")).toBeUndefined();
  });
});
