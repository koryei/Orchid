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
  test("covers all 27 OpenAPI operations exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(27);
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(new Set(keys).size).toBe(27);
    expect(keys).toContain("GET /geographies/{geo-id}/media/recent");
    expect(keys).toContain("POST /users/{user-id}/relationship");
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getPopularMedia hits /media/popular and forwards the access token", async () => {
    const { fetch, calls } = mockFetch(() => json({ data: [{ id: "1" }], meta: { code: 200 } }));
    const client = new OrchidClient({ fetch, accessToken: "token-123" });
    const result = await client.getPopularMedia();
    expect(result.data).toEqual([{ id: "1" }]);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.pathname).toBe("/v1/media/popular");
    expect(url.searchParams.get("access_token")).toBe("token-123");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("path parameters are encoded and query parameters forwarded", async () => {
    const { fetch, calls } = mockFetch(() => json({ data: [] }));
    const client = createClient({ fetch });
    await client.getLocationMediaRecent("loc/1", { min_timestamp: 10, max_id: "abc" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/locations/loc%2F1/media/recent");
    expect(url.searchParams.get("min_timestamp")).toBe("10");
    expect(url.searchParams.get("max_id")).toBe("abc");
  });

  test("POST and DELETE methods are used for mutations", async () => {
    const { fetch, calls } = mockFetch(() => json({ meta: { code: 200 } }));
    const client = new OrchidClient({ fetch });
    await client.createMediaComment("m1", "nice");
    await client.deleteMediaComment("m1", "c1");
    await client.createMediaLike("m1");
    await client.deleteMediaLike("m1");
    await client.setUserRelationship("u1", "follow");
    expect(calls.map((c) => c.method)).toEqual(["POST", "DELETE", "POST", "DELETE", "POST"]);
    const commentUrl = new URL(calls[0]?.url ?? "");
    expect(commentUrl.pathname).toBe("/v1/media/m1/comments");
    expect(commentUrl.searchParams.get("text")).toBe("nice");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe("/v1/media/m1/comments/c1");
    expect(new URL(calls[4]?.url ?? "").searchParams.get("action")).toBe("follow");
  });

  test("searchMedia requires coordinates and sends them", async () => {
    const { fetch, calls } = mockFetch(() => json({ data: [] }));
    const client = new OrchidClient({ fetch });
    await client.searchMedia({ lat: 1.5, lng: -2.5, distance: 500 });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/media/search");
    expect(url.searchParams.get("lat")).toBe("1.5");
    expect(url.searchParams.get("lng")).toBe("-2.5");
    expect(url.searchParams.get("distance")).toBe("500");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ meta: { code: 429 } }, 429, { "Retry-After": "0" })
        : json({ data: { name: "snowy", media_count: 3 } })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.getTag("snowy");
    expect(result.data).toEqual({ name: "snowy", media_count: 3 });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ meta: { code: 503 } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getUser("self").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ meta: { code: 503 } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ meta: { code: 400 } }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getSelfFeed()).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getSelfRequestedBy()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getMedia("1", { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects hostile paths and non-http base URLs", () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/tags/search")).toThrow(
      "Unsupported protocol"
    );
    const client = new OrchidClient({ baseUrl: "https://api.instagram.com/v1" });
    expect(() => client.buildUrl("//evil.test/x")).toThrow("Protocol-relative path rejected");
    expect(() => client.buildUrl("/media/../../admin")).toThrow("Path traversal rejected");
    expect(() => client.buildUrl("/media/a\\b")).toThrow("Invalid character in request path");
    expect(client.buildUrl("/tags/search", { q: "snowy" }).toString()).toBe(
      "https://api.instagram.com/v1/tags/search?q=snowy"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(27);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(27);
  });

  test("get_popular_media handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ data: [{ id: "9" }], meta: { code: 200 } }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_popular_media");
    if (!tool) {
      throw new Error("get_popular_media tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"data":[{"id":"9"}],"meta":{"code":200}}');
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ meta: { code: 400 } }, 400));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("create_media_comment", { "media-id": "m1", text: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("create_media_comment", { "media-id": "m1", text: "hi" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("relationship tool rejects unknown actions and accepts valid ones", async () => {
    const { fetch, calls } = mockFetch(() => json({ data: { outgoing_status: "follows" } }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const rejected = await server.callTool("set_user_relationship", { "user-id": "u1", action: "poke" });
    expect(rejected.isError).toBe(true);
    const accepted = await server.callTool("set_user_relationship", { "user-id": "u1", action: "approve" });
    expect(accepted.isError).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").searchParams.get("action")).toBe("approve");
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(27);
  });
});
