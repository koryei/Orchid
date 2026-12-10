import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  ToolResultsClient,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools, toolNameFor } from "../src/mcp";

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

const BASE = "https://toolresults.googleapis.com";

describe("endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(29);
    const ids = new Set(SDK_ENDPOINTS.map((entry) => entry.operationId));
    expect(ids.size).toBe(SDK_ENDPOINTS.length);
    const keys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    expect(keys.size).toBe(SDK_ENDPOINTS.length);
  });

  test("resolves representative methods and paths", () => {
    const byId = new Map(SDK_ENDPOINTS.map((entry) => [entry.operationId, entry]));
    expect(byId.get("toolresults.projects.histories.list")).toEqual({
      method: "GET",
      path: "/toolresults/v1beta3/projects/{projectId}/histories",
      operationId: "toolresults.projects.histories.list",
    });
    expect(byId.get("toolresults.projects.histories.executions.steps.perfSampleSeries.samples.batchCreate")).toEqual({
      method: "POST",
      path: "/toolresults/v1beta3/projects/{projectId}/histories/{historyId}/executions/{executionId}/steps/{stepId}/perfSampleSeries/{sampleSeriesId}/samples:batchCreate",
      operationId: "toolresults.projects.histories.executions.steps.perfSampleSeries.samples.batchCreate",
    });
    expect(byId.get("toolresults.projects.histories.executions.steps.publishXunitXmlFiles")?.method).toBe("POST");
    expect(byId.get("toolresults.projects.getSettings")?.path).toBe(
      "/toolresults/v1beta3/projects/{projectId}/settings"
    );
    expect(byId.get("toolresults.projects.initializeSettings")?.path).toBe(
      "/toolresults/v1beta3/projects/{projectId}:initializeSettings"
    );
    expect(byId.get("toolresults.projects.histories.executions.steps.accessibilityClusters")?.path).toBe(
      "/toolresults/v1beta3/{name}:accessibilityClusters"
    );
  });
});

describe("ToolResultsClient", () => {
  test("listHistories calls the typed endpoint with the default base URL", async () => {
    const { fetch, calls } = mockFetch(() => json({ histories: [{ historyId: "h1" }] }));
    const client = new ToolResultsClient({ fetch });
    const result = await client.listHistories("demo-project");
    expect(result).toEqual({ histories: [{ historyId: "h1" }] });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe(`${BASE}/toolresults/v1beta3/projects/demo-project/histories`);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("call() forwards query parameters and encodes path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ executions: [] }));
    const client = createClient({ fetch });
    await client.call("toolresults.projects.histories.executions.list", {
      path: { projectId: "demo", historyId: "h1" },
      query: { pageSize: 10, pageToken: "next token", unused: undefined, absent: null },
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/toolresults/v1beta3/projects/demo/histories/h1/executions");
    expect(url.searchParams.get("pageSize")).toBe("10");
    expect(url.searchParams.get("pageToken")).toBe("next token");
    expect(url.searchParams.has("unused")).toBe(false);
    expect(url.searchParams.has("absent")).toBe(false);
  });

  test("call() serialises JSON bodies and bearer tokens for POST operations", async () => {
    const { fetch, calls } = mockFetch(() => json({ historyId: "h2" }));
    const client = new ToolResultsClient({ fetch, accessToken: "test-token" });
    await client.createHistory("demo", { name: "nightly" }, { query: { requestId: "uuid-1" } });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer test-token");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ name: "nightly" });
    expect(new URL(calls[0]?.url ?? "").searchParams.get("requestId")).toBe("uuid-1");
  });

  test("rejects path traversal and unknown operations", async () => {
    const client = new ToolResultsClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.getHistory("../secret", "h1")).rejects.toThrow("Unsafe path parameter");
    await expect(client.getHistory("a/b", "h1")).rejects.toThrow("Unsafe path parameter");
    expect(() => client.endpoint("toolresults.nope.nope")).toThrow("Unknown operation");
    expect(() => client.buildUrl("/projects/{projectId}", {})).toThrow("Missing required path parameter");
  });

  test("rejects unsupported protocols and keeps foreign base paths", () => {
    expect(() => new ToolResultsClient({ baseUrl: "ftp://example.test" }).buildUrl("/projects")).toThrow(
      "Unsupported protocol"
    );
    expect(new ToolResultsClient({ baseUrl: "https://example.test/api" }).buildUrl("/projects").toString()).toBe(
      "https://example.test/api/projects"
    );
  });

  test("retries 429 honouring Retry-After, then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: "rate" }, 429, { "Retry-After": "0" }) : json({ ok: true })
    );
    const client = new ToolResultsClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getSettings("demo")).resolves.toEqual({ ok: true });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "down" }, 503));
    const client = new ToolResultsClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getSettings("demo").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx responses", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "missing" }, 404));
    const client = new ToolResultsClient({ fetch, maxRetries: 3 });
    await expect(client.getSettings("demo")).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new ToolResultsClient({ fetch, maxRetries: 0 });
    await expect(client.getSettings("demo")).rejects.toThrow("Malformed JSON response");
  });

  test("rejects CRLF header injection in custom headers and tokens", async () => {
    const { fetch } = mockFetch(() => json({}));
    await expect(
      new ToolResultsClient({ fetch, headers: { "X-Bad": "a\r\nInjected: 1" }, maxRetries: 0 }).getSettings("demo")
    ).rejects.toThrow("Invalid CRLF sequence in header value");
    await expect(
      new ToolResultsClient({ fetch, accessToken: "abc\ndef", maxRetries: 0 }).getSettings("demo")
    ).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("aborts through the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new ToolResultsClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getSettings("demo", { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("builds one tool per endpoint with strict Zod schemas and handlers", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(tool.inputSchema.safeParse({ path: { projectId: "demo" } }).success).toBe(true);
      expect(tool.inputSchema.safeParse({ path: { projectId: "../escape" } }).success).toBe(false);
    }
    expect(toolNameFor("toolresults.projects.histories.executions.steps.perfSampleSeries.list")).toBe(
      "projects_histories_executions_steps_perf_sample_series_list"
    );
  });

  test("handler executes the SDK call and returns JSON text", async () => {
    const { fetch, calls } = mockFetch(() => json({ historyId: "h1", displayName: "nightly" }));
    const tools = createMcpTools(new ToolResultsClient({ fetch }));
    const tool = tools.find((entry) => entry.operationId === "toolresults.projects.histories.get");
    if (!tool) {
      throw new Error("histories get tool missing");
    }
    const result = await tool.handler({ path: { projectId: "demo", historyId: "h1" } });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"historyId\":\"h1\",\"displayName\":\"nightly\"}");
    expect(calls[0]?.url).toBe(`${BASE}/toolresults/v1beta3/projects/demo/histories/h1`);
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "unauthorized" }, 401));
    const server = createMcpServer(new ToolResultsClient({ fetch, maxRetries: 0 }));
    const name = toolNameFor("toolresults.projects.histories.list");
    const invalid = await server.callTool(name, { path: { projectId: "../secret" } });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const missing = await server.callTool(name, { extra: true });
    expect(missing.isError).toBe(true);
    const failure = await server.callTool(name, { path: { projectId: "demo" } });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result and listTools covers all endpoints", async () => {
    const server = createMcpServer(new ToolResultsClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toBe("Unknown tool: does_not_exist");
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-googleapis.com-toolresults-v1beta3-openapi");
    expect(server.version).toBe("v1beta3");
  });
});
