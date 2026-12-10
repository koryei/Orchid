import { describe, expect, test } from "bun:test";
import { ApiError, ChecksClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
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
      "DELETE /v1alpha/{name}",
      "GET /v1alpha/{name}",
      "GET /v1alpha/{name}/operations",
      "POST /v1alpha/{name}:cancel",
      "POST /v1alpha/{name}:wait",
      "GET /v1alpha/{parent}/apps",
      "GET /v1alpha/{parent}/reports",
      "POST /v1alpha/{parent}/reports:analyzeUpload",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("ChecksClient", () => {
  test("deleteOperation issues DELETE and maps common query params", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new ChecksClient({ fetch });
    const result = await client.deleteOperation({
      name: "accounts/1/apps/2/operations/3",
      key: "k-1",
      prettyPrint: true,
      xgafv: "2",
    });
    expect(result).toEqual({});
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("DELETE");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://checks.googleapis.com");
    expect(url.pathname).toBe("/v1alpha/accounts/1/apps/2/operations/3");
    expect(url.searchParams.get("key")).toBe("k-1");
    expect(url.searchParams.get("prettyPrint")).toBe("true");
    expect(url.searchParams.get("$.xgafv")).toBe("2");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getReport forwards checksFilter and decodes the report", async () => {
    const payload = { name: "accounts/1/apps/2/reports/3", resultsUri: "https://example.test/r/3" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = createClient({ fetch });
    const report = await client.getReport({
      name: "accounts/1/apps/2/reports/3",
      checksFilter: "state = FAILED",
    });
    expect(report).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1alpha/accounts/1/apps/2/reports/3");
    expect(url.searchParams.get("checksFilter")).toBe("state = FAILED");
  });

  test("listOperations sends filter, pageSize and pageToken", async () => {
    const payload = { operations: [{ name: "op-1", done: true }], nextPageToken: "n1" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new ChecksClient({ fetch });
    const result = await client.listOperations({
      name: "accounts/1/apps/2",
      filter: "done = true",
      pageSize: 5,
      pageToken: "p1",
    });
    expect(result.nextPageToken).toBe("n1");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1alpha/accounts/1/apps/2/operations");
    expect(url.searchParams.get("filter")).toBe("done = true");
    expect(url.searchParams.get("pageSize")).toBe("5");
    expect(url.searchParams.get("pageToken")).toBe("p1");
  });

  test("cancelOperation POSTs an empty JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new ChecksClient({ fetch });
    await client.cancelOperation({ name: "accounts/1/apps/2/operations/9" });
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1alpha/accounts/1/apps/2/operations/9:cancel");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.body).toBe("{}");
  });

  test("waitOperation sends the timeout in the request body", async () => {
    const payload = { name: "op-1", done: true };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new ChecksClient({ fetch });
    const operation = await client.waitOperation({ name: "accounts/1/apps/2/operations/9" }, { timeout: "30s" });
    expect(operation.done).toBe(true);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ timeout: "30s" });
  });

  test("listApps paginates with a custom baseUrl", async () => {
    const payload = { apps: [{ name: "accounts/1/apps/2", title: "Demo" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new ChecksClient({ fetch, baseUrl: "https://proxy.test/api/" });
    const result = await client.listApps({ parent: "accounts/1", pageSize: 10 });
    expect(result.apps?.[0]?.title).toBe("Demo");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://proxy.test");
    expect(url.pathname).toBe("/api/v1alpha/accounts/1/apps");
    expect(url.searchParams.get("pageSize")).toBe("10");
  });

  test("listReports forwards report and check filters", async () => {
    const { fetch, calls } = mockFetch(() => json({ reports: [] }));
    const client = new ChecksClient({ fetch });
    await client.listReports({
      parent: "accounts/1/apps/2",
      checksFilter: "state = PASSED",
      filter: "appBundle.releaseType = PRE_RELEASE",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1alpha/accounts/1/apps/2/reports");
    expect(url.searchParams.get("checksFilter")).toBe("state = PASSED");
    expect(url.searchParams.get("filter")).toBe("appBundle.releaseType = PRE_RELEASE");
  });

  test("analyzeUpload posts the binary payload with its content type", async () => {
    const payload = { name: "operations/upload-1", done: false };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new ChecksClient({ fetch });
    const operation = await client.analyzeUpload({
      parent: "accounts/1/apps/2",
      body: "binary-payload",
      contentType: "application/octet-stream",
    });
    expect(operation.name).toBe("operations/upload-1");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/octet-stream");
    expect(calls[0]?.body).toBe("binary-payload");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1alpha/accounts/1/apps/2/reports:analyzeUpload");
  });

  test("omits undefined and empty query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ apps: [] }));
    const client = new ChecksClient({ fetch });
    await client.listApps({ parent: "accounts/1", pageSize: undefined, pageToken: undefined, key: "" });
    const url = new URL(calls[0]?.url ?? "");
    expect([...url.searchParams.keys()]).toEqual([]);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ apps: [] })
    );
    const client = new ChecksClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listApps({ parent: "accounts/1" })).resolves.toEqual({ apps: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new ChecksClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listApps({ parent: "accounts/1" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: 503, message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 404, message: "missing" }, 404));
    const client = new ChecksClient({ fetch, maxRetries: 3 });
    await expect(client.getReport({ name: "accounts/1/apps/2/reports/3" })).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new ChecksClient({ fetch, maxRetries: 0 });
    await expect(client.listApps({ parent: "accounts/1" })).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new ChecksClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listApps({ parent: "accounts/1" }, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects unsupported base URL protocols", () => {
    const client = new ChecksClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/v1alpha/accounts/1/apps")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new ChecksClient({ fetch, headers: { "X-Evil": "a\r\nb" } });
    await expect(client.listApps({ parent: "accounts/1" })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });

  test("rejects path traversal in resource names", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new ChecksClient({ fetch });
    await expect(client.listApps({ parent: "../../etc" })).rejects.toThrow("Path traversal");
    expect(calls).toHaveLength(0);
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      "DELETE /v1alpha/{name}",
      "GET /v1alpha/{name}",
      "GET /v1alpha/{name}/operations",
      "POST /v1alpha/{name}:cancel",
      "POST /v1alpha/{name}:wait",
      "GET /v1alpha/{parent}/apps",
      "GET /v1alpha/{parent}/reports",
      "POST /v1alpha/{parent}/reports:analyzeUpload",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list_apps handler executes the SDK call", async () => {
    const payload = { apps: [{ name: "accounts/1/apps/2", title: "Demo" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const tools = createMcpTools(new ChecksClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_apps");
    if (!tool) {
      throw new Error("list_apps tool missing");
    }
    const result = await tool.handler({ parent: "accounts/1", pageSize: 3 });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(payload);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("pageSize")).toBe("3");
  });

  test("get_report handler validates input and forwards the filter", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "r-1" }));
    const server = createMcpServer(new ChecksClient({ fetch }));
    const invalid = await server.callTool("get_report", { name: 5 });
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool("get_report", {
      name: "accounts/1/apps/2/reports/3",
      checksFilter: "state = FAILED",
    });
    expect(ok.isError).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").searchParams.get("checksFilter")).toBe("state = FAILED");
  });

  test("analyze_upload handler uploads the payload", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "operations/1", done: false }));
    const server = createMcpServer(new ChecksClient({ fetch }));
    const result = await server.callTool("analyze_upload", {
      parent: "accounts/1/apps/2",
      body: "payload-bytes",
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.body).toBe("payload-bytes");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/octet-stream");
  });

  test("handler reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: 500, message: "boom" }, 500));
    const server = createMcpServer(new ChecksClient({ fetch, maxRetries: 0 }));
    const failure = await server.callTool("list_operations", { name: "accounts/1/apps/2" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("500:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new ChecksClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(8);
  });
});
