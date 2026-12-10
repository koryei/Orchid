import { describe, expect, test } from "bun:test";
import { ApiError, JobClient, SDK_ENDPOINTS, createClient, expandPath } from "../src/client.js";
import { MCP_TOOLS, createTools, findTool } from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  body: string | undefined;
}

const JOB_ID = "5fe51957-93bc-4de0-8ddc-c5a4753b068b";

const JOB_INFO = {
  jobId: JOB_ID,
  name: "sample job",
  type: "USql",
  state: "Ended",
  result: "Succeeded",
  submitter: "tester",
  properties: {
    script: "SELECT 1;",
    type: "USql",
    runtimeVersion: "frontier-1",
  },
};

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function emptyResponse(status = 200): Response {
  return new Response("", { status });
}

function rawResponse(body: string, status = 200): Response {
  return new Response(body, { status, headers: { "Content-Type": "application/json" } });
}

function makeFetch(responses: Response[]): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const queue = [...responses];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return queue.shift() ?? jsonResponse({ error: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.length).toBe(7);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`).sort();
    expect(keys).toEqual(
      [
        "GET /Jobs",
        "GET /Jobs/{jobIdentity}",
        "GET /Jobs/{jobIdentity}/GetStatistics",
        "POST /BuildJob",
        "POST /Jobs/{jobIdentity}/CancelJob",
        "POST /Jobs/{jobIdentity}/GetDebugDataPath",
        "PUT /Jobs/{jobIdentity}",
      ].sort()
    );
    for (const entry of SDK_ENDPOINTS) {
      expect(entry.operationId.length).toBeGreaterThan(0);
    }
  });

  test("MCP_TOOLS exposes a strict schema and handler for every endpoint", () => {
    expect(MCP_TOOLS.length).toBe(7);
    for (const endpoint of SDK_ENDPOINTS) {
      const tool = MCP_TOOLS.find((entry) => entry.method === endpoint.method && entry.path === endpoint.path);
      expect(tool).toBeDefined();
      expect(tool?.operationId).toBe(endpoint.operationId);
      expect(typeof tool?.handler).toBe("function");
      expect(typeof tool?.inputSchema.safeParse).toBe("function");
    }
    expect(findTool("job_get_statistics")?.path).toBe("/Jobs/{jobIdentity}/GetStatistics");
  });
});

describe("JobClient", () => {
  test("listJobs sends OData query parameters and api-version", async () => {
    const mock = makeFetch([
      jsonResponse({ count: 1, value: [JOB_INFO], nextLink: "https://azure.local/next" }),
    ]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listJobs({ filter: "state eq 'Ended'", top: 5, skip: 2, count: true });

    expect(result.count).toBe(1);
    expect(result.value?.[0]?.jobId).toBe(JOB_ID);
    expect(result.nextLink).toBe("https://azure.local/next");
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://azure.local");
    expect(url.pathname).toBe("/Jobs");
    expect(url.searchParams.get("api-version")).toBe("2016-03-20-preview");
    expect(url.searchParams.get("$filter")).toBe("state eq 'Ended'");
    expect(url.searchParams.get("$top")).toBe("5");
    expect(url.searchParams.get("$skip")).toBe("2");
    expect(url.searchParams.get("$count")).toBe("true");
  });

  test("getJob interpolates the job identity path parameter", async () => {
    const mock = makeFetch([jsonResponse(JOB_INFO)]);
    const client = new JobClient({ fetch: mock.fetch, baseUrl: "https://example.test" });
    const result = await client.getJob({ jobIdentity: JOB_ID, apiVersion: "2016-03-20-preview" });

    expect(result.name).toBe("sample job");
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe(`/Jobs/${JOB_ID}`);
    expect(url.searchParams.get("api-version")).toBe("2016-03-20-preview");
  });

  test("createJob issues a PUT with a JSON body", async () => {
    const mock = makeFetch([jsonResponse(JOB_INFO)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.createJob({
      jobIdentity: JOB_ID,
      jobInformation: JOB_INFO as never,
    });

    expect(result.result).toBe("Succeeded");
    const call = mock.calls[0];
    expect(call?.method).toBe("PUT");
    expect(JSON.parse(call?.body ?? "{}")).toMatchObject({ name: "sample job" });
    expect(new URL(call?.url ?? "").pathname).toBe(`/Jobs/${JOB_ID}`);
  });

  test("buildJob posts the job definition to /BuildJob", async () => {
    const mock = makeFetch([jsonResponse(JOB_INFO)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.buildJob(JOB_INFO as never);

    expect(result.jobId).toBe(JOB_ID);
    const call = mock.calls[0];
    expect(call?.method).toBe("POST");
    expect(new URL(call?.url ?? "").pathname).toBe("/BuildJob");
  });

  test("cancelJob resolves on an empty 200 response", async () => {
    const mock = makeFetch([emptyResponse()]);
    const client = createClient({ fetch: mock.fetch });
    await client.cancelJob({ jobIdentity: JOB_ID });

    expect(mock.calls.length).toBe(1);
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(`/Jobs/${JOB_ID}/CancelJob`);
  });

  test("getDebugDataPath and getStatistics return typed payloads", async () => {
    const mock = makeFetch([
      jsonResponse({ command: "SELECT 1;", jobId: JOB_ID, paths: ["/data/one", "/data/two"] }),
      jsonResponse({ stages: [{ stageName: "Stage 1", totalCount: 3, succeededCount: 3 }] }),
    ]);
    const client = createClient({ fetch: mock.fetch });

    const debug = await client.getDebugDataPath({ jobIdentity: JOB_ID });
    expect(debug.paths).toEqual(["/data/one", "/data/two"]);

    const stats = await client.getStatistics({ jobIdentity: JOB_ID });
    expect(stats.stages?.[0]?.stageName).toBe("Stage 1");
    expect(stats.stages?.[0]?.succeededCount).toBe(3);

    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(`/Jobs/${JOB_ID}/GetDebugDataPath`);
    expect(new URL(mock.calls[1]?.url ?? "").pathname).toBe(`/Jobs/${JOB_ID}/GetStatistics`);
    expect(mock.calls[1]?.method).toBe("GET");
  });

  test("retries a 429 response using Retry-After and then succeeds", async () => {
    const mock = makeFetch([jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }), jsonResponse(JOB_INFO)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.getJob({ jobIdentity: JOB_ID });

    expect(result.jobId).toBe(JOB_ID);
    expect(mock.calls.length).toBe(2);
  });

  test("retries a 503 response before giving up", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse(JOB_INFO),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.getJob({ jobIdentity: JOB_ID });

    expect(result.name).toBe("sample job");
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 404 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: "not found" }, 404)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.getJob({ jobIdentity: JOB_ID })).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.getJob({ jobIdentity: JOB_ID })).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects path traversal in path parameters", async () => {
    const mock = makeFetch([jsonResponse(JOB_INFO)]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.getJob({ jobIdentity: "../../etc/passwd" })).rejects.toThrow("Unsafe path parameter");
    expect(mock.calls.length).toBe(0);
  });

  test("expandPath requires every template parameter", () => {
    expect(expandPath("/Jobs/{jobIdentity}", { jobIdentity: JOB_ID })).toBe(`/Jobs/${JOB_ID}`);
    expect(() => expandPath("/Jobs/{jobIdentity}", {})).toThrow("Missing path parameter");
  });
});

describe("MCP tool handlers", () => {
  test("job_get handler validates input and calls the SDK client", async () => {
    const mock = makeFetch([jsonResponse(JOB_INFO)]);
    const tools = createTools({ fetch: mock.fetch });
    const tool = tools[2];
    const parsed = tool.inputSchema.safeParse({ jobIdentity: JOB_ID });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.name).toBe("sample job");
    expect(mock.calls.length).toBe(1);
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(`/Jobs/${JOB_ID}`);
  });

  test("job_create handler submits the job body", async () => {
    const mock = makeFetch([jsonResponse(JOB_INFO)]);
    const tools = createTools({ fetch: mock.fetch });
    const tool = tools[3];
    const parsed = tool.inputSchema.safeParse({
      jobIdentity: JOB_ID,
      jobInformation: { name: "sample job", type: "USql", properties: { script: "SELECT 1;", type: "USql" } },
    });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.jobId).toBe(JOB_ID);
    expect(mock.calls[0]?.method).toBe("PUT");
    expect(JSON.parse(mock.calls[0]?.body ?? "{}")).toMatchObject({ name: "sample job" });
  });

  test("job_list handler forwards paging options", async () => {
    const mock = makeFetch([jsonResponse({ count: 0, value: [] })]);
    const tools = createTools({ fetch: mock.fetch });
    const tool = tools[1];
    const parsed = tool.inputSchema.safeParse({ top: 10, skip: 0, count: false });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.count).toBe(0);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.searchParams.get("$top")).toBe("10");
    expect(url.searchParams.get("$count")).toBe("false");
  });

  test("job_cancel handler resolves without a payload", async () => {
    const mock = makeFetch([emptyResponse()]);
    const tools = createTools({ fetch: mock.fetch });
    const tool = tools[4];
    const parsed = tool.inputSchema.safeParse({ jobIdentity: JOB_ID });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    await tool.handler(parsed.data);
    expect(mock.calls.length).toBe(1);
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(`/Jobs/${JOB_ID}/CancelJob`);
  });

  test("job_get schema rejects an empty job identity", () => {
    const tool = MCP_TOOLS[2];
    expect(tool.inputSchema.safeParse({ jobIdentity: "" }).success).toBe(false);
  });

  test("job_get schema rejects unknown properties", () => {
    const tool = MCP_TOOLS[2];
    expect(tool.inputSchema.safeParse({ jobIdentity: JOB_ID, unexpected: true }).success).toBe(false);
  });
});
