import { describe, expect, test } from "bun:test";
import {
  ApiError,
  CloudTraceClient,
  SDK_ENDPOINTS,
  createClient,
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
    const headers = new Headers(init?.headers);
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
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
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /v1/projects/{projectId}/traces",
      "PATCH /v1/projects/{projectId}/traces",
      "GET /v1/projects/{projectId}/traces/{traceId}",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("CloudTraceClient", () => {
  test("listTraces encodes path and query parameters", async () => {
    const payload = { traces: [{ traceId: "abc", projectId: "demo" }], nextPageToken: "next" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new CloudTraceClient({ fetch, apiKey: "client-key", accessToken: "tok" });
    const result = await client.listTraces({
      projectId: "demo/project",
      view: "COMPLETE",
      pageSize: 5,
      filter: "latency:24ms",
      startTime: "2024-01-01T00:00:00Z",
    });
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://cloudtrace.googleapis.com");
    expect(url.pathname).toBe("/v1/projects/demo%2Fproject/traces");
    expect(url.searchParams.get("view")).toBe("COMPLETE");
    expect(url.searchParams.get("pageSize")).toBe("5");
    expect(url.searchParams.get("filter")).toBe("latency:24ms");
    expect(url.searchParams.get("startTime")).toBe("2024-01-01T00:00:00Z");
    expect(url.searchParams.get("key")).toBe("client-key");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer tok");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getTrace fills path templates and forwards google common params", async () => {
    const trace = { traceId: "t1", projectId: "p1", spans: [{ spanId: "1", name: "root" }] };
    const { fetch, calls } = mockFetch(() => json(trace));
    const client = createClient({ fetch, baseUrl: "https://example.test/" });
    const result = await client.getTrace({
      projectId: "p1",
      traceId: "t1",
      prettyPrint: true,
      quotaUser: "user-1",
      xgafv: "2",
    });
    expect(result).toEqual(trace);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/projects/p1/traces/t1");
    expect(url.searchParams.get("prettyPrint")).toBe("true");
    expect(url.searchParams.get("quotaUser")).toBe("user-1");
    expect(url.searchParams.get("$.xgafv")).toBe("2");
  });

  test("patchTraces sends a JSON body and returns the empty message", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new CloudTraceClient({ fetch });
    const result = await client.patchTraces({
      projectId: "p1",
      body: { traces: [{ traceId: "t1", spans: [{ spanId: "1" }] }] },
    });
    expect(result).toEqual({});
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "null")).toEqual({
      traces: [{ traceId: "t1", spans: [{ spanId: "1" }] }],
    });
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: "quota" }, 429, { "Retry-After": "0" }) : json({ traces: [] })
    );
    const client = new CloudTraceClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listTraces({ projectId: "p1" })).resolves.toEqual({ traces: [] });
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError after exhausting retries on 503", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "unavailable" }, 503));
    const client = new CloudTraceClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getTrace({ projectId: "p1", traceId: "t1" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: "unavailable" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry client errors and rejects malformed JSON", async () => {
    const unauthorized = mockFetch(() => json({ error: "bad token" }, 401));
    const client = new CloudTraceClient({ fetch: unauthorized.fetch, maxRetries: 3 });
    await expect(client.listTraces({ projectId: "p1" })).rejects.toThrow("HTTP 401");
    expect(unauthorized.calls).toHaveLength(1);

    const broken = mockFetch(() => new Response("{not-json", { status: 200 }));
    const brokenClient = new CloudTraceClient({ fetch: broken.fetch, maxRetries: 0 });
    await expect(brokenClient.listTraces({ projectId: "p1" })).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal and rejects unsafe base URLs", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new CloudTraceClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listTraces({ projectId: "p1" }, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
    expect(() => new CloudTraceClient({ baseUrl: "file:///etc/passwd" }).buildUrl("/v1/projects")).toThrow(
      "Unsupported protocol"
    );
  });
});

describe("MCP server", () => {
  test("exposes one strict tool per OpenAPI operation", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      "GET /v1/projects/{projectId}/traces",
      "GET /v1/projects/{projectId}/traces/{traceId}",
      "PATCH /v1/projects/{projectId}/traces",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list and get handlers execute the SDK calls", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/traces") ? json({ traces: [{ traceId: "t1" }] }) : json({ traceId: "t1" })
    );
    const tools = createMcpTools(new CloudTraceClient({ fetch }));
    const list = tools.find((tool) => tool.name === "cloudtrace_projects_traces_list");
    const get = tools.find((tool) => tool.name === "cloudtrace_projects_traces_get");
    if (!list || !get) {
      throw new Error("expected list and get tools");
    }
    const listed = await list.handler({ projectId: "p1" });
    expect(listed.isError).toBeUndefined();
    expect(listed.content[0]?.text).toBe("{\"traces\":[{\"traceId\":\"t1\"}]}");
    const fetched = await get.handler({ projectId: "p1", traceId: "t1" });
    expect(fetched.isError).toBeUndefined();
    expect(calls[1]?.url).toContain("/v1/projects/p1/traces/t1");
  });

  test("patch handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "denied" }, 403));
    const server = createMcpServer(new CloudTraceClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("cloudtrace_projects_patch_traces", { projectId: "p1", traces: "x" });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const failure = await server.callTool("cloudtrace_projects_patch_traces", {
      projectId: "p1",
      traces: [{ traceId: "t1" }],
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new CloudTraceClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(3);
  });
});
