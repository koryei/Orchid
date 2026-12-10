import { describe, expect, test } from "bun:test";
import {
  ApiError,
  MediumClient,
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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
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

const articlePayload = {
  id: "f06086080568",
  title: "4 Tips to Strengthen Your Bonds",
  subtitle: "Re-energize your relationship in the midst of a crisis",
  author: "1985b61817c3",
  publication_id: "e7040e67514c",
  claps: 53,
  voters: 3,
  word_count: 845,
  reading_time: 3.57,
  lang: "en",
  tags: ["relationships"],
  topics: ["mental-health"],
  is_locked: true,
  is_series: false,
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS).toHaveLength(32);
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /",
      "GET /article/{article_id}",
      "GET /article/{article_id}/content",
      "GET /article/{article_id}/fans",
      "GET /article/{article_id}/markdown",
      "GET /article/{article_id}/related",
      "GET /article/{article_id}/responses",
      "GET /latestposts/{topic_slug}",
      "GET /list/{list_id}",
      "GET /list/{list_id}/articles",
      "GET /list/{list_id}/responses",
      "GET /publication/id_for/{publication_slug}",
      "GET /publication/{publication_id}",
      "GET /publication/{publication_id}/articles",
      "GET /publication/{publication_id}/newsletter",
      "GET /related_tags/{tag}",
      "GET /search/articles?query={query}",
      "GET /search/lists?query={query}",
      "GET /search/publications?query={query}",
      "GET /search/tags?query={query}",
      "GET /search/users?query={query}",
      "GET /top_writer/{topic_slug}",
      "GET /topfeeds/{tag}/{mode}",
      "GET /user/id_for/{username}",
      "GET /user/{user_id}",
      "GET /user/{user_id}/articles",
      "GET /user/{user_id}/followers",
      "GET /user/{user_id}/following",
      "GET /user/{user_id}/interests",
      "GET /user/{user_id}/lists",
      "GET /user/{user_id}/publications",
      "GET /user/{user_id}/top_articles",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("MediumClient", () => {
  test("getWelcome hits the root path and sends the RapidAPI headers", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ name: "Medium API", developer: "Nishu Jain", website: "https://mediumapi.com" })
    );
    const client = new MediumClient({ fetch, apiKey: "secret-key", host: "mediumapi.com" });
    const welcome = await client.getWelcome();
    expect(welcome.name).toBe("Medium API");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://mediumapi.com/");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("x-rapidapi-key")).toBe("secret-key");
    expect(calls[0]?.headers.get("x-rapidapi-host")).toBe("mediumapi.com");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("article endpoints address every article path", async () => {
    const { fetch, calls } = mockFetch((url) => {
      if (url.pathname.endsWith("/content")) {
        return json({ content: "Article title\nArticle Content" });
      }
      if (url.pathname.endsWith("/fans")) {
        return json({ article_id: "67fa62fc1971", count: 145, voters: ["fa40650a485"] });
      }
      if (url.pathname.endsWith("/markdown")) {
        return json({ markdown: "# Article title" });
      }
      if (url.pathname.endsWith("/related")) {
        return json({ id: "67fa62fc1971", related_articles: ["f393206c6626"] });
      }
      if (url.pathname.endsWith("/responses")) {
        return json({ id: "67fa62fc1971", responses: ["a9bbc22aa1e6"] });
      }
      return json(articlePayload);
    });
    const client = createClient({ fetch });
    const info = await client.getArticleInfo("f06086080568");
    expect(info.title).toBe("4 Tips to Strengthen Your Bonds");
    await expect(client.getArticleContent("562c5821b5f0")).resolves.toEqual({
      content: "Article title\nArticle Content",
    });
    await expect(client.getArticleFans("67fa62fc1971")).resolves.toEqual({
      article_id: "67fa62fc1971",
      count: 145,
      voters: ["fa40650a485"],
    });
    await expect(client.getArticleMarkdown("67fa62fc1971")).resolves.toEqual({
      markdown: "# Article title",
    });
    await expect(client.getRelatedArticles("67fa62fc1971")).resolves.toEqual({
      id: "67fa62fc1971",
      related_articles: ["f393206c6626"],
    });
    await expect(client.getArticleResponses("67fa62fc1971")).resolves.toEqual({
      id: "67fa62fc1971",
      responses: ["a9bbc22aa1e6"],
    });
    expect(calls.map((call) => new URL(call.url).pathname)).toEqual([
      "/article/f06086080568",
      "/article/562c5821b5f0/content",
      "/article/67fa62fc1971/fans",
      "/article/67fa62fc1971/markdown",
      "/article/67fa62fc1971/related",
      "/article/67fa62fc1971/responses",
    ]);
  });

  test("list and publication endpoints encode path parameters", async () => {
    const { fetch, calls } = mockFetch((url) => {
      if (url.pathname === "/list/38f9e0f9bea6") {
        return json({ id: "38f9e0f9bea6", name: "Medium API", count: 18 });
      }
      if (url.pathname.endsWith("/articles") && url.pathname.startsWith("/list/")) {
        return json({ id: "38f9e0f9bea6", list_articles: ["90a01549d8db"] });
      }
      if (url.pathname.endsWith("/responses")) {
        return json({ id: "38f9e0f9bea6", responses: ["f31a257b42e8"] });
      }
      if (url.pathname.startsWith("/publication/id_for/")) {
        return json({ publication_id: "29038077e4c6", publication_slug: "codex" });
      }
      if (url.pathname.endsWith("/newsletter")) {
        return json({ id: "d710a73cd042", subscribers: 6752 });
      }
      if (url.pathname.endsWith("/articles")) {
        return json({ publication_articles: ["67fa62fc1971"] });
      }
      return json({ id: "98111c9905da", name: "Towards AI", followers: 25260 });
    });
    const client = new MediumClient({ fetch });
    await expect(client.getListInfo("38f9e0f9bea6")).resolves.toEqual({
      id: "38f9e0f9bea6",
      name: "Medium API",
      count: 18,
    });
    await expect(client.getListArticles("38f9e0f9bea6")).resolves.toEqual({
      id: "38f9e0f9bea6",
      list_articles: ["90a01549d8db"],
    });
    await expect(client.getListResponses("38f9e0f9bea6")).resolves.toEqual({
      id: "38f9e0f9bea6",
      responses: ["f31a257b42e8"],
    });
    await expect(client.getPublicationId("codex")).resolves.toEqual({
      publication_id: "29038077e4c6",
      publication_slug: "codex",
    });
    await expect(client.getPublicationInfo("98111c9905da")).resolves.toEqual({
      id: "98111c9905da",
      name: "Towards AI",
      followers: 25260,
    });
    await expect(
      client.getPublicationArticles("98111c9905da", { from: "2023-01-31T13:10:00" })
    ).resolves.toEqual({ publication_articles: ["67fa62fc1971"] });
    await expect(client.getPublicationNewsletter("98111c9905da")).resolves.toEqual({
      id: "d710a73cd042",
      subscribers: 6752,
    });
    const url = new URL(calls[5]?.url ?? "");
    expect(url.pathname).toBe("/publication/98111c9905da/articles");
    expect(url.searchParams.get("from")).toBe("2023-01-31T13:10:00");
  });

  test("search endpoints forward the query string", async () => {
    const { fetch, calls } = mockFetch((url) => {
      const query = url.searchParams.get("query");
      if (url.pathname === "/search/articles") {
        return json({ search_query: query, articles: ["6556feb21311"] });
      }
      if (url.pathname === "/search/lists") {
        return json({ search_query: query, lists: ["a8266c175cda"] });
      }
      if (url.pathname === "/search/publications") {
        return json({ search_query: query, publications: ["8d6b8a439e32"] });
      }
      if (url.pathname === "/search/tags") {
        return json({ search_query: query, tags: ["blockchain-technology"] });
      }
      return json({ search_query: query, users: ["1985b61817c3"] });
    });
    const client = new MediumClient({ fetch });
    await expect(client.searchArticles("startup")).resolves.toEqual({
      search_query: "startup",
      articles: ["6556feb21311"],
    });
    await expect(client.searchLists("artificial intelligence")).resolves.toEqual({
      search_query: "artificial intelligence",
      lists: ["a8266c175cda"],
    });
    await expect(client.searchPublications("mental health")).resolves.toEqual({
      search_query: "mental health",
      publications: ["8d6b8a439e32"],
    });
    await expect(client.searchTags("blockchain")).resolves.toEqual({
      search_query: "blockchain",
      tags: ["blockchain-technology"],
    });
    await expect(client.searchUsers("data engineer")).resolves.toEqual({
      search_query: "data engineer",
      users: ["1985b61817c3"],
    });
    expect(calls.map((call) => new URL(call.url).pathname)).toEqual([
      "/search/articles",
      "/search/lists",
      "/search/publications",
      "/search/tags",
      "/search/users",
    ]);
    expect(new URL(calls[1]?.url ?? "").searchParams.get("query")).toBe("artificial intelligence");
    await expect(client.searchArticles("  ")).rejects.toThrow("must not be empty");
  });

  test("user endpoints decode payloads and forward optional counts", async () => {
    const { fetch, calls } = mockFetch((url) => {
      if (url.pathname.startsWith("/user/id_for/")) {
        return json({ id: "1985b61817c3" });
      }
      if (url.pathname.endsWith("/followers")) {
        return json({ id: "14d5c41e0264", followers: ["105e6602fb79"] });
      }
      if (url.pathname.endsWith("/following")) {
        return json({ id: "14d5c41e0264", following: ["c61f93eeb8a5"] });
      }
      if (url.pathname.endsWith("/interests")) {
        return json({ tags_followed: ["software-engineering"] });
      }
      if (url.pathname.endsWith("/lists")) {
        return json({ user_id: "5142451174a3", lists: ["95b41261bee0"] });
      }
      if (url.pathname.endsWith("/publications")) {
        return json({ user_id: "14d5c41e0264", publications: ["bff2346ccdf1"] });
      }
      if (url.pathname.endsWith("/top_articles")) {
        return json({ associated_articles: ["562c5821b5f0"] });
      }
      if (url.pathname.endsWith("/articles")) {
        return json({ associated_articles: ["562c5821b5f0"] });
      }
      return json({ id: "1985b61817c3", fullname: "Nishu Jain", followers_count: 450 });
    });
    const client = new MediumClient({ fetch });
    await expect(client.getUserId("nishu-jain")).resolves.toEqual({ id: "1985b61817c3" });
    await expect(client.getUserInfo("1985b61817c3")).resolves.toEqual({
      id: "1985b61817c3",
      fullname: "Nishu Jain",
      followers_count: 450,
    });
    await expect(client.getUserArticles("1985b61817c3")).resolves.toEqual({
      associated_articles: ["562c5821b5f0"],
    });
    await expect(client.getUserFollowers("1985b61817c3", { count: 10 })).resolves.toEqual({
      id: "14d5c41e0264",
      followers: ["105e6602fb79"],
    });
    await expect(client.getUserFollowing("14d5c41e0264", { count: 10 })).resolves.toEqual({
      id: "14d5c41e0264",
      following: ["c61f93eeb8a5"],
    });
    await expect(client.getUserInterests("1985b61817c3")).resolves.toEqual({
      tags_followed: ["software-engineering"],
    });
    await expect(client.getUserLists("5142451174a3")).resolves.toEqual({
      user_id: "5142451174a3",
      lists: ["95b41261bee0"],
    });
    await expect(client.getUserPublications("14d5c41e0264")).resolves.toEqual({
      user_id: "14d5c41e0264",
      publications: ["bff2346ccdf1"],
    });
    await expect(client.getUserTopArticles("1985b61817c3")).resolves.toEqual({
      associated_articles: ["562c5821b5f0"],
    });
    expect(new URL(calls[3]?.url ?? "").searchParams.get("count")).toBe("10");
  });

  test("topic, tag and topfeed endpoints forward optional parameters", async () => {
    const { fetch, calls } = mockFetch((url) => {
      if (url.pathname.startsWith("/latestposts/")) {
        return json({ latestposts: ["67fa62fc1971"] });
      }
      if (url.pathname.startsWith("/related_tags/")) {
        return json({ given_tag: "blockchain", related_tags: ["cryptocurrency"] });
      }
      if (url.pathname.startsWith("/top_writer/")) {
        return json({ top_writers: ["1985b61817c3"] });
      }
      return json({ topfeeds: ["b2076afc4930"] });
    });
    const client = new MediumClient({ fetch });
    await expect(client.getLatestPosts("artificial-intelligence")).resolves.toEqual({
      latestposts: ["67fa62fc1971"],
    });
    await expect(client.getRelatedTags("blockchain")).resolves.toEqual({
      given_tag: "blockchain",
      related_tags: ["cryptocurrency"],
    });
    await expect(client.getTopWriters("relationships", { count: 10 })).resolves.toEqual({
      top_writers: ["1985b61817c3"],
    });
    await expect(
      client.getTopfeeds("artificial-intelligence", "new", { after: 10, count: 20 })
    ).resolves.toEqual({ topfeeds: ["b2076afc4930"] });
    const topfeedUrl = new URL(calls[3]?.url ?? "");
    expect(topfeedUrl.pathname).toBe("/topfeeds/artificial-intelligence/new");
    expect(topfeedUrl.searchParams.get("after")).toBe("10");
    expect(topfeedUrl.searchParams.get("count")).toBe("20");
    expect(new URL(calls[2]?.url ?? "").searchParams.get("count")).toBe("10");
  });

  test("rejects path traversal and missing path parameters", () => {
    const client = new MediumClient({ fetch: mockFetch(() => json({})).fetch });
    expect(() => client.buildUrl("/article/{article_id}", { article_id: "../secret" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl("/article/{article_id}", { article_id: "a/b" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl("/user/{user_id}", {})).toThrow("Missing required path parameter");
    expect(() => client.buildUrl("/user/{user_id}", { user_id: "" })).toThrow(
      "Empty path parameter"
    );
  });

  test("rejects unsupported protocols and normalizes the base path", () => {
    expect(() => new MediumClient({ baseUrl: "ftp://example.test" }).buildUrl("/")).toThrow(
      "Unsupported protocol"
    );
    const client = new MediumClient({ baseUrl: "https://example.test/api/" });
    expect(client.buildUrl("/").toString()).toBe("https://example.test/api/");
    expect(
      client.buildUrl("/search/users", {}, { query: "data engineer", empty: "" }).toString()
    ).toBe("https://example.test/api/search/users?query=data+engineer");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ message: "slow down" }, 429, { "Retry-After": "0" })
        : json({ latestposts: [] })
    );
    const client = new MediumClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getLatestPosts("blockchain")).resolves.toEqual({ latestposts: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new MediumClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getUserInfo("1985b61817c3").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "missing" }, 404));
    const client = new MediumClient({ fetch, maxRetries: 3 });
    await expect(client.getListInfo("nope")).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new MediumClient({ fetch, maxRetries: 0 });
    await expect(client.getWelcome()).rejects.toThrow("Malformed JSON response");
  });

  test("forwards custom headers and aborts via the caller signal", async () => {
    const controller = new AbortController();
    const seen: Headers[] = [];
    const fetchImpl: FetchLike = (_input, init) => {
      seen.push(new Headers(init?.headers));
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    };
    const client = new MediumClient({
      fetch: fetchImpl,
      headers: { "X-Trace": "abc" },
      maxRetries: 0,
    });
    await expect(client.getWelcome({ signal: controller.signal })).rejects.toThrow("aborted");
    expect(seen[0]?.get("X-Trace")).toBe("abc");
  });

  test("rejects CRLF header injection", async () => {
    const client = new MediumClient({
      fetch: mockFetch(() => json({})).fetch,
      headers: { "X-Bad": "a\r\nInjected: 1" },
      maxRetries: 0,
    });
    await expect(client.getWelcome()).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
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
      expect(tool.description.length).toBeGreaterThan(20);
    }
  });

  test("get_article_info handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(articlePayload));
    const tools = createMcpTools(new MediumClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_article_info");
    if (!tool) {
      throw new Error("get_article_info tool missing");
    }
    const result = await tool.handler({ article_id: "f06086080568" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").title).toBe("4 Tips to Strengthen Your Bonds");
  });

  test("search_users validates input and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "nope" }, 401));
    const server = createMcpServer(new MediumClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("search_users", { query: "" });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const failure = await server.callTool("search_users", { query: "data engineer" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("get_topfeeds and get_user_followers handlers run end to end", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.startsWith("/topfeeds/")
        ? json({ topfeeds: ["b2076afc4930"] })
        : json({ id: "14d5c41e0264", followers: ["105e6602fb79"] })
    );
    const server = createMcpServer(new MediumClient({ fetch }));
    const feeds = await server.callTool("get_topfeeds", {
      tag: "artificial-intelligence",
      mode: "new",
      count: 20,
    });
    expect(feeds.isError).toBeUndefined();
    expect(JSON.parse(feeds.content[0]?.text ?? "{}").topfeeds).toEqual(["b2076afc4930"]);
    const followers = await server.callTool("get_user_followers", {
      user_id: "1985b61817c3",
      count: 10,
    });
    expect(JSON.parse(followers.content[0]?.text ?? "{}").followers).toEqual(["105e6602fb79"]);
    expect(calls.map((call) => new URL(call.url).pathname)).toEqual([
      "/topfeeds/artificial-intelligence/new",
      "/user/1985b61817c3/followers",
    ]);
    const invalidMode = await server.callTool("get_topfeeds", { tag: "ai", mode: "bogus" });
    expect(invalidMode.isError).toBe(true);
  });

  test("unknown tools return an error result and listTools covers all endpoints", async () => {
    const server = createMcpServer(new MediumClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-medium.com-1.0-openapi");
    expect(server.version).toBe("1.0");
  });
});
