import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_SERVER, MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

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
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys).toHaveLength(27);
    expect(keys).toContain("GET /api/Home");
    expect(keys).toContain("GET /api/Posts/Latest/{indexKind}/{indexKey}");
    expect(keys).toContain(
      "GET /api/Newsletters/{newsletterKey}/Editions/{editionKey}/Articles/{articleKey}"
    );
    expect(SDK_ENDPOINTS.every((entry) => entry.method === "GET")).toBe(true);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("homeGet requests /api/Home with the default api-version", async () => {
    const payload = { key: "home", name: "Home", kind: "home" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const home = await client.homeGet();
    expect(home).toEqual(payload);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://news.api.gov.bc.ca");
    expect(url.pathname).toBe("/api/Home");
    expect(url.searchParams.get("api-version")).toBe("1.0");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("ministriesGetOne encodes the path key and honours a custom baseUrl", async () => {
    const { fetch, calls } = mockFetch(() => json({ key: "AG", name: "Attorney General" }));
    const client = createClient({ fetch, baseUrl: "https://example.test/root/" });
    const ministry = await client.ministriesGetOne("Attorney General", "2.0");
    expect(ministry.name).toBe("Attorney General");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/root/api/Ministries/Attorney%20General");
    expect(url.searchParams.get("api-version")).toBe("2.0");
  });

  test("newslettersGetArticle fills three path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ editionName: "Spring", htmlBody: "<p>hi</p>" }));
    const client = new OrchidClient({ fetch });
    const article = await client.newslettersGetArticle("nl-1", "ed-2", "art-3");
    expect(article.editionName).toBe("Spring");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/Newsletters/nl-1/Editions/ed-2/Articles/art-3");
  });

  test("postsGet appends repeated postKeys and omits empty values", async () => {
    const { fetch, calls } = mockFetch(() => json([{ key: "p1" }, { key: "p2" }]));
    const client = new OrchidClient({ fetch });
    const posts = await client.postsGet({ postKeys: ["p1", "p2"] });
    expect(posts).toHaveLength(2);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/Posts");
    expect(url.searchParams.getAll("postKeys")).toEqual(["p1", "p2"]);
    await client.postsGet({});
    const empty = new URL(calls[1]?.url ?? "");
    expect(empty.searchParams.has("postKeys")).toBe(false);
  });

  test("postsGetLatest forwards postKind, count and skip", async () => {
    const { fetch, calls } = mockFetch(() => json([{ key: "p1", kind: "release" }]));
    const client = new OrchidClient({ fetch });
    await client.postsGetLatest("ministries", "AG", { postKind: "releases", count: 10, skip: 5 });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/Posts/Latest/ministries/AG");
    expect(url.searchParams.get("postKind")).toBe("releases");
    expect(url.searchParams.get("count")).toBe("10");
    expect(url.searchParams.get("skip")).toBe("5");
  });

  test("postsGetLatestMediaUri returns a plain string payload", async () => {
    const { fetch } = mockFetch(() => json("https://example.test/media/1"));
    const client = new OrchidClient({ fetch });
    await expect(client.postsGetLatestMediaUri("facebook")).resolves.toBe("https://example.test/media/1");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json([{ key: "AG" }])
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.ministriesGetAll()).resolves.toEqual([{ key: "AG" }]);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.tagsGetAll().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 404 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "missing" }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.slidesGetOne("nope")).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful JSON response", async () => {
    const { fetch } = mockFetch(
      () =>
        new Response("{not-json", {
          status: 200,
          headers: { "Content-Type": "application/json" },
        })
    );
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.themesGetAll()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts through the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.sectorsGetAll("1.0", { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported base URL protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/api/Home")).toThrow("Unsupported protocol");
  });

  test("rejects missing path parameters before fetching", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await expect(client.servicesGetOne("")).rejects.toThrow("Missing path parameter: key");
    expect(calls).toHaveLength(0);
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json([]));
    const client = new OrchidClient({ fetch, headers: { "X-Evil": "a\r\nb" } });
    await expect(client.resourceLinksGetAll()).rejects.toThrow("CRLF header injection blocked");
  });
});

describe("MCP server", () => {
  test("exposes one strict tool per OpenAPI operation", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("all tool names are unique and every operationId matches the manifest", () => {
    const names = MCP_TOOLS.map((tool) => tool.name);
    expect(new Set(names).size).toBe(names.length);
    const manifest = new Map(SDK_ENDPOINTS.map((entry) => [entry.path, entry.operationId]));
    for (const tool of MCP_TOOLS) {
      expect(tool.operationId).toBe(manifest.get(tool.path) ?? "");
    }
  });

  test("home_get handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ key: "home", name: "Home" }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "home_get");
    if (!tool) {
      throw new Error("home_get tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"key\":\"home\",\"name\":\"Home\"}");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/api/Home");
  });

  test("posts_get_all_keys validates input and forwards paging", async () => {
    const { fetch, calls } = mockFetch(() => json([{ key: "k1", value: "v1" }]));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("posts_get_all_keys", { indexKind: "home" });
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool("posts_get_all_keys", {
      indexKind: "ministries",
      indexKey: "AG",
      postKind: "stories",
      count: 3,
      skip: 1,
    });
    expect(ok.isError).toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/Posts/Keys/ministries/AG");
    expect(url.searchParams.get("postKind")).toBe("stories");
    expect(url.searchParams.get("count")).toBe("3");
    expect(url.searchParams.get("skip")).toBe("1");
  });

  test("newsletters_get_image handler reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "boom" }, 500));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const failure = await server.callTool("newsletters_get_image", { guid: "abc" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("500:")).toBe(true);
  });

  test("unknown tools return an error result and listTools matches the catalogue", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(27);
    expect(MCP_SERVER.name).toBe("apisguru-apis-gov.bc.ca-news-1.0-openapi");
    expect(MCP_SERVER.version).toBe("1.0.0");
  });
});
