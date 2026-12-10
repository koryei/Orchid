import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  YouTubeReportingClient,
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

const BASE = "https://youtubereporting.googleapis.com";

const SPEC_ENDPOINTS: readonly string[] = [
  "GET /v1/jobs",
  "POST /v1/jobs",
  "DELETE /v1/jobs/{jobId}",
  "GET /v1/jobs/{jobId}",
  "GET /v1/jobs/{jobId}/reports",
  "GET /v1/jobs/{jobId}/reports/{reportId}",
  "GET /v1/media/{resourceName}",
  "GET /v1/reportTypes",
];

describe("endpoint manifest", () => {
  test("covers every OpenAPI path and method exactly once", () => {
    const actual = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`).sort();
    expect(actual).toEqual([...SPEC_ENDPOINTS].sort());
    expect(new Set(SDK_ENDPOINTS.map((entry) => entry.operationId)).size).toBe(SDK_ENDPOINTS.length);
  });
});

describe("YouTubeReportingClient", () => {
  test("listJobs calls the typed endpoint with query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ jobs: [{ id: "j1" }] }));
    const client = new YouTubeReportingClient({ fetch });
    const response = await client.listJobs({
      pageSize: 5,
      includeSystemManaged: true,
      pageToken: undefined,
    });
    expect(response).toEqual({ jobs: [{ id: "j1" }] });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin + url.pathname).toBe(`${BASE}/v1/jobs`);
    expect(url.searchParams.get("pageSize")).toBe("5");
    expect(url.searchParams.get("includeSystemManaged")).toBe("true");
    expect(url.searchParams.has("pageToken")).toBe(false);
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("createJob serialises the JSON body and attaches the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "j2", reportTypeId: "channel_basic_a2" }));
    const client = createClient({ fetch, accessToken: "token-123" });
    const job = await client.createJob(
      { reportTypeId: "channel_basic_a2", name: "daily" },
      { onBehalfOfContentOwner: "owner-1" }
    );
    expect(job.id).toBe("j2");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      reportTypeId: "channel_basic_a2",
      name: "daily",
    });
    expect(new URL(calls[0]?.url ?? "").searchParams.get("onBehalfOfContentOwner")).toBe("owner-1");
  });

  test("job-scoped methods encode path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "j1" }));
    const client = new YouTubeReportingClient({ fetch });
    await client.getJob("job 1");
    await client.deleteJob("job-2");
    await client.getReport("job-1", "report-9");
    await client.listReports("job-1", { createdAfter: "2024-01-01T00:00:00Z", pageSize: 2 });
    const paths = calls.map((call) => new URL(call.url).pathname);
    expect(paths[0]).toBe("/v1/jobs/job%201");
    expect(paths[1]).toBe("/v1/jobs/job-2");
    expect(paths[2]).toBe("/v1/jobs/job-1/reports/report-9");
    expect(paths[3]).toBe("/v1/jobs/job-1/reports");
    expect(calls[1]?.method).toBe("DELETE");
    expect(new URL(calls[3]?.url ?? "").searchParams.get("createdAfter")).toBe(
      "2024-01-01T00:00:00Z"
    );
  });

  test("reportTypes list and media download use their dedicated paths", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.startsWith("/v1/media")
        ? new Response("a,b\n1,2\n", { status: 200, headers: { "Content-Type": "text/csv" } })
        : json({ reportTypes: [{ id: "channel_basic_a2" }] })
    );
    const client = new YouTubeReportingClient({ fetch });
    const types = await client.listReportTypes({ includeSystemManaged: false });
    expect(types.reportTypes).toEqual([{ id: "channel_basic_a2" }]);
    const media = await client.downloadMedia("jobs/123/reports/456");
    expect(media).toBe("a,b\n1,2\n");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe("/v1/media/jobs/123/reports/456");
    expect(new URL(calls[1]?.url ?? "").searchParams.get("alt")).toBe("media");
  });

  test("apiKey is appended as the key query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new YouTubeReportingClient({ fetch, apiKey: "api-key-1" });
    await client.call("youtubereporting.reportTypes.list");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("key")).toBe("api-key-1");
  });

  test("rejects path traversal, encoded traversal and unknown operations", async () => {
    const client = new YouTubeReportingClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(
      client.call("youtubereporting.jobs.get", { path: { jobId: "../secret" } })
    ).rejects.toThrow("Unsafe path parameter");
    await expect(
      client.call("youtubereporting.jobs.get", { path: { jobId: "%2e%2e" } })
    ).rejects.toThrow("Unsafe path parameter");
    await expect(client.call("youtubereporting.jobs.get", { path: { jobId: "a\\b" } })).rejects.toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.endpoint("youtubereporting.nope.nope")).toThrow("Unknown operation");
    expect(() => client.buildUrl("/v1/jobs/{jobId}", {})).toThrow("Missing required path parameter");
  });

  test("rejects unsupported protocols and keeps requests same-origin", () => {
    expect(() =>
      new YouTubeReportingClient({ baseUrl: "ftp://example.test" }).buildUrl("/v1/jobs")
    ).toThrow("Unsupported protocol");
    expect(
      new YouTubeReportingClient({ baseUrl: "https://example.test/api" }).buildUrl("/v1/jobs").toString()
    ).toBe("https://example.test/api/v1/jobs");
  });

  test("retries 429 honouring Retry-After, then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: "rate" }, 429, { "Retry-After": "0" }) : json({ id: "j1", name: "retried" })
    );
    const client = new YouTubeReportingClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getJob("j1")).resolves.toEqual({ id: "j1", name: "retried" });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "down" }, 503));
    const client = new YouTubeReportingClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getJob("j1").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx responses", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "missing" }, 404));
    const client = new YouTubeReportingClient({ fetch, maxRetries: 3 });
    await expect(client.getJob("nope")).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a JSON response", async () => {
    const { fetch } = mockFetch(
      () => new Response("{not-json", { status: 200, headers: { "Content-Type": "application/json" } })
    );
    const client = new YouTubeReportingClient({ fetch, maxRetries: 0 });
    await expect(client.getJob("j1")).rejects.toThrow("Malformed JSON response");
  });

  test("rejects CRLF header injection in headers and tokens", async () => {
    const { fetch } = mockFetch(() => json({}));
    await expect(
      new YouTubeReportingClient({
        fetch,
        headers: { "X-Bad": "a\r\nInjected: 1" },
        maxRetries: 0,
      }).getJob("j1")
    ).rejects.toThrow("Invalid CRLF sequence in header value");
    await expect(
      new YouTubeReportingClient({ fetch, accessToken: "abc\ndef", maxRetries: 0 }).getJob("j1")
    ).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("aborts through the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new YouTubeReportingClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getJob("j1", {}, { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("builds one tool per endpoint with strict Zod schemas and handlers", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`).sort()).toEqual(
      [...SPEC_ENDPOINTS].sort()
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(tool.inputSchema.safeParse({ path: { jobId: "j1" } }).success).toBe(true);
    }
    expect(toolNameFor("youtubereporting.jobs.reports.list")).toBe("jobs_reports_list");
  });

  test("handler executes the SDK call and returns JSON text", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "j1", name: "daily" }));
    const tools = createMcpTools(new YouTubeReportingClient({ fetch }));
    const tool = tools.find((entry) => entry.operationId === "youtubereporting.jobs.get");
    if (!tool) {
      throw new Error("jobs get tool missing");
    }
    const result = await tool.handler({ path: { jobId: "j1" } });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"id":"j1","name":"daily"}');
    expect(calls[0]?.url).toBe(`${BASE}/v1/jobs/j1`);
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "unauthorized" }, 401));
    const server = createMcpServer(new YouTubeReportingClient({ fetch, maxRetries: 0 }));
    const name = toolNameFor("youtubereporting.jobs.get");
    const invalid = await server.callTool(name, { path: { jobId: "../secret" } });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const missing = await server.callTool(name, { extra: true });
    expect(missing.isError).toBe(true);
    const failure = await server.callTool(name, { path: { jobId: "j1" } });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result and listTools covers all endpoints", async () => {
    const server = createMcpServer(new YouTubeReportingClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toBe("Unknown tool: does_not_exist");
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-googleapis.com-youtubereporting-v1-openapi");
    expect(server.version).toBe("v1");
  });
});
