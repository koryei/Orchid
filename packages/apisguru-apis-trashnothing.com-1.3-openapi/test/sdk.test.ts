import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
}

function mockFetch(handler: (url: URL, call: number) => Response): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers });
    return handler(url, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

const group = { group_id: "46", name: "Ottawa Reuse", identifier: "OttawaReuse", member_count: 4838 };
const post = { post_id: "3171898", title: "Ultrasonic diffuser", type: "offer", user_id: "2933" };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with a unique key", () => {
    expect(SDK_ENDPOINTS).toHaveLength(12);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(12);
    expect(keys).toContain("GET /posts/{post_id}/display");
    expect(keys).toContain("GET /users/{user_id}/posts/search");
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("searchGroups forwards location filters and the API key as query params", async () => {
    const page = { groups: [group], num_groups: 1, num_pages: 1, page: 1, per_page: 20, start_index: 1, end_index: 1 };
    const { fetch, calls } = mockFetch(() => json(page));
    const client = new OrchidClient({ fetch, apiKey: "client-key" });
    const result = await client.searchGroups({ country: "CA", latitude: 45.42, longitude: -75.69, per_page: 20 });
    expect(result.groups).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://trashnothing.com");
    expect(url.pathname).toBe("/api/v1.3/groups");
    expect(url.searchParams.get("country")).toBe("CA");
    expect(url.searchParams.get("latitude")).toBe("45.42");
    expect(url.searchParams.get("per_page")).toBe("20");
    expect(url.searchParams.get("api_key")).toBe("client-key");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("path parameters are encoded and empty query values are dropped", async () => {
    const { fetch, calls } = mockFetch(() => json(group));
    const client = createClient({ fetch, baseUrl: "https://example.test/api/v1.3/" });
    await client.getGroup("a/b c");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/v1.3/groups/a%2Fb%20c");
    expect(url.search).toBe("");
  });

  test("getPosts serialises Date values as ISO 8601 and skips undefined filters", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ posts: [post], group_ids: null, num_posts: 1, num_pages: 1, page: 1, per_page: 20, start_index: 1, end_index: 1 })
    );
    const client = new OrchidClient({ fetch });
    const page = await client.getPosts({
      types: "offer",
      sources: "groups",
      date_min: new Date("2024-05-01T00:00:00.000Z"),
      per_page: 20,
    });
    expect(page.posts).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("types")).toBe("offer");
    expect(url.searchParams.get("sources")).toBe("groups");
    expect(url.searchParams.get("date_min")).toBe("2024-05-01T00:00:00");
    expect(url.searchParams.has("latitude")).toBe(false);
  });

  test("user scoped search endpoints keep the user id in the path", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ posts: [{ ...post, search_title: "diffuser" }], group_ids: [], num_posts: 1, num_pages: 1, page: 1, per_page: 20, start_index: 1, end_index: 1 })
    );
    const client = new OrchidClient({ fetch });
    const page = await client.searchUserPosts("me", { search: "diffuser", types: "offer", sources: "groups" });
    expect(page.posts[0]?.post_id).toBe("3171898");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/v1.3/users/me/posts/search");
    expect(url.searchParams.get("search")).toBe("diffuser");
  });

  test("multiple-by-id endpoints accept comma separated ids", async () => {
    const { fetch, calls } = mockFetch(() => json([group]));
    const client = new OrchidClient({ fetch });
    const groups = await client.getGroupsByIds("46,81");
    expect(groups).toHaveLength(1);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("group_ids")).toBe("46,81");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(post)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getPost("1")).resolves.toEqual(post);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getPost("1").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 404 responses", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "Group not found." }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getGroup("999")).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getPost("1")).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getGroup("1", { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects non-http base URLs and CRLF header injection", async () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/groups")).toThrow(
      "Unsupported protocol"
    );
    const client = new OrchidClient({ headers: { "X-Bad": "a\r\nb" }, fetch: mockFetch(() => json({})).fetch });
    await expect(client.getGroup("1")).rejects.toThrow("CRLF");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_group handler executes the SDK call and returns JSON text", async () => {
    const { fetch } = mockFetch(() => json(group));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_group");
    if (!tool) {
      throw new Error("get_group tool missing");
    }
    const result = await tool.handler({ group_id: "46" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(group);
  });

  test("handlers validate input and report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad key" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_posts", { types: "offer" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_posts", { types: "offer", sources: "groups" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result and listTools covers every endpoint", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
