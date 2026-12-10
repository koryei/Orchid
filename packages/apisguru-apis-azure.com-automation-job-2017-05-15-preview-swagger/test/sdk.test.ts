import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type Job,
  type JobListResultV2,
  type JobStreamListResult,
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

const SCOPE = {
  subscriptionId: "51766542-3ed7-4a72-a187-0c8ab644ddab",
  resourceGroupName: "mygroup",
  automationAccountName: "ContoseAutomationAccount",
};

const JOB: Job = {
  id: `/subscriptions/${SCOPE.subscriptionId}/resourceGroups/mygroup/providers/Microsoft.Automation/automationAccounts/ContoseAutomationAccount/jobs/foo`,
  name: "foo",
  type: "Microsoft.Automation/AutomationAccounts/Jobs",
  properties: {
    creationTime: "2018-02-01T05:53:30.243+00:00",
    jobId: "5b8a3960-e8ab-45f6-bec6-567df8467d1a",
    provisioningState: "Processing",
    runbook: { name: "TestRunbook" },
    status: "New",
    statusDetails: "None",
  },
};

const JOB_LIST: JobListResultV2 = {
  value: [
    {
      id: "/subscriptions/sub/resourceGroups/mygroup/providers/Microsoft.Automation/automationAccounts/acc/jobs/job1",
      name: "job1",
      type: "Microsoft.Automation/AutomationAccounts/Jobs",
      properties: { provisioningState: "Succeeded", status: "New" },
    },
  ],
};

const STREAM_LIST: JobStreamListResult = {
  value: [
    {
      id: "stream-1",
      properties: { jobStreamId: "stream-1", streamType: "Output", time: "2018-02-07T02:33:18.1232703+00:00" },
    },
  ],
};

const JOBS_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}/jobs";

const JOBS_PATH =
  "/subscriptions/51766542-3ed7-4a72-a187-0c8ab644ddab/resourceGroups/mygroup/providers/Microsoft.Automation/automationAccounts/ContoseAutomationAccount/jobs";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toHaveLength(10);
    expect(new Set(keys).size).toBe(10);
    expect(keys).toContain(`GET ${JOBS_TEMPLATE}`);
    expect(keys).toContain(`GET ${JOBS_TEMPLATE}/{jobName}`);
    expect(keys).toContain(`PUT ${JOBS_TEMPLATE}/{jobName}`);
    expect(keys).toContain(`POST ${JOBS_TEMPLATE}/{jobName}/resume`);
    expect(keys).toContain(`POST ${JOBS_TEMPLATE}/{jobName}/stop`);
    expect(keys).toContain(`POST ${JOBS_TEMPLATE}/{jobName}/suspend`);
    expect(keys).toContain(`GET ${JOBS_TEMPLATE}/{jobName}/output`);
    expect(keys).toContain(`GET ${JOBS_TEMPLATE}/{jobName}/runbookContent`);
    expect(keys).toContain(`GET ${JOBS_TEMPLATE}/{jobName}/streams`);
    expect(keys).toContain(`GET ${JOBS_TEMPLATE}/{jobName}/streams/{jobStreamId}`);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("jobListByAutomationAccount sends GET with api-version and $filter", async () => {
    const { fetch, calls } = mockFetch(() => json(JOB_LIST));
    const client = new OrchidClient({ fetch });
    const result = await client.jobListByAutomationAccount({ ...SCOPE, filter: "status eq 'New'" });
    expect(result).toEqual(JOB_LIST);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(JOBS_PATH);
    expect(url.searchParams.get("api-version")).toBe("2017-05-15-preview");
    expect(url.searchParams.get("$filter")).toBe("status eq 'New'");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("jobGet encodes path segments and forwards the bearer token and clientRequestId", async () => {
    const { fetch, calls } = mockFetch(() => json(JOB));
    const client = createClient({ fetch, accessToken: "token-value" });
    const result = await client.jobGet({ ...SCOPE, jobName: "foo bar", clientRequestId: "req-1" });
    expect(result).toEqual(JOB);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`${JOBS_PATH}/foo%20bar`);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(calls[0]?.headers.get("clientRequestId")).toBe("req-1");
  });

  test("jobCreate issues PUT with the JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(JOB, 201));
    const client = new OrchidClient({ fetch });
    const body = { properties: { runbook: { name: "TestRunbook" }, parameters: { tag01: "value01" } } };
    const result = await client.jobCreate({ ...SCOPE, jobName: "foo" }, body);
    expect(result.properties?.status).toBe("New");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
  });

  test("jobGetOutput reads a plain-text payload", async () => {
    const { fetch, calls } = mockFetch(
      () => new Response("Wednesday, February 7, 2018 3:47:17 PM", { status: 200 })
    );
    const client = new OrchidClient({ fetch });
    const output = await client.jobGetOutput({ ...SCOPE, jobName: "foo" });
    expect(output).toBe("Wednesday, February 7, 2018 3:47:17 PM");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${JOBS_PATH}/foo/output`);
    expect(calls[0]?.headers.get("Accept")).toBe("text/plain");
  });

  test("jobGetRunbookContent returns the runbook script", async () => {
    const { fetch } = mockFetch(() => json("get-date"));
    const client = new OrchidClient({ fetch });
    await expect(client.jobGetRunbookContent({ ...SCOPE, jobName: "foo" })).resolves.toBe("get-date");
  });

  test("jobResume, jobStop and jobSuspend post to their action paths", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = new OrchidClient({ fetch });
    const params = { ...SCOPE, jobName: "foo" };
    await client.jobResume(params);
    await client.jobStop(params);
    await client.jobSuspend(params);
    expect(calls.map((call) => call.method)).toEqual(["POST", "POST", "POST"]);
    expect(calls.map((call) => new URL(call.url).pathname)).toEqual([
      `${JOBS_PATH}/foo/resume`,
      `${JOBS_PATH}/foo/stop`,
      `${JOBS_PATH}/foo/suspend`,
    ]);
  });

  test("jobStreamListByJob and jobStreamGet hit the stream paths", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/streams") ? json(STREAM_LIST) : json(STREAM_LIST.value?.[0])
    );
    const client = new OrchidClient({ fetch });
    const list = await client.jobStreamListByJob({ ...SCOPE, jobName: "foo", filter: "streamType eq 'Output'" });
    expect(list).toEqual(STREAM_LIST);
    const one = await client.jobStreamGet({ ...SCOPE, jobName: "foo", jobStreamId: "stream-1" });
    expect(one.properties?.jobStreamId).toBe("stream-1");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(`${JOBS_PATH}/foo/streams/stream-1`);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("$filter")).toBe("streamType eq 'Output'");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(JOB)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.jobGet({ ...SCOPE, jobName: "foo" })).resolves.toEqual(JOB);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "ServiceUnavailable", message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.jobGet({ ...SCOPE, jobName: "foo" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "ServiceUnavailable", message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "NotFound", message: "missing" }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.jobGet({ ...SCOPE, jobName: "foo" })).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.jobGet({ ...SCOPE, jobName: "foo" })).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/jobs")).toThrow("Unsupported protocol");
    expect(() => client.jobGet({ ...SCOPE, subscriptionId: "", jobName: "foo" })).toThrow(
      "Missing required path parameter"
    );
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.jobGet({ ...SCOPE, jobName: "foo" }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(10);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(10);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("job_list_by_automation_account handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(JOB_LIST));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "job_list_by_automation_account");
    if (!tool) {
      throw new Error("job_list_by_automation_account tool missing");
    }
    const result = await tool.handler(SCOPE);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(JOB_LIST));
    expect(calls[0]?.method).toBe("GET");
  });

  test("job_create validates input and serializes the created job", async () => {
    const { fetch, calls } = mockFetch(() => json(JOB, 201));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("job_create", { ...SCOPE, jobName: "foo" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const created = await server.callTool("job_create", {
      ...SCOPE,
      jobName: "foo",
      body: { properties: { runbook: { name: "TestRunbook" } } },
    });
    expect(created.isError).toBeUndefined();
    expect(JSON.parse(created.content[0]?.text ?? "{}").name).toBe("foo");
    expect(calls[0]?.method).toBe("PUT");
  });

  test("job_get reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: "AuthorizationFailed", message: "denied" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const failure = await server.callTool("job_get", { ...SCOPE, jobName: "foo" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("job_resume handler posts and serializes the empty result", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "job_resume");
    if (!tool) {
      throw new Error("job_resume tool missing");
    }
    const result = await tool.handler({ ...SCOPE, jobName: "foo" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("POST");
  });

  test("job_get_output returns text and unknown tools error", async () => {
    const server = createMcpServer(
      new OrchidClient({ fetch: mockFetch(() => new Response("hello output", { status: 200 })).fetch })
    );
    const ok = await server.callTool("job_get_output", { ...SCOPE, jobName: "foo" });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe("hello output");
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(10);
  });
});
