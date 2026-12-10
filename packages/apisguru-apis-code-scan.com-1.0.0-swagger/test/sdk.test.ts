import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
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

const sampleJob = {
  jobId: "job-1",
  projectKey: "demo",
  status: "SUCCESS",
  alert: "OK",
  url: "https://app.code-scan.com/report/job-1",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual(["GET /job", "POST /job"]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getJob sends jobId as a query parameter and decodes the job", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleJob));
    const client = new OrchidClient({ fetch });
    const job = await client.getJob({ jobId: "job-1" });
    expect(job).toEqual(sampleJob);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://app.code-scan.com");
    expect(url.pathname).toBe("/api/job");
    expect(url.searchParams.get("jobId")).toBe("job-1");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("queueJob posts the JSON body and honours a custom base url", async () => {
    const { fetch, calls } = mockFetch(() => json({ jobId: "job-2", status: "QUEUED" }));
    const client = createClient({ fetch, baseUrl: "https://example.test/api/" });
    const job = await client.queueJob({ projectKey: "demo", analysisMode: "preview" });
    expect(job.jobId).toBe("job-2");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/job");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      projectKey: "demo",
      analysisMode: "preview",
    });
  });

  test("encodes Basic auth from subscription id and api key", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleJob));
    const client = new OrchidClient({ fetch, subscriptionId: "sub", apiKey: "key" });
    await client.getJob({ jobId: "job-1" });
    expect(calls[0]?.headers.get("Authorization")).toBe("Basic c3ViOmtleQ==");
  });

  test("omits the Authorization header when credentials are incomplete", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleJob));
    const client = new OrchidClient({ fetch, apiKey: "key-only" });
    await client.getJob({ jobId: "job-1" });
    expect(calls[0]?.headers.get("Authorization")).toBeNull();
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(sampleJob)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getJob({ jobId: "job-1" })).resolves.toEqual(sampleJob);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: 1, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.queueJob({ projectKey: "demo" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: 1, message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad key" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getJob({ jobId: "job-1" })).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getJob({ jobId: "job-1" })).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getJob({ jobId: "job-1" }, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects non-http protocols (SSRF guard)", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/job")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleJob));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "value\r\nInjected: 1" } });
    await expect(client.getJob({ jobId: "job-1" })).rejects.toThrow("Invalid CRLF sequence");
    expect(calls).toHaveLength(0);
  });

  test("skips empty query values", () => {
    const client = new OrchidClient();
    const url = client.buildUrl("/job", { jobId: "job-1", empty: "", missing: undefined });
    expect(url.searchParams.get("jobId")).toBe("job-1");
    expect(url.searchParams.has("empty")).toBe(false);
    expect(url.searchParams.has("missing")).toBe(false);
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(["GET /job", "POST /job"]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_job handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleJob));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_job");
    if (!tool) {
      throw new Error("get_job tool missing");
    }
    const result = await tool.handler({ jobId: "job-1" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(sampleJob);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("jobId")).toBe("job-1");
  });

  test("queue_job validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad key" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("queue_job", { projectKey: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("queue_job", { projectKey: "demo" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("queue_job handler forwards every optional field", async () => {
    const { fetch, calls } = mockFetch(() => json({ jobId: "job-3" }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("queue_job", {
      projectKey: "demo",
      commitOverride: "abc123",
      emailReportTo: "dev@example.test",
      projectBranch: "main",
      version: "1.2.3",
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      projectKey: "demo",
      commitOverride: "abc123",
      emailReportTo: "dev@example.test",
      projectBranch: "main",
      version: "1.2.3",
    });
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(2);
  });
});
