import { describe, expect, test } from "bun:test";
import {
  ApiError,
  JobsClient,
  SDK_ENDPOINTS,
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

const BASE = "https://jobs.googleapis.com";
const JOB_NAME = "projects/p1/tenants/t1/jobs/j1";
const TENANT = "projects/p1/tenants/t1";

describe("endpoint manifest", () => {
  test("covers all 16 specification operations", () => {
    expect(SDK_ENDPOINTS).toHaveLength(16);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toContain("GET /v4/{name}");
    expect(keys).toContain("DELETE /v4/{name}");
    expect(keys).toContain("PATCH /v4/{name}");
    expect(keys).toContain("POST /v4/{parent}/jobs:searchForAlert");
    expect(keys).toContain("GET /v4/{tenant}:completeQuery");
    expect(new Set(SDK_ENDPOINTS.map((entry) => entry.operationId)).size).toBe(16);
  });
});

describe("JobsClient", () => {
  test("getJob calls GET /v4/{name} with the default base URL", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: JOB_NAME, title: "Engineer" }));
    const client = new JobsClient({ fetch });
    const job = await client.getJob(JOB_NAME);
    expect(job).toEqual({ name: JOB_NAME, title: "Engineer" });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe(`${BASE}/v4/${JOB_NAME}`);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("deleteJob uses DELETE on the same resource path", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    await new JobsClient({ fetch }).deleteJob(JOB_NAME);
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.url).toBe(`${BASE}/v4/${JOB_NAME}`);
  });

  test("call() forwards query parameters and skips empty values", async () => {
    const { fetch, calls } = mockFetch(() => json({ tenants: [] }));
    const client = createClient({ fetch });
    await client.call("jobs.projects.tenants.list", {
      path: { parent: "projects/p1" },
      query: { pageSize: 10, pageToken: "next", skip: undefined, empty: "" },
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v4/projects/p1/tenants");
    expect(url.searchParams.get("pageSize")).toBe("10");
    expect(url.searchParams.get("pageToken")).toBe("next");
    expect(url.searchParams.has("skip")).toBe(false);
    expect(url.searchParams.has("empty")).toBe(false);
  });

  test("call() serialises JSON bodies and bearer auth for POST operations", async () => {
    const { fetch, calls } = mockFetch(() => json({ metadata: { requestId: "r1" } }));
    const client = new JobsClient({ fetch, accessToken: "test-token" });
    await client.call("jobs.projects.tenants.jobs.search", {
      path: { parent: TENANT },
      body: { searchMode: "JOB_SEARCH" },
    });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe(`${BASE}/v4/${TENANT}/jobs:search`);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer test-token");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ searchMode: "JOB_SEARCH" });
  });

  test("completeQuery exposes the colon-suffixed custom method", async () => {
    const { fetch, calls } = mockFetch(() => json({ completionResults: [] }));
    await new JobsClient({ fetch }).completeQuery(TENANT, { query: { query: "eng", pageSize: 5 } });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`/v4/${TENANT}:completeQuery`);
    expect(url.searchParams.get("query")).toBe("eng");
  });

  test("rejects path traversal, unknown operations and missing parameters", async () => {
    const client = new JobsClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.getJob("../secret")).rejects.toThrow("Unsafe path parameter");
    await expect(client.getJob("projects/../../etc/passwd")).rejects.toThrow("Unsafe path parameter");
    await expect(client.getJob("a\\b")).rejects.toThrow("Unsafe path parameter");
    expect(() => client.endpoint("jobs.nope.nope")).toThrow("Unknown operation");
    expect(() => client.buildUrl("/v4/{name}", {})).toThrow("Missing required path parameter");
  });

  test("rejects unsupported protocols and keeps the base path prefix", () => {
    expect(() => new JobsClient({ baseUrl: "ftp://example.test" }).buildUrl("/v4/x")).toThrow(
      "Unsupported protocol"
    );
    expect(new JobsClient({ baseUrl: "https://example.test/api" }).buildUrl("/v4/x").toString()).toBe(
      "https://example.test/api/v4/x"
    );
  });

  test("retries 429 honouring Retry-After, then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: "rate" }, 429, { "Retry-After": "0" }) : json({ ok: true })
    );
    const client = new JobsClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getJob(JOB_NAME)).resolves.toEqual({ ok: true });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "down" }, 503));
    const client = new JobsClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getJob(JOB_NAME).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx responses", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "missing" }, 404));
    const client = new JobsClient({ fetch, maxRetries: 3 });
    await expect(client.getJob(JOB_NAME)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new JobsClient({ fetch, maxRetries: 0 });
    await expect(client.getJob(JOB_NAME)).rejects.toThrow("Malformed JSON response");
  });

  test("rejects CRLF header injection in custom headers and tokens", async () => {
    const { fetch } = mockFetch(() => json({}));
    await expect(
      new JobsClient({ fetch, headers: { "X-Bad": "a\r\nInjected: 1" }, maxRetries: 0 }).getJob(JOB_NAME)
    ).rejects.toThrow("Invalid CRLF sequence in header value");
    await expect(
      new JobsClient({ fetch, accessToken: "abc\ndef", maxRetries: 0 }).getJob(JOB_NAME)
    ).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("aborts through the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new JobsClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getJob(JOB_NAME, { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("builds one tool per endpoint with strict Zod schemas and handlers", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(tool.inputSchema.safeParse({ path: { name: JOB_NAME } }).success).toBe(true);
    }
    expect(toolNameFor("jobs.projects.tenants.jobs.batchUpdate")).toBe(
      "projects_tenants_jobs_batch_update"
    );
    expect(new Set(MCP_TOOLS.map((tool) => tool.name)).size).toBe(MCP_TOOLS.length);
  });

  test("handler executes the SDK call and returns JSON text", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: JOB_NAME, title: "Engineer" }));
    const tools = createMcpTools(new JobsClient({ fetch }));
    const tool = tools.find((entry) => entry.operationId === "jobs.projects.tenants.jobs.get");
    if (!tool) {
      throw new Error("job get tool missing");
    }
    const result = await tool.handler({ path: { name: JOB_NAME } });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ name: JOB_NAME, title: "Engineer" }));
    expect(calls[0]?.url).toBe(`${BASE}/v4/${JOB_NAME}`);
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "unauthorized" }, 401));
    const server = createMcpServer(new JobsClient({ fetch, maxRetries: 0 }));
    const name = toolNameFor("jobs.projects.tenants.jobs.get");
    const invalid = await server.callTool(name, { path: { name: "../secret" } });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const missing = await server.callTool(name, { extra: true });
    expect(missing.isError).toBe(true);
    const failure = await server.callTool(name, { path: { name: JOB_NAME } });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result and listTools covers all endpoints", async () => {
    const server = createMcpServer(new JobsClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toBe("Unknown tool: does_not_exist");
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-googleapis.com-jobs-v4-openapi");
    expect(server.version).toBe("v4");
  });
});
