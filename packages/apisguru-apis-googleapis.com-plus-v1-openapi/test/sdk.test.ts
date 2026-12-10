import { describe, expect, test } from "bun:test";
import { ApiError, PlusClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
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
      "GET /activities",
      "GET /activities/{activityId}",
      "GET /activities/{activityId}/comments",
      "GET /activities/{activityId}/people/{collection}",
      "GET /comments/{commentId}",
      "GET /people",
      "GET /people/{userId}",
      "GET /people/{userId}/activities/{collection}",
      "GET /people/{userId}/people/{collection}",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("PlusClient", () => {
  test("searchActivities forwards query, paging and common params", async () => {
    const payload = { kind: "plus#activityFeed", title: "feed", items: [{ id: "a1" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new PlusClient({ fetch });
    const result = await client.searchActivities({
      query: "space",
      language: "en",
      maxResults: 20,
      orderBy: "recent",
      pageToken: "tok-1",
      key: "api-key",
      prettyPrint: true,
    });
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://www.googleapis.com");
    expect(url.pathname).toBe("/plus/v1/activities");
    expect(url.searchParams.get("query")).toBe("space");
    expect(url.searchParams.get("language")).toBe("en");
    expect(url.searchParams.get("maxResults")).toBe("20");
    expect(url.searchParams.get("orderBy")).toBe("recent");
    expect(url.searchParams.get("pageToken")).toBe("tok-1");
    expect(url.searchParams.get("key")).toBe("api-key");
    expect(url.searchParams.get("prettyPrint")).toBe("true");
  });

  test("getActivity encodes the path parameter and getComment maps oauthToken", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "x" }));
    const client = createClient({ fetch });
    await client.getActivity({ activityId: "z12/abc def", oauthToken: "token" });
    await client.getComment({ commentId: "c-9" });
    const first = new URL(calls[0]?.url ?? "");
    expect(first.pathname).toBe("/plus/v1/activities/z12%2Fabc%20def");
    expect(first.searchParams.get("oauth_token")).toBe("token");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe("/plus/v1/comments/c-9");
  });

  test("listComments, listPeopleByActivity and listPeople build template paths", async () => {
    const { fetch, calls } = mockFetch(() => json({ items: [] }));
    const client = new PlusClient({ fetch });
    await client.listComments({ activityId: "a1", maxResults: 5, sortOrder: "descending" });
    await client.listPeopleByActivity({ activityId: "a1", collection: "plusoners", maxResults: 3 });
    await client.listPeople({ userId: "me", collection: "visible", orderBy: "alphabetical" });
    const paths = calls.map((call) => new URL(call.url).pathname);
    expect(paths).toEqual([
      "/plus/v1/activities/a1/comments",
      "/plus/v1/activities/a1/people/plusoners",
      "/plus/v1/people/me/people/visible",
    ]);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("sortOrder")).toBe("descending");
    expect(new URL(calls[2]?.url ?? "").searchParams.get("orderBy")).toBe("alphabetical");
  });

  test("searchPeople, getPerson and listActivities hit their endpoints", async () => {
    const { fetch, calls } = mockFetch(() => json({ kind: "plus#peopleFeed", items: [] }));
    const client = new PlusClient({ fetch });
    await client.searchPeople({ query: "ada", maxResults: 10 });
    await client.getPerson({ userId: "me" });
    await client.listActivities({ userId: "u1", collection: "public", pageToken: "p2" });
    const paths = calls.map((call) => new URL(call.url).pathname);
    expect(paths).toEqual([
      "/plus/v1/people",
      "/plus/v1/people/me",
      "/plus/v1/people/u1/activities/public",
    ]);
    expect(new URL(calls[2]?.url ?? "").searchParams.get("pageToken")).toBe("p2");
  });

  test("honours a custom baseUrl and omits empty query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new PlusClient({ fetch, baseUrl: "https://proxy.test/plus/v1/" });
    await client.searchPeople({ query: "x", language: "", fields: undefined });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://proxy.test");
    expect(url.pathname).toBe("/plus/v1/people");
    expect([...url.searchParams.keys()]).toEqual(["query"]);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: "quota" }, 429, { "Retry-After": "0" }) : json({ id: "ok" })
    );
    const client = new PlusClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getPerson({ userId: "me" })).resolves.toEqual({ id: "ok" });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: 503, message: "down" } }, 503));
    const client = new PlusClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.searchPeople({ query: "q" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: 503, message: "down" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: 400 } }, 400));
    const client = new PlusClient({ fetch, maxRetries: 3 });
    await expect(client.getActivity({ activityId: "a" })).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new PlusClient({ fetch, maxRetries: 0 });
    await expect(client.getComment({ commentId: "c" })).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new PlusClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getPerson({ userId: "me" }, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported base URL protocols", () => {
    const client = new PlusClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/people")).toThrow("Unsupported protocol");
  });

  test("keeps path traversal and absolute-looking segments on the configured origin", () => {
    const client = new PlusClient({ baseUrl: "https://www.googleapis.com/plus/v1" });
    const traversal = client.buildUrl("/people/../../evil");
    expect(traversal.origin).toBe("https://www.googleapis.com");
    expect(traversal.pathname.startsWith("/")).toBe(true);
    const embedded = client.buildUrl("https://evil.test/steal");
    expect(embedded.origin).toBe("https://www.googleapis.com");
    expect(embedded.hostname).toBe("www.googleapis.com");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new PlusClient({ fetch, headers: { "X-Evil": "a\r\nb" } });
    await expect(client.getPerson({ userId: "me" })).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("rejects missing path parameters", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new PlusClient({ fetch });
    await expect(client.getActivity({ activityId: "" })).rejects.toThrow("Missing required path parameter");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      "GET /activities",
      "GET /activities/{activityId}",
      "GET /activities/{activityId}/comments",
      "GET /activities/{activityId}/people/{collection}",
      "GET /comments/{commentId}",
      "GET /people",
      "GET /people/{userId}",
      "GET /people/{userId}/activities/{collection}",
      "GET /people/{userId}/people/{collection}",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("search_activities handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ items: [{ id: "a1" }] }));
    const tools = createMcpTools(new PlusClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "search_activities");
    if (!tool) {
      throw new Error("search_activities tool missing");
    }
    const result = await tool.handler({ query: "space", maxResults: 5 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"items\":[{\"id\":\"a1\"}]}");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("query")).toBe("space");
  });

  test("list_people handler validates input and forwards collection", async () => {
    const { fetch, calls } = mockFetch(() => json({ items: [] }));
    const server = createMcpServer(new PlusClient({ fetch }));
    const invalid = await server.callTool("list_people", { userId: "me", collection: "nope" });
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool("list_people", { userId: "me", collection: "connected", maxResults: 10 });
    expect(ok.isError).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/plus/v1/people/me/people/connected");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("maxResults")).toBe("10");
  });

  test("get_person handler reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: 500 } }, 500));
    const server = createMcpServer(new PlusClient({ fetch, maxRetries: 0 }));
    const failure = await server.callTool("get_person", { userId: "me" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("500:")).toBe(true);
  });

  test("unknown tools return an error result and listTools covers every endpoint", async () => {
    const server = createMcpServer(new PlusClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.version).toBe("1.0.0");
  });
});
