import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
      body: typeof init?.body === "string" ? init.body : undefined,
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
  test("covers every OpenAPI operation with a unique method/path pair", () => {
    expect(SDK_ENDPOINTS.length).toBeGreaterThanOrEqual(97);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys).toContain("GET /v1/token");
    expect(keys).toContain("DELETE /v1/denylist/private/{denylist_id}/content");
    expect(keys).toContain("GET /v1/ua/{user_agent_urlencoded}");
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("sends the bearer token and decodes JSON from GET /v1/token", async () => {
    const { fetch, calls } = mockFetch(() => json({ status: "ENABLED", region_id: "dublin" }));
    const client = new OrchidClient({ fetch, apiKey: "secret-key" });
    const result = await client.queryTokenInfo();
    expect(result).toEqual({ status: "ENABLED", region_id: "dublin" });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://dublin.api.threatjammer.com/v1/token");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer secret-key");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("encodes path parameters and pagination query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ self: "x", lists: [] }));
    const client = createClient({ fetch });
    await client.getPrivateDenylistContent("8f14e45f-ceea-467f-a1d0-4f0c2b1a9a01", { page: 3, pageSize: 50 });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/denylist/private/8f14e45f-ceea-467f-a1d0-4f0c2b1a9a01/content");
    expect(url.searchParams.get("page")).toBe("3");
    expect(url.searchParams.get("page_size")).toBe("50");
  });

  test("encodes reserved characters inside path segments", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await client.parseUserAgent("Mozilla/5.0 (X11; Linux x86_64)");
    expect(calls[0]?.url).toContain("/v1/ua/Mozilla%2F5.0%20(X11%3B%20Linux%20x86_64)");
  });

  test("serialises JSON request bodies for POST operations", async () => {
    const { fetch, calls } = mockFetch(() => json({ score: 10, risk: "LOW" }));
    const client = new OrchidClient({ fetch });
    await client.assessIpSet(["1.1.1.1", "8.8.8.8"]);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.body).toBe("[\"1.1.1.1\",\"8.8.8.8\"]");
  });

  test("throws a clear error when a path parameter is missing", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await expect(
      client.request({ method: "GET", path: "/v1/asn/{number}" })
    ).rejects.toThrow("Missing path parameter: number");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ detail: "slow down" }, 429, { "Retry-After": "0" }) : json({ status: "ENABLED" })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.queryTokenInfo()).resolves.toEqual({ status: "ENABLED" });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ detail: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.queryTokenInfo().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ detail: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ detail: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.queryTokenInfo()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.queryTokenInfo()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.queryTokenInfo({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and cross-origin paths", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/v1/token")).toThrow("Unsupported protocol");
    const other = new OrchidClient({ baseUrl: "https://example.test" });
    expect(other.buildUrl("/v1/token").origin).toBe("https://example.test");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas and handlers", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected_field: true, nested: { a: 1 } }).success).toBe(false);
    }
  });

  test("query_token_info handler executes the SDK call and returns text content", async () => {
    const { fetch } = mockFetch(() => json({ status: "ENABLED", region_id: "dublin" }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "query_token_info");
    if (!tool) {
      throw new Error("query_token_info tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"status\":\"ENABLED\",\"region_id\":\"dublin\"}");
  });

  test("path parameters are forwarded to the SDK request", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "dublin" }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("query_asn", { number: 15169 });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.url).toBe("https://dublin.api.threatjammer.com/v1/asn/15169");
  });

  test("body parameters are merged into a single JSON payload", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const server = createMcpServer(new OrchidClient({ fetch }));
    await server.callTool("update_origin_status", {
      query: "https://example.com",
      log_id: "8f14e45f-ceea-467f-a1d0-4f0c2b1a9a01",
      scope: "address",
      status: "block",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("query")).toBe("https://example.com");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      log_id: "8f14e45f-ceea-467f-a1d0-4f0c2b1a9a01",
      scope: "address",
      status: "block",
    });
  });

  test("invalid input and HTTP failures are reported as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ detail: "forbidden" }, 403));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("query_asn", { number: "not-a-number" });
    expect(invalid.isError).toBe(true);
    const forbidden = await server.callTool("query_asn", { number: 1 });
    expect(forbidden.isError).toBe(true);
    expect(forbidden.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("unknown tools return an error result and listTools mirrors the catalogue", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(MCP_TOOLS.length);
    expect(server.name).toBe("apisguru-apis-threatjammer.com-1.2.27-openapi");
  });
});
