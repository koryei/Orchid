import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  fillPath,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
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
      body: typeof init?.body === "string" ? init.body : null,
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
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(71);
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(new Set(keys).size).toBe(71);
    expect(keys).toContain("GET /{username}/feeds/{feed_key}/data/{id}");
    expect(keys).toContain("POST /webhooks/feed/:token/raw");
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });

  test("fillPath substitutes brace and colon placeholders with encoding", () => {
    expect(fillPath("/{username}/feeds/{feed_key}", { username: "ada", feed_key: "temp" })).toBe(
      "/ada/feeds/temp"
    );
    expect(fillPath("/webhooks/feed/:token", { token: "a b/c" })).toBe("/webhooks/feed/a%20b%2Fc");
    expect(() => fillPath("/{username}", {})).toThrow("Missing path parameter: username");
  });
});

describe("OrchidClient", () => {
  test("currentUser sends the API key header and decodes the user record", async () => {
    const user = { id: 1, username: "ada", name: "Ada Lovelace", time_zone: "UTC" };
    const { fetch, calls } = mockFetch(() => json(user));
    const client = new OrchidClient({ fetch, apiKey: "io_key_12345" });
    await expect(client.currentUser()).resolves.toEqual(user);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://io.adafruit.com/api/v2/user");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("X-AIO-Key")).toBe("io_key_12345");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("allData forwards feed path params and query filters", async () => {
    const records = [{ id: "1", value: "42" }];
    const { fetch, calls } = mockFetch(() => json(records));
    const client = createClient({ fetch });
    const result = await client.allData(
      { username: "ada", feed_key: "temp" },
      { query: { limit: 5, include: "value,created_at", start_time: "2024-01-01T00:00:00Z" } }
    );
    expect(result).toEqual(records);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/v2/ada/feeds/temp/data");
    expect(url.searchParams.get("limit")).toBe("5");
    expect(url.searchParams.get("include")).toBe("value,created_at");
    expect(url.searchParams.get("start_time")).toBe("2024-01-01T00:00:00Z");
  });

  test("createData posts a JSON body with content type", async () => {
    const created = { id: "9", value: "65.5" };
    const { fetch, calls } = mockFetch(() => json(created));
    const client = new OrchidClient({ fetch });
    await expect(
      client.createData({ username: "ada", feed_key: "temp" }, { body: { value: "65.5" } })
    ).resolves.toEqual(created);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.body).toBe(JSON.stringify({ value: "65.5" }));
  });

  test("batchCreateData sends an array payload to the batch endpoint", async () => {
    const { fetch, calls } = mockFetch(() => json([{ id: "1" }, { id: "2" }]));
    const client = new OrchidClient({ fetch });
    await client.batchCreateData(
      { username: "ada", feed_key: "temp" },
      { body: [{ value: "1" }, { value: "2" }] }
    );
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/api/v2/ada/feeds/temp/data/batch");
    expect(JSON.parse(calls[0]?.body ?? "[]")).toHaveLength(2);
  });

  test("retainData returns the raw CSV payload instead of parsing JSON", async () => {
    const { fetch } = mockFetch(() => new Response("65.5,40.7,-74.0,10", { status: 200 }));
    const client = new OrchidClient({ fetch });
    await expect(client.retainData({ username: "ada", feed_key: "temp" })).resolves.toBe(
      "65.5,40.7,-74.0,10"
    );
  });

  test("apiKeyInQuery moves the key into the query string", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const client = new OrchidClient({ fetch, apiKey: "k1", apiKeyInQuery: true });
    await client.allFeeds({ username: "ada" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("X-AIO-Key")).toBe("k1");
    expect(calls[0]?.headers.get("X-AIO-Key")).toBeNull();
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json([])
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.allFeeds({ username: "ada" })).resolves.toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.allFeeds({ username: "ada" }).catch((err: unknown) => err);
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
    await expect(client.currentUser()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.allFeeds({ username: "ada" })).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.allFeeds({ username: "ada" }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and CRLF header injection", async () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/user")).toThrow(
      "Unsupported protocol"
    );
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Bad": "a\r\nb" }, maxRetries: 0 });
    await expect(client.currentUser()).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(71);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(71);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected_field: true }).success).toBe(false);
    }
  });

  test("tool names are unique and every endpoint is represented", () => {
    expect(new Set(MCP_TOOLS.map((t) => t.name)).size).toBe(71);
    expect(MCP_TOOLS.map((t) => t.operationId)).toContain("batchCreateGroupFeedData");
  });

  test("all_feeds handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json([{ key: "temp", name: "Temperature" }]));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "all_feeds");
    if (!tool) {
      throw new Error("all_feeds tool missing");
    }
    const result = await tool.handler({ username: "ada" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('[{"key":"temp","name":"Temperature"}]');
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/api/v2/ada/feeds");
  });

  test("create_data validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad key" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("create_data", { username: "ada" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("create_data", {
      username: "ada",
      feed_key: "temp",
      body: { value: "1" },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result and listTools mirrors the catalogue", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(71);
    expect(server.name).toBe("apisguru-apis-adafruit.com-2.0.0-swagger");
  });

  test("permission tool forwards path params to the ACL endpoint", async () => {
    const { fetch, calls } = mockFetch(() => json([{ id: 3, scope: "public" }]));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("all_permissions", {
      username: "ada",
      type: "feed",
      type_id: "42",
    });
    expect(result.isError).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/api/v2/ada/feed/42/acl");
  });
});
