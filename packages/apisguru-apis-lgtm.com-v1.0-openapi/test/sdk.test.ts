import { describe, expect, test } from "bun:test";
import { ApiError, LgtmClient, SDK_ENDPOINTS, createClient, fillPath, type FetchLike } from "../src/client";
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
    const body = typeof init?.body === "string" ? init.body : undefined;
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
  test("covers every operation of the LGTM OpenAPI document", () => {
    expect(SDK_ENDPOINTS).toHaveLength(29);
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toContain("GET /projects/{provider}/{org}/{name}");
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toContain(
      "PUT /projects/{project-id}/settings/analysis-configuration"
    );
    expect(new Set(SDK_ENDPOINTS.map((e) => e.operationId)).size).toBe(29);
  });

  test("fillPath substitutes and URL-encodes path parameters", () => {
    expect(fillPath("/issues/{project-id}/{alert-key}", { "project-id": 7, "alert-key": "+ja0/84=" })).toBe(
      "/issues/7/%2Bja0%2F84%3D"
    );
    expect(() => fillPath("/projects/{project-id}", {})).toThrow("Missing path parameter");
  });
});

describe("LgtmClient", () => {
  test("sends the bearer token and decodes the version payload", async () => {
    const { fetch, calls } = mockFetch(() => json({ apiVersion: "1.0" }));
    const client = new LgtmClient({ fetch, token: "secret-token" });
    const version = await client.getVersion();
    expect(version).toEqual({ apiVersion: "1.0" });
    expect(calls[0]?.url).toBe("https://lgtm.com/api/v1.0/");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer secret-token");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getProjects forwards limit and start query parameters", async () => {
    const payload = {
      data: [{ id: 1, name: "apache/commons-io" }],
      nextPageUrl: "https://lgtm.com/api/v1.0/projects?start=x",
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = createClient({ fetch });
    const result = await client.getProjects({ limit: 10, start: "abc" });
    expect(result.data?.[0]?.id).toBe(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("limit")).toBe("10");
    expect(url.searchParams.get("start")).toBe("abc");
  });

  test("createQueryJob sends the query as text/plain and repeats project ids", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: 1, status: "pending", "task-type": "queryjob" }, 202));
    const client = new LgtmClient({ fetch });
    const operation = await client.createQueryJob({
      language: "javascript",
      query: 'select "hello", "world"',
      projectId: [11, 22],
    });
    expect(operation.status).toBe("pending");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("text/plain");
    expect(calls[0]?.body).toBe('select "hello", "world"');
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.getAll("project-id")).toEqual(["11", "22"]);
    expect(url.searchParams.get("language")).toBe("javascript");
  });

  test("requestReview posts the patch as octet-stream with review parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: 1000013, status: "pending", "task-type": "codereview" }, 202));
    const client = new LgtmClient({ fetch });
    await client.requestReview(42, { base: "abc123", externalId: 99, patch: "diff --git a b" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/v1.0/codereviews/42");
    expect(url.searchParams.get("base")).toBe("abc123");
    expect(url.searchParams.get("external-id")).toBe("99");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/octet-stream");
    expect(calls[0]?.body).toBe("diff --git a b");
  });

  test("getAlerts requests SARIF and forwards query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ runs: [] }, 200, { "Content-Type": "application/sarif+json" }));
    const client = new LgtmClient({ fetch });
    const alerts = await client.getAlerts("a".repeat(40), { sarifVersion: "2.1.0", excludedFiles: true });
    expect(alerts).toEqual({ runs: [] });
    expect(calls[0]?.headers.get("Accept")).toBe("application/sarif+json");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("sarif-version")).toBe("2.1.0");
    expect(url.searchParams.get("excluded-files")).toBe("true");
  });

  test("getSnapshot returns the Location header of the redirect", async () => {
    const { fetch, calls } = mockFetch(
      () => new Response(null, { status: 303, headers: { Location: "https://files.example/db.zip" } })
    );
    const client = new LgtmClient({ fetch });
    const location = await client.getSnapshot(7, "java");
    expect(location).toBe("https://files.example/db.zip");
    expect(calls[0]?.url).toBe("https://lgtm.com/api/v1.0/snapshots/7/java");
  });

  test("omits undefined and empty query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ data: [] }));
    const client = new LgtmClient({ fetch });
    await client.getProjects({ limit: undefined, start: "" });
    const url = new URL(calls[0]?.url ?? "");
    expect([...url.searchParams.keys()]).toEqual([]);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ apiVersion: "1.0" })
    );
    const client = new LgtmClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getVersion()).resolves.toEqual({ apiVersion: "1.0" });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ status: "DOWN" }, 503));
    const client = new LgtmClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getHealth().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toBe('{"status":"DOWN"}');
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "not found" }, 404));
    const client = new LgtmClient({ fetch, maxRetries: 3 });
    await expect(client.getProject(1)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(
      () => new Response("{not-json", { status: 200, headers: { "Content-Type": "application/json" } })
    );
    const client = new LgtmClient({ fetch, maxRetries: 0 });
    await expect(client.getVersion()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new LgtmClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getVersion({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported base URL protocols", () => {
    const client = new LgtmClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/projects")).toThrow("Unsupported protocol");
  });

  test("keeps double-slash paths inside the configured origin", () => {
    const client = new LgtmClient({ baseUrl: "https://lgtm.com/api/v1.0" });
    const url = client.buildUrl("//evil.test/steal");
    expect(url.origin).toBe("https://lgtm.com");
    expect(url.pathname).toBe("/api/v1.0//evil.test/steal");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new LgtmClient({ fetch, headers: { "X-Evil": "a\r\nb" } });
    await expect(client.getVersion()).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(29);
    const keys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    expect(keys.size).toBe(29);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_version handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ apiVersion: "1.0" }));
    const tools = createMcpTools(new LgtmClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_version");
    if (!tool) {
      throw new Error("get_version tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"apiVersion":"1.0"}');
  });

  test("get_query_job_results_for_project validates input and forwards pagination", async () => {
    const { fetch, calls } = mockFetch(() => json({ columns: ["a"], data: [], project: { id: 3 } }));
    const server = createMcpServer(new LgtmClient({ fetch }));
    const invalid = await server.callTool("get_query_job_results_for_project", { queryjobId: "q1", limit: 5 });
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool("get_query_job_results_for_project", {
      queryjobId: "q1",
      projectId: "3",
      limit: 25,
      nofilter: true,
    });
    expect(ok.isError).toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/v1.0/queryjobs/q1/results/3");
    expect(url.searchParams.get("limit")).toBe("25");
    expect(url.searchParams.get("nofilter")).toBe("true");
  });

  test("get_analysis rejects a malformed analysis id before calling the API", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const server = createMcpServer(new LgtmClient({ fetch }));
    const result = await server.callTool("get_analysis", { analysisId: "short" });
    expect(result.isError).toBe(true);
    expect(calls).toHaveLength(0);
  });

  test("get_health handler reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ status: "DOWN" }, 503));
    const server = createMcpServer(new LgtmClient({ fetch, maxRetries: 0 }));
    const failure = await server.callTool("get_health", {});
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("503:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new LgtmClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(29);
  });
});
