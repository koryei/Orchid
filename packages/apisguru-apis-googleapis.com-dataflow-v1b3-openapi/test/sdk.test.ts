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
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(41);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(41);
    expect(keys).toContain("POST /v1b3/projects/{projectId}/WorkerMessages");
    expect(keys).toContain(
      "GET /v1b3/projects/{projectId}/locations/{location}/jobs/{jobId}/stages/{stageId}/executionDetails"
    );
    expect(keys).toContain("DELETE /v1b3/projects/{projectId}/snapshots");
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.startsWith("dataflow."))).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listJobs encodes the project path and forwards query filters", async () => {
    const { fetch, calls } = mockFetch(() => json({ jobs: [{ id: "j1" }] }));
    const client = new OrchidClient({ fetch });
    const result = await client.listJobs({ projectId: "my project", filter: "ACTIVE", pageSize: 5 });
    expect(result).toEqual({ jobs: [{ id: "j1" }] });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://dataflow.googleapis.com");
    expect(url.pathname).toBe("/v1b3/projects/my%20project/jobs");
    expect(url.searchParams.get("filter")).toBe("ACTIVE");
    expect(url.searchParams.get("pageSize")).toBe("5");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("createJob serialises the JSON body and sets content type", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "job-1", name: "wordcount" }));
    const client = createClient({ fetch, accessToken: "token-abc" });
    const job = await client.createJob({ projectId: "p1", view: "JOB_VIEW_SUMMARY" }, { name: "wordcount" });
    expect(job).toEqual({ id: "job-1", name: "wordcount" });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-abc");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ name: "wordcount" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("view")).toBe("JOB_VIEW_SUMMARY");
  });

  test("getStageExecutionDetails fills every path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ workers: [] }));
    const client = new OrchidClient({ fetch });
    await client.getStageExecutionDetails({
      projectId: "p1",
      location: "us-central1",
      jobId: "j1",
      stageId: "s1",
      pageSize: 10,
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1b3/projects/p1/locations/us-central1/jobs/j1/stages/s1/executionDetails");
    expect(url.searchParams.get("pageSize")).toBe("10");
  });

  test("deleteLocationSnapshot issues a DELETE without a body", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await client.deleteLocationSnapshot({ projectId: "p1", location: "us-central1", snapshotId: "s-9" });
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.body).toBeNull();
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/v1b3/projects/p1/locations/us-central1/snapshots/s-9"
    );
  });

  test("launchTemplate forwards dotted dynamic template query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ job: { id: "j2" } }));
    const client = new OrchidClient({ fetch, apiKey: "api-key" });
    await client.launchTemplate(
      {
        projectId: "p1",
        dynamicTemplateGcsPath: "gs://b/dyn.json",
        dynamicTemplateStagingLocation: "gs://b/staging",
        validateOnly: true,
      },
      { jobName: "tpl" }
    );
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("dynamicTemplate.gcsPath")).toBe("gs://b/dyn.json");
    expect(url.searchParams.get("dynamicTemplate.stagingLocation")).toBe("gs://b/staging");
    expect(url.searchParams.get("validateOnly")).toBe("true");
    expect(url.searchParams.get("key")).toBe("api-key");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: "quota" }, 429, { "Retry-After": "0" }) : json({ snapshots: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listSnapshots({ projectId: "p1" })).resolves.toEqual({ snapshots: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "unavailable" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getJob({ projectId: "p1", jobId: "j1" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: "unavailable" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "permission denied" }, 403));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getTemplate({ projectId: "p1" })).rejects.toThrow("HTTP 403");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listSnapshots({ projectId: "p1" })).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.listSnapshots({ projectId: "p1" }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and keeps every URL on the configured origin", () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/v1b3/projects")).toThrow(
      "Unsupported protocol"
    );
    const client = new OrchidClient({ baseUrl: "https://dataflow.googleapis.com/" });
    const url = client.buildUrl("/v1b3/projects", { pageToken: "abc" });
    expect(url.origin).toBe("https://dataflow.googleapis.com");
    expect(url.pathname).toBe("/v1b3/projects");
    expect(url.searchParams.get("pageToken")).toBe("abc");
  });

  test("percent-encodes path parameters so traversal cannot escape the endpoint", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await client.getJob({ projectId: "p1", jobId: "../../admin" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1b3/projects/p1/jobs/..%2F..%2Fadmin");
  });

  test("rejects CRLF sequences injected through headers", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nInjected: b" } });
    await expect(client.listSnapshots({ projectId: "p1" })).rejects.toThrow("CRLF");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(41);
    const keys = MCP_TOOLS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(41);
    for (const entry of MCP_TOOLS) {
      expect(typeof entry.inputSchema.safeParse).toBe("function");
      expect(typeof entry.handler).toBe("function");
      expect(entry.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list_jobs handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ jobs: [] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const found = tools.find((entry) => entry.name === "list_jobs");
    if (!found) {
      throw new Error("list_jobs tool missing");
    }
    const result = await found.handler({ projectId: "p1" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"jobs\":[]}");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1b3/projects/p1/jobs");
  });

  test("snapshot_job handler posts a body through the SDK", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "snap-1" }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("snapshot_job", {
      projectId: "p1",
      jobId: "j1",
      body: { description: "checkpoint", snapshotSources: true },
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"id\":\"snap-1\"}");
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1b3/projects/p1/jobs/j1:snapshot");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      description: "checkpoint",
      snapshotSources: true,
    });
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_job", { projectId: "p1" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_job", { projectId: "p1", jobId: "j1" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result and listTools matches the catalogue", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(41);
    expect(server.name).toBe("apisguru-apis-googleapis.com-dataflow-v1b3-openapi");
  });
});
