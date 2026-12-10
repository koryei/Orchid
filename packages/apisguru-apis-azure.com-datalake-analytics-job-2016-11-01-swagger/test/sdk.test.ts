import { describe, expect, test } from "bun:test";
import {
  ApiError,
  DataLakeAnalyticsJobClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type JobInfoListResult,
  type JobInformation,
} from "../src/client";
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

const JOB_ID = "076713da-9018-41ae-a3bd-9eab14e54d09";
const PIPELINE_ID = "67034c12-b250-468e-992d-39fb978bde2d";
const RECURRENCE_ID = "67034c12-b250-468e-992d-39fb978bde2c";

const JOB_INFORMATION: JobInformation = {
  jobId: JOB_ID,
  name: "test_job",
  type: "USql",
  properties: { script: "SELECT 1;", type: "USql", runtimeVersion: "test_runtime_version" },
  state: "Accepted",
  result: "None",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "POST /BuildJob",
      "GET /Jobs",
      "GET /Jobs/{jobIdentity}",
      "PUT /Jobs/{jobIdentity}",
      "POST /Jobs/{jobIdentity}/CancelJob",
      "GET /Jobs/{jobIdentity}/GetDebugDataPath",
      "GET /Jobs/{jobIdentity}/GetStatistics",
      "GET /pipelines",
      "GET /pipelines/{pipelineIdentity}",
      "GET /recurrences",
      "GET /recurrences/{recurrenceIdentity}",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("DataLakeAnalyticsJobClient", () => {
  test("listJobs forwards OData query parameters and decodes JSON", async () => {
    const payload: JobInfoListResult = { value: [{ name: "job-1", type: "USql" }], nextLink: "next" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new DataLakeAnalyticsJobClient({ fetch, token: "secret-token" });
    const result = await client.listJobs({
      filter: "state eq 'Ended'",
      top: 10,
      skip: 2,
      select: "name",
      orderby: "submitTime desc",
      count: true,
    });
    expect(result).toEqual(payload);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://none.azuredatalakeanalytics.net");
    expect(url.pathname).toBe("/Jobs");
    expect(url.searchParams.get("$filter")).toBe("state eq 'Ended'");
    expect(url.searchParams.get("$top")).toBe("10");
    expect(url.searchParams.get("$skip")).toBe("2");
    expect(url.searchParams.get("$select")).toBe("name");
    expect(url.searchParams.get("$orderby")).toBe("submitTime desc");
    expect(url.searchParams.get("$count")).toBe("true");
    expect(url.searchParams.get("api-version")).toBe("2016-11-01");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("buildJob and createJob send JSON bodies to the right verbs", async () => {
    const { fetch, calls } = mockFetch(() => json(JOB_INFORMATION));
    const client = createClient({ fetch });
    const built = await client.buildJob({
      name: "test_job",
      type: "USql",
      properties: { script: "SELECT 1;", type: "USql" },
    });
    expect(built).toEqual(JOB_INFORMATION);
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/BuildJob");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");

    const submitted = await client.createJob(JOB_ID, {
      name: "test_job",
      type: "USql",
      properties: { script: "SELECT 1;", type: "USql" },
      degreeOfParallelism: 2,
    });
    expect(submitted).toEqual(JOB_INFORMATION);
    expect(calls[1]?.method).toBe("PUT");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(`/Jobs/${JOB_ID}`);
    const sentBody: unknown = JSON.parse(calls[1]?.body ?? "{}");
    expect(sentBody).toMatchObject({ degreeOfParallelism: 2 });
  });

  test("job sub-resources resolve to their dedicated paths and cancel resolves on 200", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ command: "cmd", jobId: JOB_ID, paths: ["p1"] })
        : call === 2
          ? json({ stages: [] })
          : json({})
    );
    const client = new DataLakeAnalyticsJobClient({ fetch });
    const debug = await client.getDebugDataPath(JOB_ID);
    expect(debug.paths).toEqual(["p1"]);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`/Jobs/${JOB_ID}/GetDebugDataPath`);

    const stats = await client.getStatistics(JOB_ID);
    expect(stats.stages).toEqual([]);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(`/Jobs/${JOB_ID}/GetStatistics`);

    await expect(client.cancelJob(JOB_ID)).resolves.toBeUndefined();
    expect(calls[2]?.method).toBe("POST");
    expect(new URL(calls[2]?.url ?? "").pathname).toBe(`/Jobs/${JOB_ID}/CancelJob`);
  });

  test("pipeline and recurrence calls forward the aggregation window", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ value: [{ pipelineId: PIPELINE_ID }] })
        : call === 2
          ? json({ pipelineId: PIPELINE_ID })
          : call === 3
            ? json({ value: [{ recurrenceId: RECURRENCE_ID }] })
            : json({ recurrenceId: RECURRENCE_ID })
    );
    const client = new DataLakeAnalyticsJobClient({ fetch });
    const window = {
      startDateTime: "2017-04-18T11:16:49.0748958-07:00",
      endDateTime: "2017-04-19T11:16:49.0748958-07:00",
    };

    expect((await client.listPipelines(window)).value?.[0]?.pipelineId).toBe(PIPELINE_ID);
    expect((await client.getPipeline(PIPELINE_ID, window)).pipelineId).toBe(PIPELINE_ID);
    expect((await client.listRecurrences(window)).value?.[0]?.recurrenceId).toBe(RECURRENCE_ID);
    expect((await client.getRecurrence(RECURRENCE_ID, window)).recurrenceId).toBe(RECURRENCE_ID);

    for (const call of calls) {
      const url = new URL(call.url);
      expect(url.searchParams.get("startDateTime")).toBe(window.startDateTime);
      expect(url.searchParams.get("endDateTime")).toBe(window.endDateTime);
    }
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(`/pipelines/${PIPELINE_ID}`);
    expect(new URL(calls[3]?.url ?? "").pathname).toBe(`/recurrences/${RECURRENCE_ID}`);
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(JOB_INFORMATION)
    );
    const client = new DataLakeAnalyticsJobClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getJob(JOB_ID)).resolves.toEqual(JOB_INFORMATION);
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ message: "down" }, 503));
    const failing = new DataLakeAnalyticsJobClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing.getJob(JOB_ID).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, malformed JSON and non-http base URLs", async () => {
    const traversal = new DataLakeAnalyticsJobClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(traversal.getJob("../secrets")).rejects.toThrow("Path traversal segment rejected");

    const malformed = new DataLakeAnalyticsJobClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.listJobs()).rejects.toThrow("Malformed JSON response");

    expect(() => new DataLakeAnalyticsJobClient({ baseUrl: "ftp://example.test" }).buildUrl("/Jobs")).toThrow(
      "Unsupported protocol"
    );
  });
});

describe("MCP server", () => {
  test("exposes one strict Zod tool per OpenAPI operation", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("job_list handler executes the SDK call with query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: "job-1", type: "Hive" }] }));
    const tools = createMcpTools(new DataLakeAnalyticsJobClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "job_list");
    if (!tool) {
      throw new Error("job_list tool missing");
    }
    const result = await tool.handler({ top: 5, filter: "state eq 'Ended'" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"value":[{"name":"job-1","type":"Hive"}]}');
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("$top")).toBe("5");
    expect(url.searchParams.get("$filter")).toBe("state eq 'Ended'");
  });

  test("job_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new DataLakeAnalyticsJobClient({ fetch }));
    const invalid = await server.callTool("job_get", { jobIdentity: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("job_get", { jobIdentity: JOB_ID });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("job_create tool forwards the parsed body and unknown tools fail", async () => {
    const { fetch, calls } = mockFetch(() => json(JOB_INFORMATION));
    const server = createMcpServer(new DataLakeAnalyticsJobClient({ fetch }));
    const result = await server.callTool("job_create", {
      jobIdentity: JOB_ID,
      name: "test_job",
      type: "USql",
      script: "SELECT 1;",
      priority: 1000,
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    const body: unknown = JSON.parse(calls[0]?.body ?? "{}");
    expect(body).toMatchObject({ priority: 1000, properties: { script: "SELECT 1;", type: "USql" } });

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(11);
  });

  test("pipeline_list and recurrence_get handlers reach their endpoints", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ value: [{ pipelineId: PIPELINE_ID }] }) : json({ recurrenceId: RECURRENCE_ID })
    );
    const server = createMcpServer(new DataLakeAnalyticsJobClient({ fetch }));
    const pipelines = await server.callTool("pipeline_list", {});
    expect(pipelines.isError).toBeUndefined();
    expect(pipelines.content[0]?.text).toBe(`{"value":[{"pipelineId":"${PIPELINE_ID}"}]}`);

    const recurrence = await server.callTool("recurrence_get", { recurrenceIdentity: RECURRENCE_ID });
    expect(recurrence.isError).toBeUndefined();
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(`/recurrences/${RECURRENCE_ID}`);
  });
});
