import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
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
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /collection/{id}",
      "GET /collection/{id}/icons",
      "GET /collection/{slug}",
      "GET /collection/{slug}/icons",
      "GET /collections",
      "GET /icon/{id}",
      "GET /icon/{term}",
      "GET /icons/recent_uploads",
      "GET /icons/{term}",
      "GET /oauth/usage",
      "GET /user/{user_id}/collections",
      "GET /user/{user_id}/collections/{slug}",
      "GET /user/{username}/uploads",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.method === "GET" && e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getCollectionById hits /collection/{id} and decodes JSON", async () => {
    const payload = { collection: { id: 7, slug: "weather", name: "Weather" } };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.getCollectionById(7);
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://api.thenounproject.com/collection/7");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getCollectionIconsById forwards limit, offset and page query params", async () => {
    const { fetch, calls } = mockFetch(() => json({ icons: [] }));
    const client = createClient({ fetch });
    await client.getCollectionIconsById(12, { limit: 10, offset: 20, page: 3 });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/collection/12/icons");
    expect(url.searchParams.get("limit")).toBe("10");
    expect(url.searchParams.get("offset")).toBe("20");
    expect(url.searchParams.get("page")).toBe("3");
  });

  test("getCollectionBySlug and getCollectionIconsBySlug encode the slug", async () => {
    const { fetch, calls } = mockFetch(() => json({ ok: true }));
    const client = new OrchidClient({ fetch });
    await client.getCollectionBySlug("home office");
    await client.getCollectionIconsBySlug("home office", { limit: 1 });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/collection/home%20office");
    const second = new URL(calls[1]?.url ?? "");
    expect(second.pathname).toBe("/collection/home%20office/icons");
    expect(second.searchParams.get("limit")).toBe("1");
  });

  test("getAllCollections and getRecentIcons omit unset pagination params", async () => {
    const { fetch, calls } = mockFetch(() => json({ collections: [] }));
    const client = new OrchidClient({ fetch });
    await client.getAllCollections({ offset: 5 });
    await client.getRecentIcons();
    const first = new URL(calls[0]?.url ?? "");
    expect(first.pathname).toBe("/collections");
    expect(first.searchParams.has("limit")).toBe(false);
    expect(first.searchParams.get("offset")).toBe("5");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe("/icons/recent_uploads");
    expect(new URL(calls[1]?.url ?? "").search).toBe("");
  });

  test("getIconById and getIconByTerm map to /icon/{id} and /icon/{term}", async () => {
    const { fetch, calls } = mockFetch(() => json({ icon: { id: 1 } }));
    const client = new OrchidClient({ fetch });
    await client.getIconById(1);
    await client.getIconByTerm("cat");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/icon/1");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe("/icon/cat");
  });

  test("getIconsByTerm sends limit_to_public_domain", async () => {
    const { fetch, calls } = mockFetch(() => json({ icons: [{ id: 3 }] }));
    const client = new OrchidClient({ fetch });
    const result = await client.getIconsByTerm("dog", { limitToPublicDomain: 1, limit: 4 });
    expect(result).toEqual({ icons: [{ id: 3 }] });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/icons/dog");
    expect(url.searchParams.get("limit_to_public_domain")).toBe("1");
    expect(url.searchParams.get("limit")).toBe("4");
  });

  test("getApiQuotaStatus and user endpoints build the documented paths", async () => {
    const { fetch, calls } = mockFetch(() => json({ usage: 1 }));
    const client = new OrchidClient({ fetch });
    await client.getApiQuotaStatus();
    await client.getUserCollections(42);
    await client.getUserCollection(42, "space");
    await client.getUserUploadsWithUser("ada", { page: 2 });
    expect(calls.map((call) => new URL(call.url).pathname)).toEqual([
      "/oauth/usage",
      "/user/42/collections",
      "/user/42/collections/space",
      "/user/ada/uploads",
    ]);
    expect(new URL(calls[3]?.url ?? "").searchParams.get("page")).toBe("2");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ ok: true })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getApiQuotaStatus()).resolves.toEqual({ ok: true });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getApiQuotaStatus().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getIconById(1)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getApiQuotaStatus()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getApiQuotaStatus({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and path traversal", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/collections")).toThrow("Unsupported protocol");
    const safe = new OrchidClient();
    expect(() => safe.getCollectionBySlug("../admin")).toThrow("Invalid path parameter");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_collection_by_id handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ collection: { id: 9 } }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_collection_by_id");
    if (!tool) {
      throw new Error("get_collection_by_id tool missing");
    }
    const result = await tool.handler({ id: 9 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"collection\":{\"id\":9}}");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/collection/9");
  });

  test("get_icons_by_term handler validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_icons_by_term", { term: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_icons_by_term", { term: "cat", limit: 2 });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result and listTools matches MCP_TOOLS", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(MCP_TOOLS.length);
    expect(server.listTools().map((tool) => tool.name)).toEqual(MCP_TOOLS.map((tool) => tool.name));
  });
});
