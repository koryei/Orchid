import { describe, expect, test } from "bun:test";
import { ApiError, PubsubClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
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

const EXPECTED_ENDPOINTS: readonly string[] = [
  "GET /v1beta1a/subscriptions",
  "POST /v1beta1a/subscriptions",
  "POST /v1beta1a/subscriptions/acknowledge",
  "POST /v1beta1a/subscriptions/modifyAckDeadline",
  "POST /v1beta1a/subscriptions/modifyPushConfig",
  "POST /v1beta1a/subscriptions/pull",
  "POST /v1beta1a/subscriptions/pullBatch",
  "DELETE /v1beta1a/subscriptions/{subscription}",
  "GET /v1beta1a/subscriptions/{subscription}",
  "GET /v1beta1a/topics",
  "POST /v1beta1a/topics",
  "POST /v1beta1a/topics/publish",
  "POST /v1beta1a/topics/publishBatch",
  "DELETE /v1beta1a/topics/{topic}",
  "GET /v1beta1a/topics/{topic}",
];

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([...EXPECTED_ENDPOINTS]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
    expect(new Set(SDK_ENDPOINTS.map((entry) => entry.operationId)).size).toBe(EXPECTED_ENDPOINTS.length);
  });
});

describe("PubsubClient", () => {
  test("subscriptionsList sends GET with query filters and decodes the response", async () => {
    const payload = { nextPageToken: "next", subscription: [{ name: "sub-a" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new PubsubClient({ fetch });
    const result = await client.subscriptionsList({ maxResults: 5, pageToken: "token", query: "labels.x:y" });
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://pubsub.googleapis.com");
    expect(url.pathname).toBe("/v1beta1a/subscriptions");
    expect(url.searchParams.get("maxResults")).toBe("5");
    expect(url.searchParams.get("pageToken")).toBe("token");
    expect(url.searchParams.get("query")).toBe("labels.x:y");
  });

  test("topicsCreate posts a JSON body and forwards common query params", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "projects/p/topics/t" }));
    const client = createClient({ fetch, apiKey: "client-key", accessToken: "bearer-token" });
    const created = await client.topicsCreate({ name: "projects/p/topics/t" }, { prettyPrint: true, alt: "json" });
    expect(created.name).toBe("projects/p/topics/t");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer bearer-token");
    expect(calls[0]?.body).toBe(JSON.stringify({ name: "projects/p/topics/t" }));
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("key")).toBe("client-key");
    expect(url.searchParams.get("prettyPrint")).toBe("true");
    expect(url.searchParams.get("alt")).toBe("json");
  });

  test("topicsGet encodes nested resource names in the path", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "projects/p/topics/t" }));
    const client = new PubsubClient({ fetch });
    await client.topicsGet("projects/p/topics/t");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1beta1a/topics/projects/p/topics/t");
  });

  test("topicsGet rejects path traversal attempts", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new PubsubClient({ fetch });
    await expect(client.topicsGet("projects/../secrets")).rejects.toThrow(
      "Path traversal is not allowed in path parameters"
    );
  });

  test("subscriptionsDelete issues DELETE and topicsPublish sends the message", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new PubsubClient({ fetch });
    await client.subscriptionsDelete("sub-a");
    await client.topicsPublish({ topic: "projects/p/topics/t", message: { data: "aGk=" } });
    expect(calls[0]?.method).toBe("DELETE");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1beta1a/subscriptions/sub-a");
    expect(calls[1]?.method).toBe("POST");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe("/v1beta1a/topics/publish");
    expect(calls[1]?.body).toBe(JSON.stringify({ topic: "projects/p/topics/t", message: { data: "aGk=" } }));
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: "rate" }, 429, { "Retry-After": "0" }) : json({ topic: [] })
    );
    const client = new PubsubClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.topicsList()).resolves.toEqual({ topic: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError with the parsed body", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "down" } }, 503));
    const client = new PubsubClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.topicsList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { message: "down" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 404 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "missing" } }, 404));
    const client = new PubsubClient({ fetch, maxRetries: 3 });
    await expect(client.topicsGet("missing")).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new PubsubClient({ fetch, maxRetries: 0 });
    await expect(client.topicsList()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new PubsubClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.topicsList({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("buildUrl rejects unsupported protocols and pins protocol-relative paths to the base origin", () => {
    expect(() => new PubsubClient({ baseUrl: "ftp://example.test" }).buildUrl("/v1beta1a/topics")).toThrow(
      "Unsupported protocol"
    );
    const url = new PubsubClient({ baseUrl: "https://example.test" }).buildUrl("//evil.test/v1beta1a/topics");
    expect(url.origin).toBe("https://example.test");
    expect(url.hostname).toBe("example.test");
    expect(url.pathname).toBe("//evil.test/v1beta1a/topics");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new PubsubClient({ fetch, maxRetries: 0, headers: { "X-Trace": "a\r\nInjected: 1" } });
    await expect(client.topicsList()).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one strict Zod tool per OpenAPI operation", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([...EXPECTED_ENDPOINTS]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpectedField: true }).success).toBe(false);
    }
  });

  test("topics_get handler executes the SDK call and returns text content", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "projects/p/topics/t" }));
    const tools = createMcpTools(new PubsubClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "pubsub_topics_get");
    if (!tool) {
      throw new Error("pubsub_topics_get tool missing");
    }
    const result = await tool.handler({ topic: "projects/p/topics/t" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ name: "projects/p/topics/t" }));
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1beta1a/topics/projects/p/topics/t");
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { message: "bad key" } }, 401));
    const server = createMcpServer(new PubsubClient({ fetch }));
    const invalid = await server.callTool("pubsub_topics_create", { body: {} });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("pubsub_topics_create", { body: { name: "projects/p/topics/t" } });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new PubsubClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(EXPECTED_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-googleapis.com-pubsub-v1beta1a-openapi");
  });
});
