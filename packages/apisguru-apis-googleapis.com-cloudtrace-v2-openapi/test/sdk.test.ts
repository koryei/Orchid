import { describe, expect, test } from "bun:test";
import {
  ApiError,
  CloudTraceClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type Span,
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

const SAMPLE_SPAN: Span = {
  name: "projects/p1/traces/abc/spans/def",
  spanId: "def",
  displayName: { value: "GET /health" },
  startTime: "2024-01-01T00:00:00Z",
  endTime: "2024-01-01T00:00:01Z",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "POST /v2/{name}",
      "POST /v2/{name}/traces:batchWrite",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("CloudTraceClient", () => {
  test("createSpan posts the span body to /v2/{name} and decodes the response", async () => {
    const { fetch, calls } = mockFetch(() => json(SAMPLE_SPAN));
    const client = new CloudTraceClient({ fetch });
    const created = await client.createSpan({
      name: "projects/p1/traces/abc/spans/def",
      body: SAMPLE_SPAN,
    });
    expect(created).toEqual(SAMPLE_SPAN);
    expect(calls).toHaveLength(1);
    const call = calls[0];
    if (!call) {
      throw new Error("expected one call");
    }
    expect(call.method).toBe("POST");
    expect(call.url).toBe(
      "https://cloudtrace.googleapis.com/v2/projects/p1/traces/abc/spans/def"
    );
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(call.headers.get("Accept")).toBe("application/json");
    expect(JSON.parse(call.body ?? "{}")).toEqual(SAMPLE_SPAN);
  });

  test("batchWrite hits traces:batchWrite and forwards common query params", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = createClient({ fetch, apiKey: "client-key", accessToken: "tok" });
    const result = await client.batchWrite({
      name: "projects/p1",
      body: { spans: [SAMPLE_SPAN] },
      prettyPrint: true,
      fields: "spans",
      quotaUser: "quota",
    });
    expect(result).toEqual({});
    const call = calls[0];
    if (!call) {
      throw new Error("expected one call");
    }
    const url = new URL(call.url);
    expect(url.pathname).toBe("/v2/projects/p1/traces:batchWrite");
    expect(url.searchParams.get("key")).toBe("client-key");
    expect(url.searchParams.get("access_token")).toBe("tok");
    expect(url.searchParams.get("prettyPrint")).toBe("true");
    expect(url.searchParams.get("fields")).toBe("spans");
    expect(url.searchParams.get("quotaUser")).toBe("quota");
    expect(call.headers.get("Authorization")).toBe("Bearer tok");
  });

  test("per-call query overrides the client defaults", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new CloudTraceClient({ fetch, apiKey: "client-key" });
    await client.batchWrite({ name: "projects/p2", key: "call-key", alt: "json", xgafv: "2" });
    const call = calls[0];
    if (!call) {
      throw new Error("expected one call");
    }
    const url = new URL(call.url);
    expect(url.searchParams.get("key")).toBe("call-key");
    expect(url.searchParams.get("alt")).toBe("json");
    expect(url.searchParams.get("$.xgafv")).toBe("2");
    expect(call.body).toBeNull();
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: "slow down" }, 429, { "Retry-After": "0" }) : json({})
    );
    const client = new CloudTraceClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.batchWrite({ name: "projects/p1" })).resolves.toEqual({});
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "down" }, 503));
    const client = new CloudTraceClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.createSpan({ name: "projects/p1/traces/t/spans/s" }).catch(
      (err: unknown) => err
    );
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "bad token" }, 401));
    const client = new CloudTraceClient({ fetch, maxRetries: 3 });
    await expect(client.batchWrite({ name: "projects/p1" })).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new CloudTraceClient({ fetch, maxRetries: 0 });
    await expect(client.batchWrite({ name: "projects/p1" })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new CloudTraceClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.batchWrite({ name: "projects/p1" }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects cross-origin and unsupported base URLs", () => {
    expect(() => new CloudTraceClient({ baseUrl: "ftp://example.test" }).buildUrl("/v2/x")).toThrow(
      "Unsupported protocol"
    );
    expect(() =>
      new CloudTraceClient({ baseUrl: "https://example.test/api" }).buildUrl("/v2/x")
    ).not.toThrow();
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new CloudTraceClient({
      fetch,
      headers: { "X-Test": "value\r\nInjected: 1" },
      maxRetries: 0,
    });
    await expect(client.batchWrite({ name: "projects/p1" })).rejects.toThrow("CRLF");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(["POST /v2/{name}", "POST /v2/{name}/traces:batchWrite"]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("cloudtrace_batch_write_spans handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const tools = createMcpTools(new CloudTraceClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "cloudtrace_batch_write_spans");
    if (!tool) {
      throw new Error("batch write tool missing");
    }
    const result = await tool.handler({
      name: "projects/p1",
      body: { spans: [{ spanId: "s1" }] },
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{}");
    expect(calls).toHaveLength(1);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v2/projects/p1/traces:batchWrite");
  });

  test("cloudtrace_create_span validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: "bad token" }, 401));
    const server = createMcpServer(new CloudTraceClient({ fetch }));
    const invalid = await server.callTool("cloudtrace_create_span", { name: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("cloudtrace_create_span", { name: "projects/p1" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result and listTools covers every operation", async () => {
    const server = createMcpServer(
      new CloudTraceClient({ fetch: mockFetch(() => json({})).fetch })
    );
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(2);
    expect(server.name).toBe("apisguru-apis-googleapis.com-cloudtrace-v2-openapi");
  });
});
