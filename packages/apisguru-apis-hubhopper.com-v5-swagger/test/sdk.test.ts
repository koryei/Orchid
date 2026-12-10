import { describe, expect, test } from "bun:test";
import {
  ApiError,
  HubhopperClient,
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
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /categories",
      "GET /categories/{categoryId}",
      "GET /categories/{categoryId}/podcasts",
      "GET /podcasts",
      "GET /podcasts/{podcastId}",
      "GET /podcasts/{podcastId}/episodes",
      "GET /util/languages",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("HubhopperClient", () => {
  test("getCategories sends pagination and auth headers", async () => {
    const payload = { categories: [{ id: 1, name: "Comedy", url: "comedy" }], page: 1, pageSize: 10, total: 1 };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new HubhopperClient({ fetch, apiKey: "k-123", partnerId: "p-9" });
    const result = await client.getCategories({ page: 1, pageSize: 10 });
    expect(result).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/partner/categories");
    expect(url.searchParams.get("page")).toBe("1");
    expect(url.searchParams.get("pageSize")).toBe("10");
    expect(calls[0]?.headers.get("x-api-key")).toBe("k-123");
    expect(calls[0]?.headers.get("hhPartnerId")).toBe("p-9");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getCategory encodes the path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ category: { id: 7, name: "News" } }));
    const client = createClient({ fetch });
    const result = await client.getCategory("7");
    expect(result.category?.name).toBe("News");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/partner/categories/7");
  });

  test("getCategoryPodcasts forwards filters and order", async () => {
    const { fetch, calls } = mockFetch(() => json({ podcasts: [], total: 0 }));
    const client = new HubhopperClient({ fetch });
    await client.getCategoryPodcasts("3", { order: "newest", filters: '{"lang":["en"]}' });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/partner/categories/3/podcasts");
    expect(url.searchParams.get("order")).toBe("newest");
    expect(url.searchParams.get("filters")).toBe('{"lang":["en"]}');
  });

  test("getPodcasts and getPodcast and getPodcastEpisodes hit their paths", async () => {
    const { fetch, calls } = mockFetch((url) => {
      if (url.pathname.endsWith("/episodes")) {
        return json({ episodes: [{ episodeId: 5, title: "Ep" }] });
      }
      if (url.pathname.endsWith("/podcasts/42")) {
        return json({ podcast: { podcastId: 42, title: "Show" } });
      }
      return json({ podcasts: [{ podcastId: 42, title: "Show" }] });
    });
    const client = new HubhopperClient({ fetch });
    const list = await client.getPodcasts({ page: "2" });
    const single = await client.getPodcast("42");
    const episodes = await client.getPodcastEpisodes("42", { pageSize: 5 });
    expect(list.podcasts?.[0]?.title).toBe("Show");
    expect(single.podcast?.podcastId).toBe(42);
    expect(episodes.episodes?.[0]?.episodeId).toBe(5);
    expect(calls.map((c) => new URL(c.url).pathname)).toEqual([
      "/partner/podcasts",
      "/partner/podcasts/42",
      "/partner/podcasts/42/episodes",
    ]);
  });

  test("getLanguages returns the language list", async () => {
    const { fetch, calls } = mockFetch(() => json({ languages: [{ id: 1, code: "en", name: "English" }] }));
    const client = new HubhopperClient({ fetch });
    const result = await client.getLanguages({ pageSize: 50 });
    expect(result.languages?.[0]?.code).toBe("en");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("pageSize")).toBe("50");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ languages: [] })
    );
    const client = new HubhopperClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getLanguages()).resolves.toEqual({ languages: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new HubhopperClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getPodcasts().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 404 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "missing" }, 404));
    const client = new HubhopperClient({ fetch, maxRetries: 3 });
    await expect(client.getPodcast("99")).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new HubhopperClient({ fetch, maxRetries: 0 });
    await expect(client.getCategories()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects path traversal and CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new HubhopperClient({ fetch, maxRetries: 0 });
    await expect(client.getPodcast("../admin")).rejects.toThrow("Invalid podcastId");
    const injecting = new HubhopperClient({ fetch, apiKey: "a\r\nX-Evil: 1", maxRetries: 0 });
    await expect(injecting.getPodcasts()).rejects.toThrow("CRLF");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new HubhopperClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getLanguages({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects non-http base URLs", () => {
    const client = new HubhopperClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/podcasts")).toThrow("Unsupported protocol");
  });
});

describe("MCP server", () => {
  test("exposes one strict tool per OpenAPI operation", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      "GET /categories",
      "GET /categories/{categoryId}",
      "GET /categories/{categoryId}/podcasts",
      "GET /podcasts",
      "GET /podcasts/{podcastId}",
      "GET /podcasts/{podcastId}/episodes",
      "GET /util/languages",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_categories handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ categories: [{ id: 1, name: "Tech" }], total: 1 }));
    const tools = createMcpTools(new HubhopperClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_categories");
    if (!tool) {
      throw new Error("get_categories tool missing");
    }
    const result = await tool.handler({ page: 1 });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").categories[0].name).toBe("Tech");
  });

  test("get_podcasts validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad key" }, 401));
    const server = createMcpServer(new HubhopperClient({ fetch }));
    const invalid = await server.callTool("get_podcasts", { order: "sideways" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_podcasts", { order: "newest" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("path tools require their id and unknown tools error", async () => {
    const { fetch, calls } = mockFetch(() => json({ podcast: { podcastId: 12 } }));
    const server = createMcpServer(new HubhopperClient({ fetch }));
    const missing = await server.callTool("get_podcast", {});
    expect(missing.isError).toBe(true);
    const ok = await server.callTool("get_podcast", { podcastId: "12" });
    expect(ok.isError).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/partner/podcasts/12");
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(7);
  });

  test("get_podcast_episodes and get_languages handlers run", async () => {
    const { fetch } = mockFetch((url) =>
      url.pathname.endsWith("/languages") ? json({ languages: [{ code: "hi" }] }) : json({ episodes: [] })
    );
    const tools = createMcpTools(new HubhopperClient({ fetch }));
    const episodes = tools.find((entry) => entry.name === "get_podcast_episodes");
    const languages = tools.find((entry) => entry.name === "get_languages");
    if (!episodes || !languages) {
      throw new Error("tools missing");
    }
    expect((await episodes.handler({ podcastId: "4" })).isError).toBeUndefined();
    expect(JSON.parse((await languages.handler({})).content[0]?.text ?? "{}").languages[0].code).toBe("hi");
  });
});
