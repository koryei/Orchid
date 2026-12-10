import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  endpointFor,
  pathParameterNames,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools, toToolName } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: unknown;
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
      body: init?.body,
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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with unique keys", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys.length).toBe(84);
    expect(new Set(keys).size).toBe(keys.length);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
    expect(keys).toContain("GET /site.json");
    expect(keys).toContain("PUT /u/{username}/preferences/username.json");
  });

  test("endpointFor resolves operations and pathParameterNames extracts placeholders", () => {
    expect(endpointFor("getTopic")?.path).toBe("/t/{id}.json");
    expect(endpointFor("doesNotExist")).toBeUndefined();
    expect(pathParameterNames("/u/by-external/{provider}/{external_id}.json")).toEqual([
      "provider",
      "external_id",
    ]);
    expect(pathParameterNames("/site.json")).toEqual([]);
  });
});

describe("OrchidClient", () => {
  test("getSite hits /site.json and decodes JSON", async () => {
    const payload = { default_archetype: "regular", uncategorized_category_id: 1 };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const site = await client.getSite();
    expect(site).toEqual(payload);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://discourse.example.com/site.json");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("sends Api-Key and Api-Username headers when configured", async () => {
    const { fetch, calls } = mockFetch(() => json({ groups: [] }));
    const client = createClient({ fetch, apiKey: "secret-key", apiUsername: "system" });
    await client.listGroups();
    expect(calls[0]?.headers.get("Api-Key")).toBe("secret-key");
    expect(calls[0]?.headers.get("Api-Username")).toBe("system");
  });

  test("getTopic interpolates and encodes path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: 42 }));
    const client = new OrchidClient({ fetch, baseUrl: "https://forum.test/api/" });
    await client.getTopic("a/b");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://forum.test");
    expect(url.pathname).toBe("/api/t/a%2Fb.json");
  });

  test("createTopicPostPM sends a JSON body with the right content type", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: 7, topic_id: 3 }));
    const client = new OrchidClient({ fetch });
    const created = await client.createTopicPostPM({ raw: "hello", topic_id: 3 });
    expect(created).toEqual({ id: 7, topic_id: 3 });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.body).toBe(JSON.stringify({ raw: "hello", topic_id: 3 }));
  });

  test("search forwards the q query parameter and page", async () => {
    const { fetch, calls } = mockFetch(() => json({ posts: [] }));
    const client = new OrchidClient({ fetch });
    await client.search("wordpress @scossar", { query: { page: 2 } });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/search.json");
    expect(url.searchParams.get("q")).toBe("wordpress @scossar");
    expect(url.searchParams.get("page")).toBe("2");
  });

  test("GET operations fold a supplied body into the query string", async () => {
    const { fetch, calls } = mockFetch(() => json({ post_stream: { posts: [] } }));
    const client = new OrchidClient({ fetch });
    await client.request("getSpecificPostsFromTopic", {
      path: { id: 5 },
      body: { "post_ids[]": 11 },
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/t/5/posts.json");
    expect(url.searchParams.get("post_ids[]")).toBe("11");
    expect(calls[0]?.body).toBeUndefined();
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ groups: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listGroups()).resolves.toEqual({ groups: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 for idempotent calls and surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getNotifications().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad key" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getUser("blake")).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("keeps non-JSON success payloads as text", async () => {
    const { fetch } = mockFetch(() => new Response("plain text", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getSite()).resolves.toBe("plain text");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getSite({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects missing path parameters and non-http base URLs", async () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.request("getTopic")).rejects.toThrow("Missing path parameter: id");
    const bad = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => bad.buildUrl("/site.json")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Evil": "a\r\nb" } });
    await expect(client.getSite()).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("rejects unknown operation ids", async () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.request("nope" as "getSite")).rejects.toThrow("Unknown operation: nope");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys)).toEqual(
      new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`))
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(toToolName(tool.operationId)).toBe(tool.name);
    }
  });

  test("get_site handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ default_archetype: "regular" }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_site");
    if (tool === undefined) {
      throw new Error("get_site tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"default_archetype":"regular"}');
    expect(calls[0]?.url).toBe("https://discourse.example.com/site.json");
  });

  test("get_topic handler validates path input and forwards it", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: 12 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_topic", { path: {} });
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool("get_topic", { path: { id: 12 } });
    expect(ok.isError).toBeUndefined();
    expect(calls[0]?.url).toBe("https://discourse.example.com/t/12.json");
  });

  test("search handler rejects unknown query fields and surfaces HTTP errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad key" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("search", { query: { nope: 1 } });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("search", { query: { q: "discourse" } });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("create_topic_post_pm handler sends the body", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: 9 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("create_topic_post_pm", { body: { raw: "hi" } });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.body).toBe('{"raw":"hi"}');
  });

  test("unknown tools return an error result and listTools reports every operation", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
