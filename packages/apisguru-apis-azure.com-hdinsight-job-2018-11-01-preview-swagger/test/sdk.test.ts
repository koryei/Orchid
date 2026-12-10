import { describe, expect, test } from "bun:test";
import {
  ApiError,
  HdInsightJobClient,
  SDK_ENDPOINTS,
  createClient,
  type AppState,
  type FetchLike,
  type JobDetailRootJsonObject,
  type JobListJsonObject,
  type JobSubmissionJsonResponse,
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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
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

const USER = "admin";
const JOB_ID = "job_1542085634998_0024";
const APP_ID = "application_1462754318084_0071";

const SUBMISSION: JobSubmissionJsonResponse = { id: "job_1540456943299_0046" };

const JOB_DETAIL: JobDetailRootJsonObject = {
  completed: "done",
  exitValue: 0,
  id: JOB_ID,
  profile: { jobId: JOB_ID, jobName: "TempletonControllerJob", queueName: "default" },
  status: { jobComplete: true, state: "SUCCEEDED" },
  user: USER,
};

const JOB_LIST: JobListJsonObject[] = [{ detail: JOB_DETAIL, id: JOB_ID }];

const APP_STATE: AppState = { state: "ACCEPTED" };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([
      "POST /templeton/v1/hive",
      "GET /templeton/v1/jobs",
      "DELETE /templeton/v1/jobs/{jobId}",
      "GET /templeton/v1/jobs/{jobId}",
      "GET /templeton/v1/jobs?op=LISTAFTERID",
      "POST /templeton/v1/mapreduce/jar",
      "POST /templeton/v1/mapreduce/streaming",
      "POST /templeton/v1/pig",
      "POST /templeton/v1/sqoop",
      "GET /ws/v1/cluster/apps/{appId}/state",
    ]);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("HdInsightJobClient", () => {
  test("listJobs sends GET with user.name, showall and fields", async () => {
    const { fetch, calls } = mockFetch(() => json(JOB_LIST));
    const client = new HdInsightJobClient({ fetch });
    const result = await client.listJobs({ userName: USER, showall: "true", fields: "*" });
    expect(result).toEqual(JOB_LIST);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://azure.local");
    expect(url.pathname).toBe("/templeton/v1/jobs");
    expect(url.searchParams.get("user.name")).toBe(USER);
    expect(url.searchParams.get("showall")).toBe("true");
    expect(url.searchParams.get("fields")).toBe("*");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getJob returns job details and sends the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(JOB_DETAIL));
    const client = new HdInsightJobClient({ fetch, accessToken: "token-value" });
    const result = await client.getJob({ userName: USER, jobId: JOB_ID, fields: "*" });
    expect(result).toEqual(JOB_DETAIL);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`/templeton/v1/jobs/${JOB_ID}`);
  });

  test("killJob issues DELETE on the job path", async () => {
    const { fetch, calls } = mockFetch(() => json(JOB_DETAIL));
    const client = new HdInsightJobClient({ fetch });
    const result = await client.killJob({ userName: USER, jobId: JOB_ID });
    expect(result).toEqual(JOB_DETAIL);
    expect(calls[0]?.method).toBe("DELETE");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`/templeton/v1/jobs/${JOB_ID}`);
  });

  test("listJobsAfterJobId keeps op=LISTAFTERID and adds paging parameters", async () => {
    const { fetch, calls } = mockFetch(() => json(JOB_LIST));
    const client = new HdInsightJobClient({ fetch });
    const result = await client.listJobsAfterJobId({
      userName: USER,
      jobid: JOB_ID,
      numrecords: 3,
      showall: "true",
      fields: "*",
    });
    expect(result).toEqual(JOB_LIST);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/templeton/v1/jobs");
    expect(url.searchParams.get("op")).toBe("LISTAFTERID");
    expect(url.searchParams.get("jobid")).toBe(JOB_ID);
    expect(url.searchParams.get("numrecords")).toBe("3");
  });

  test("job submission operations post the body with the operation content type", async () => {
    const { fetch, calls } = mockFetch(() => json(SUBMISSION));
    const client = createClient({ fetch });
    const hive = await client.submitHiveJob({ userName: USER, body: "select 1" });
    const jar = await client.submitMapReduceJob({ userName: USER, body: "jar-request" });
    const streaming = await client.submitMapReduceStreamingJob({ userName: USER, body: "streaming" });
    const pig = await client.submitPigJob({ userName: USER, body: "pig-request" });
    const sqoop = await client.submitSqoopJob({ userName: USER, body: "sqoop-request" });
    expect(hive).toEqual(SUBMISSION);
    expect(jar).toEqual(SUBMISSION);
    expect(streaming).toEqual(SUBMISSION);
    expect(pig).toEqual(SUBMISSION);
    expect(sqoop).toEqual(SUBMISSION);
    expect(calls.map((call) => call.method)).toEqual(["POST", "POST", "POST", "POST", "POST"]);
    expect(calls.map((call) => new URL(call.url).pathname)).toEqual([
      "/templeton/v1/hive",
      "/templeton/v1/mapreduce/jar",
      "/templeton/v1/mapreduce/streaming",
      "/templeton/v1/pig",
      "/templeton/v1/sqoop",
    ]);
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/text");
    expect(calls[1]?.headers.get("Content-Type")).toBe("text/plain");
    expect(calls[0]?.body).toBe("select 1");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("user.name")).toBe(USER);
  });

  test("getAppState reads the YARN application state endpoint", async () => {
    const { fetch, calls } = mockFetch(() => json(APP_STATE));
    const client = new HdInsightJobClient({ fetch });
    const result = await client.getAppState({ appId: APP_ID });
    expect(result).toEqual(APP_STATE);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`/ws/v1/cluster/apps/${APP_ID}/state`);
  });

  test("clusterDnsName overrides the base URL host", () => {
    const client = new HdInsightJobClient({ clusterDnsName: "cluster.azurehdinsight.net" });
    expect(client.baseUrl).toBe("https://cluster.azurehdinsight.net");
    expect(client.buildUrl("/templeton/v1/jobs").toString()).toBe(
      "https://cluster.azurehdinsight.net/templeton/v1/jobs"
    );
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: "slow down" }, 429, { "Retry-After": "0" }) : json(JOB_DETAIL)
    );
    const client = new HdInsightJobClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getJob({ userName: USER, jobId: JOB_ID, fields: "*" })).resolves.toEqual(
      JOB_DETAIL
    );
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "down" }, 503));
    const client = new HdInsightJobClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .getJob({ userName: USER, jobId: JOB_ID, fields: "*" })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "missing" }, 404));
    const client = new HdInsightJobClient({ fetch, maxRetries: 3 });
    await expect(client.getJob({ userName: USER, jobId: JOB_ID, fields: "*" })).rejects.toThrow(
      "HTTP 404"
    );
    expect(calls).toHaveLength(1);
  });

  test("returns plain-text error bodies without throwing on parse", async () => {
    const { fetch } = mockFetch(
      () => new Response("upstream failure", { status: 500, headers: { "Content-Type": "text/plain" } })
    );
    const client = new HdInsightJobClient({ fetch, maxRetries: 0 });
    const error = await client
      .getJob({ userName: USER, jobId: JOB_ID, fields: "*" })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(500);
      expect(error.body).toBe("upstream failure");
    }
  });

  test("returns the raw text of a successful non-JSON response", async () => {
    const { fetch } = mockFetch(() => new Response("ok", { status: 200 }));
    const client = new HdInsightJobClient({ fetch });
    const result = await client.getAppState({ appId: APP_ID });
    expect(result as unknown).toBe("ok");
  });

  test("rejects unsupported protocols and missing path parameters", async () => {
    const client = new HdInsightJobClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/templeton/v1/jobs")).toThrow("Unsupported protocol");
    const httpsClient = new HdInsightJobClient();
    expect(() => httpsClient.getAppState({ appId: "" })).toThrow("Missing required path parameter");
  });

  test("rejects CRLF sequences in header values", async () => {
    const { fetch } = mockFetch(() => json(JOB_DETAIL));
    const client = new HdInsightJobClient({ headers: { "X-Test": "a\r\nb" }, fetch });
    await expect(client.getJob({ userName: USER, jobId: JOB_ID, fields: "*" })).rejects.toThrow(
      "Invalid CRLF sequence"
    );
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new HdInsightJobClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.getJob({ userName: USER, jobId: JOB_ID, fields: "*" }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(10);
    expect(keys).toContain("POST /templeton/v1/hive");
    expect(keys).toContain("GET /templeton/v1/jobs");
    expect(keys).toContain("DELETE /templeton/v1/jobs/{jobId}");
    expect(keys).toContain("GET /templeton/v1/jobs?op=LISTAFTERID");
    expect(keys).toContain("GET /ws/v1/cluster/apps/{appId}/state");
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("job_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(JOB_LIST));
    const tools = createMcpTools(new HdInsightJobClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "job_list");
    if (!tool) {
      throw new Error("job_list tool missing");
    }
    const result = await tool.handler({ userName: USER, showall: "true", fields: "*" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(JOB_LIST));
  });

  test("job_submit_pig handler validates input and forwards the body", async () => {
    const { fetch, calls } = mockFetch(() => json(SUBMISSION));
    const server = createMcpServer(new HdInsightJobClient({ fetch }));
    const invalid = await server.callTool("job_submit_pig", { userName: USER });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const ok = await server.callTool("job_submit_pig", { userName: USER, body: "pig-request" });
    expect(ok.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/templeton/v1/pig");
    expect(calls[0]?.body).toBe("pig-request");
  });

  test("job_get handler reports HTTP failures with the status prefix", async () => {
    const { fetch } = mockFetch(() => json({ error: "unauthorized" }, 401));
    const server = createMcpServer(new HdInsightJobClient({ fetch }));
    const failure = await server.callTool("job_get", { userName: USER, jobId: JOB_ID, fields: "*" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("job_get_app_state returns serialized data and unknown tools error", async () => {
    const { fetch } = mockFetch(() => json(APP_STATE));
    const server = createMcpServer(new HdInsightJobClient({ fetch }));
    const ok = await server.callTool("job_get_app_state", { appId: APP_ID });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(APP_STATE));
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(10);
  });

  test("job_kill and job_list_after_job_id handlers reach their endpoints", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) => json(call === 1 ? JOB_DETAIL : JOB_LIST));
    const tools = createMcpTools(new HdInsightJobClient({ fetch }));
    const kill = tools.find((entry) => entry.name === "job_kill");
    const after = tools.find((entry) => entry.name === "job_list_after_job_id");
    if (!kill || !after) {
      throw new Error("expected job_kill and job_list_after_job_id tools");
    }
    const killResult = await kill.handler({ userName: USER, jobId: JOB_ID });
    expect(killResult.isError).toBeUndefined();
    const afterResult = await after.handler({
      userName: USER,
      jobid: JOB_ID,
      numrecords: 3,
      showall: "true",
      fields: "*",
    });
    expect(afterResult.isError).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["DELETE", "GET"]);
    const afterUrl = new URL(calls[1]?.url ?? "");
    expect(afterUrl.pathname).toBe("/templeton/v1/jobs");
    expect(afterUrl.searchParams.get("op")).toBe("LISTAFTERID");
  });
});
