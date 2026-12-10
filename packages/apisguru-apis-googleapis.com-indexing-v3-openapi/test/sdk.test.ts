import { describe, expect, test } from "bun:test";
import {
  ApiError,
  IndexingClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type UrlNotificationMetadata,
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
    const headers = new Headers(init?.headers);
    const body = typeof init?.body === "string" ? init.body : null;
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers, body });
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
      "GET /v3/urlNotifications/metadata",
      "POST /v3/urlNotifications:publish",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("IndexingClient", () => {
  test("getMetadata requests the metadata path with the url query parameter", async () => {
    const payload: UrlNotificationMetadata = {
      url: "https://example.com/a",
      latestUpdate: { type: "URL_UPDATED" },
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new IndexingClient({ fetch });
    const result = await client.getMetadata({ url: "https://example.com/a" });
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://indexing.googleapis.com");
    expect(url.pathname).toBe("/v3/urlNotifications/metadata");
    expect(url.searchParams.get("url")).toBe("https://example.com/a");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("forwards every Google system parameter to the query string", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = createClient({ fetch });
    await client.getMetadata({
      url: "https://example.com/b",
      xgafv: "2",
      accessToken: "token-1",
      alt: "json",
      callback: "cb",
      fields: "url",
      key: "api-key",
      oauthToken: "oauth-1",
      prettyPrint: true,
      quotaUser: "quota",
      uploadProtocol: "raw",
      uploadType: "media",
    });
    const params = new URL(calls[0]?.url ?? "").searchParams;
    expect(params.get("$.xgafv")).toBe("2");
    expect(params.get("access_token")).toBe("token-1");
    expect(params.get("alt")).toBe("json");
    expect(params.get("callback")).toBe("cb");
    expect(params.get("fields")).toBe("url");
    expect(params.get("key")).toBe("api-key");
    expect(params.get("oauth_token")).toBe("oauth-1");
    expect(params.get("prettyPrint")).toBe("true");
    expect(params.get("quotaUser")).toBe("quota");
    expect(params.get("upload_protocol")).toBe("raw");
    expect(params.get("uploadType")).toBe("media");
  });

  test("publish POSTs a JSON UrlNotification body and returns the response envelope", async () => {
    const payload = {
      urlNotificationMetadata: {
        url: "https://example.com/c",
        latestUpdate: { url: "https://example.com/c" },
      },
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new IndexingClient({ fetch });
    const result = await client.publish({ body: { url: "https://example.com/c", type: "URL_UPDATED" } });
    expect(result).toEqual(payload);
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v3/urlNotifications:publish");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ url: "https://example.com/c", type: "URL_UPDATED" });
  });

  test("omits undefined and empty query parameters and supports a custom baseUrl", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new IndexingClient({ fetch, baseUrl: "https://proxy.test/api/" });
    await client.getMetadata({ url: "", key: undefined });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://proxy.test");
    expect(url.pathname).toBe("/api/v3/urlNotifications/metadata");
    expect([...url.searchParams.keys()]).toEqual([]);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ message: "slow down" }, 429, { "Retry-After": "0" })
        : json({ url: "https://example.com/d" })
    );
    const client = new IndexingClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getMetadata({ url: "https://example.com/d" })).resolves.toEqual({
      url: "https://example.com/d",
    });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: 503, message: "down" } }, 503));
    const client = new IndexingClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.publish({ body: { url: "https://example.com/e" } }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: 503, message: "down" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: 400, message: "bad url" } }, 400));
    const client = new IndexingClient({ fetch, maxRetries: 3 });
    await expect(client.getMetadata({ url: "not a url" })).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new IndexingClient({ fetch, maxRetries: 0 });
    await expect(client.getMetadata({ url: "https://example.com/f" })).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new IndexingClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getMetadata({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported base URL protocols", () => {
    const client = new IndexingClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/v3/urlNotifications/metadata")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new IndexingClient({ fetch, headers: { "X-Evil": "a\r\nb" } });
    await expect(client.getMetadata({})).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      "GET /v3/urlNotifications/metadata",
      "POST /v3/urlNotifications:publish",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_url_notification_metadata handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ url: "https://example.com/g", latestUpdate: { type: "URL_UPDATED" } })
    );
    const tools = createMcpTools(new IndexingClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_url_notification_metadata");
    if (!tool) {
      throw new Error("get_url_notification_metadata tool missing");
    }
    const result = await tool.handler({ url: "https://example.com/g", alt: "json" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({
      url: "https://example.com/g",
      latestUpdate: { type: "URL_UPDATED" },
    });
    const params = new URL(calls[0]?.url ?? "").searchParams;
    expect(params.get("url")).toBe("https://example.com/g");
    expect(params.get("alt")).toBe("json");
  });

  test("publish_url_notification validates input and forwards the notification body", async () => {
    const { fetch, calls } = mockFetch(() => json({ urlNotificationMetadata: { url: "https://example.com/h" } }));
    const server = createMcpServer(new IndexingClient({ fetch }));
    const invalid = await server.callTool("publish_url_notification", { url: 5 });
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool("publish_url_notification", {
      url: "https://example.com/h",
      type: "URL_DELETED",
    });
    expect(ok.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ url: "https://example.com/h", type: "URL_DELETED" });
  });

  test("publish_url_notification prefers an explicit body resource", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const server = createMcpServer(new IndexingClient({ fetch }));
    const result = await server.callTool("publish_url_notification", {
      body: { url: "https://example.com/i", type: "URL_UPDATED", notifyTime: "2024-01-01T00:00:00Z" },
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      url: "https://example.com/i",
      type: "URL_UPDATED",
      notifyTime: "2024-01-01T00:00:00Z",
    });
  });

  test("get_url_notification_metadata reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: 500, message: "boom" } }, 500));
    const server = createMcpServer(new IndexingClient({ fetch, maxRetries: 0 }));
    const failure = await server.callTool("get_url_notification_metadata", { url: "https://example.com/j" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("500:")).toBe(true);
  });

  test("unknown tools return an error result and listTools covers both operations", async () => {
    const server = createMcpServer(new IndexingClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(2);
  });
});
