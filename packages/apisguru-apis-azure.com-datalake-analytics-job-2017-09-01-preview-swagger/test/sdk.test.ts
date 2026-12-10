import { describe, expect, test } from "bun:test";
import {
  ApiError,
  DataLakeAnalyticsJobClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type JobDataPath,
  type JobInfoListResult,
  type JobInformation,
  type JobPipelineInformation,
  type JobPipelineInformationListResult,
  type JobRecurrenceInformation,
  type JobRecurrenceInformationListResult,
  type JobStatistics,
} from "../src/client";
import { MCP_SERVER, MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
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

const JOB_ID = "076713da-9018-41ae-a3bd-9eab14e54d09";
const PIPELINE_ID = "2ba01f6c-562d-4246-90ff-0b8c2d10e346";
const RECURRENCE_ID = "67034c12-b250-468e-992d-39fb978bde2d";

const JOB: JobInformation = {
  jobId: JOB_ID,
  name: "test_name",
  type: "USql",
  state: "Accepted",
  result: "Succeeded",
  properties: { script: "SELECT 1;", type: "USql" },
};

const JOB_LIST: JobInfoListResult = { value: [JOB], nextLink: "https://next.example.test/jobs?page=2" };
const DEBUG_PATH: JobDataPath = { command: "test_command", jobId: JOB_ID, paths: ["test_path_1"] };
const STATISTICS: JobStatistics = { stages: [{ stageName: "stage0", totalCount: 1 }] };
const PIPELINE: JobPipelineInformation = { pipelineId: PIPELINE_ID, pipelineName: "pipeline" };
const PIPELINE_LIST: JobPipelineInformationListResult = { value: [PIPELINE] };
const RECURRENCE: JobRecurrenceInformation = { recurrenceId: RECURRENCE_ID, recurrenceName: "rec" };
const RECURRENCE_LIST: JobRecurrenceInformationListResult = { value: [RECURRENCE] };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([
      "POST /buildJob",
      "GET /jobs",
      "GET /jobs/{jobIdentity}",
      "PATCH /jobs/{jobIdentity}",
      "PUT /jobs/{jobIdentity}",
      "POST /jobs/{jobIdentity}/CancelJob",
      "GET /jobs/{jobIdentity}/GetDebugDataPath",
      "GET /jobs/{jobIdentity}/GetStatistics",
      "POST /jobs/{jobIdentity}/YieldJob",
      "GET /pipelines",
      "GET /pipelines/{pipelineIdentity}",
      "GET /recurrences",
      "GET /recurrences/{recurrenceIdentity}",
    ]);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("DataLakeAnalyticsJobClient", () => {
  test("jobBuild posts the body and api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(JOB));
    const client = new DataLakeAnalyticsJobClient({ fetch });
    const result = await client.jobBuild({
      name: "build",
      type: "USql",
      properties: { script: "SELECT 1;", type: "USql" },
    });
    expect(result).toEqual(JOB);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("POST");
    expect(url.pathname).toBe("/buildJob");
    expect(url.searchParams.get("api-version")).toBe("2017-09-01-preview");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      name: "build",
      type: "USql",
      properties: { script: "SELECT 1;", type: "USql" },
    });
  });

  test("jobList forwards OData query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json(JOB_LIST));
    const client = new DataLakeAnalyticsJobClient({ fetch, accountName: "contosoadla" });
    const result = await client.jobList({ filter: "state eq 'Accepted'", top: 5, count: true });
    expect(result).toEqual(JOB_LIST);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://contosoadla.azuredatalakeanalytics.net");
    expect(url.pathname).toBe("/jobs");
    expect(url.searchParams.get("$filter")).toBe("state eq 'Accepted'");
    expect(url.searchParams.get("$top")).toBe("5");
    expect(url.searchParams.get("$count")).toBe("true");
  });

  test("jobGet sends the bearer token and returns job information", async () => {
    const { fetch, calls } = mockFetch(() => json(JOB));
    const client = new DataLakeAnalyticsJobClient({ fetch, accessToken: "token-value" });
    const result = await client.jobGet({ jobIdentity: JOB_ID });
    expect(result).toEqual(JOB);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`/jobs/${JOB_ID}`);
  });

  test("jobUpdate issues PATCH and jobCreate issues PUT with JSON bodies", async () => {
    const { fetch, calls } = mockFetch(() => json(JOB));
    const client = new DataLakeAnalyticsJobClient({ fetch });
    await client.jobUpdate({ jobIdentity: JOB_ID, body: { priority: 2 } });
    await client.jobCreate({
      jobIdentity: JOB_ID,
      body: { name: "submit", type: "USql", properties: { script: "SELECT 1;", type: "USql" } },
    });
    expect(calls.map((call) => call.method)).toEqual(["PATCH", "PUT"]);
    expect(calls.map((call) => new URL(call.url).pathname)).toEqual([`/jobs/${JOB_ID}`, `/jobs/${JOB_ID}`]);
    expect(calls[1]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ priority: 2 });
  });

  test("jobCancel, jobYield, jobGetDebugDataPath and jobGetStatistics hit their paths", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) => {
      if (call === 1 || call === 2) {
        return new Response(null, { status: 200 });
      }
      return call === 3 ? json(DEBUG_PATH) : json(STATISTICS);
    });
    const client = createClient({ fetch });
    await client.jobCancel({ jobIdentity: JOB_ID });
    await client.jobYield({ jobIdentity: JOB_ID });
    const debugPath = await client.jobGetDebugDataPath({ jobIdentity: JOB_ID });
    const statistics = await client.jobGetStatistics({ jobIdentity: JOB_ID });
    expect(debugPath).toEqual(DEBUG_PATH);
    expect(statistics).toEqual(STATISTICS);
    expect(calls.map((call) => `${call.method} ${new URL(call.url).pathname}`)).toEqual([
      `POST /jobs/${JOB_ID}/CancelJob`,
      `POST /jobs/${JOB_ID}/YieldJob`,
      `GET /jobs/${JOB_ID}/GetDebugDataPath`,
      `GET /jobs/${JOB_ID}/GetStatistics`,
    ]);
  });

  test("pipeline and recurrence endpoints return their payloads", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) => {
      if (call === 1) return json(PIPELINE_LIST);
      if (call === 2) return json(PIPELINE);
      if (call === 3) return json(RECURRENCE_LIST);
      return json(RECURRENCE);
    });
    const client = new DataLakeAnalyticsJobClient({ fetch });
    expect(await client.pipelineList({})).toEqual(PIPELINE_LIST);
    expect(await client.pipelineGet({ pipelineIdentity: PIPELINE_ID })).toEqual(PIPELINE);
    expect(await client.recurrenceList({})).toEqual(RECURRENCE_LIST);
    expect(await client.recurrenceGet({ recurrenceIdentity: RECURRENCE_ID })).toEqual(RECURRENCE);
    expect(calls.map((call) => new URL(call.url).pathname)).toEqual([
      "/pipelines",
      `/pipelines/${PIPELINE_ID}`,
      "/recurrences",
      `/recurrences/${RECURRENCE_ID}`,
    ]);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(JOB)
    );
    const client = new DataLakeAnalyticsJobClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.jobGet({ jobIdentity: JOB_ID })).resolves.toEqual(JOB);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new DataLakeAnalyticsJobClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.jobGet({ jobIdentity: JOB_ID }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "missing" }, 404));
    const client = new DataLakeAnalyticsJobClient({ fetch, maxRetries: 3 });
    await expect(client.jobGet({ jobIdentity: JOB_ID })).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new DataLakeAnalyticsJobClient({ fetch, maxRetries: 0 });
    await expect(client.jobGet({ jobIdentity: JOB_ID })).rejects.toThrow("Malformed JSON response");
  });

  test("rejects unsupported protocols and missing path parameters", () => {
    const client = new DataLakeAnalyticsJobClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/jobs")).toThrow("Unsupported protocol");
    const httpsClient = new DataLakeAnalyticsJobClient();
    expect(() => httpsClient.jobGet({ jobIdentity: "" })).toThrow("Missing required path parameter");
  });

  test("rejects CRLF sequences in header values", async () => {
    const { fetch } = mockFetch(() => json(JOB));
    const client = new DataLakeAnalyticsJobClient({ headers: { "X-Test": "a\r\nb" }, fetch });
    await expect(client.jobGet({ jobIdentity: JOB_ID })).rejects.toThrow("Invalid CRLF sequence");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new DataLakeAnalyticsJobClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.jobGet({ jobIdentity: JOB_ID }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(13);
    expect(keys).toContain("POST /buildJob");
    expect(keys).toContain("PATCH /jobs/{jobIdentity}");
    expect(keys).toContain("GET /pipelines/{pipelineIdentity}");
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("job_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(JOB_LIST));
    const tools = createMcpTools(new DataLakeAnalyticsJobClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "job_list");
    if (!tool) {
      throw new Error("job_list tool missing");
    }
    const result = await tool.handler({ top: 1 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(JOB_LIST));
  });

  test("job_create handler validates input and forwards the body", async () => {
    const { fetch, calls } = mockFetch(() => json(JOB));
    const server = createMcpServer(new DataLakeAnalyticsJobClient({ fetch }));
    const invalid = await server.callTool("job_create", { jobIdentity: JOB_ID });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const ok = await server.callTool("job_create", {
      jobIdentity: JOB_ID,
      body: { name: "submit", type: "USql", properties: { script: "SELECT 1;", type: "USql" } },
    });
    expect(ok.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      name: "submit",
      type: "USql",
      properties: { script: "SELECT 1;", type: "USql" },
    });
  });

  test("job_get handler reports HTTP failures with the status prefix", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new DataLakeAnalyticsJobClient({ fetch }));
    const failure = await server.callTool("job_get", { jobIdentity: JOB_ID });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("pipeline_get returns serialized data and unknown tools error", async () => {
    const { fetch } = mockFetch(() => json(PIPELINE));
    const server = createMcpServer(new DataLakeAnalyticsJobClient({ fetch }));
    const ok = await server.callTool("pipeline_get", { pipelineIdentity: PIPELINE_ID });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(PIPELINE));
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(13);
  });

  test("action handlers serialize an empty result as null", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const tools = createMcpTools(new DataLakeAnalyticsJobClient({ fetch }));
    for (const name of ["job_cancel", "job_yield"]) {
      const tool = tools.find((entry) => entry.name === name);
      if (!tool) {
        throw new Error(`${name} tool missing`);
      }
      const result = await tool.handler({ jobIdentity: JOB_ID });
      expect(result.isError).toBeUndefined();
      expect(result.content[0]?.text).toBe("null");
    }
    expect(calls.map((call) => call.method)).toEqual(["POST", "POST"]);
  });

  test("default server instance exposes the full catalogue", () => {
    expect(MCP_SERVER.name).toBe("apisguru-apis-azure.com-datalake-analytics-job-2017-09-01-preview-swagger");
    expect(MCP_SERVER.tools).toHaveLength(13);
    expect(MCP_SERVER.listTools().map((tool) => tool.name)).toContain("job_get_statistics");
  });
});
